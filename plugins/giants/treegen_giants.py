"""TreeGen -> GIANTS Engine (Farming Simulator 25) converter.

Turns a TreeGen engine file (.treegen, TGE1) into a GIANTS .i3d with LODs,
static collision and DDS textures. Works three ways:

  * Command line:  python treegen_giants.py Oak.treegen out_folder [options]
  * Blender add-on: File > Import > TreeGen to GIANTS (.i3d), or the
    "TreeGen" sidebar button that converts the tree open in the Studio.
  * Python module:  convert(bytes, out_folder, **options)

Only Python 3.9+ and numpy are needed (Blender ships both).
"""
bl_info = {
    "name": "TreeGen to GIANTS (FS25)", "author": "SamG-Coder and contributors",
    "version": (1, 0, 0), "blender": (4, 3, 0), "category": "Import-Export",
    "location": "File > Import > TreeGen to GIANTS (.i3d), 3D View > Sidebar > TreeGen",
}

import argparse
import json
import math
import os
import re
import struct
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np

VERSION = "1.0.0"
STUDIO = "http://127.0.0.1:47831/blender"
DEFAULT_GAME_DIRS = (
    r"C:\Program Files (x86)\Steam\steamapps\common\Farming Simulator 25",
    r"C:\Program Files (x86)\Farming Simulator 2025",
    r"C:\Program Files\Farming Simulator 2025",
)
COLLISION_PRESETS = ("TREE", "STATIC_OBJECT")
ALPHA_REF = 0.5  # cut-out threshold used to keep leaf coverage stable across mips
LEAF_SHADERS = ("branch", "default")


# --------------------------------------------------------------------------- reader

def read_treegen(data):
    """Parse a TGE1 engine file into (header, materials, levels)."""
    if len(data) < 8:
        raise ValueError("File too short for a TreeGen engine file")
    magic, size = struct.unpack_from("<4sI", data)
    if magic != b"TGE1":
        raise ValueError("Expected a TreeGen engine file (TGE1). Export it with Export > .treegen")
    if size > 1048576 or 8 + size > len(data):
        raise ValueError("Invalid TreeGen header")
    header = json.loads(data[8:8 + size])
    if header.get("nanite"):
        raise ValueError("Nanite files have no LODs. Export a normal .treegen for GIANTS")
    body = memoryview(data)[8 + size:]
    offset = 0

    def take(count, components, dtype):
        nonlocal offset
        length = count * components * np.dtype(dtype).itemsize
        if length <= 0 or offset + length > len(body):
            raise ValueError("Invalid TreeGen array length")
        array = np.frombuffer(body[offset:offset + length], dtype).reshape(count, components)
        offset += length
        return array

    materials = {}
    for material in header["materials"]:
        maps = []
        for item in material["maps"]:
            w, h = item["width"], item["height"]
            if not (0 < w <= 4096 and 0 < h <= 4096):
                raise ValueError("Invalid texture size")
            maps.append(take(w * h, 4, "u1").reshape(h, w, 4))
        materials[material["name"]] = {"maps": maps, "opacity": material["opacity"]}

    levels = []
    for level in header["levels"]:
        parts = []
        for part in level["parts"]:
            n = part["n"]
            positions, normals, tint, uv = (take(n, k, "<f4") for k in (3, 3, 3, 2))
            take(n, 4, "u1")  # leaf wind weights: GIANTS default shader has no use for them
            indices = take(part["i"] // 3, 3, "<u4")
            if indices.size and int(indices.max()) >= n:
                raise ValueError("Triangle index out of range")
            parts.append(dict(name=part["name"], p=positions, n=normals, c=tint, uv=uv, i=indices))
        levels.append(dict(below=float(level["below"]), parts=parts))
    if offset != len(body):
        raise ValueError("Trailing data in TreeGen file")
    if not levels:
        raise ValueError("TreeGen file has no mesh levels")
    return header, materials, levels


# --------------------------------------------------------------------------- DDS

def _rgb565(rgb):
    r = (rgb[..., 0].astype(np.uint32) * 31 + 127) // 255
    g = (rgb[..., 1].astype(np.uint32) * 63 + 127) // 255
    b = (rgb[..., 2].astype(np.uint32) * 31 + 127) // 255
    return (r << 11) | (g << 5) | b


def _expand565(c):
    r = ((c >> 11) & 31) * 255 // 31
    g = ((c >> 5) & 63) * 255 // 63
    b = (c & 31) * 255 // 31
    return np.stack([r, g, b], -1).astype(np.int32)


def _blocks(image):
    """Split HxWx4 (padded to multiples of 4) into Nx16x4 blocks in row order."""
    h, w = image.shape[:2]
    ph, pw = (h + 3) // 4 * 4, (w + 3) // 4 * 4
    if (ph, pw) != (h, w):
        image = np.pad(image, ((0, ph - h), (0, pw - w), (0, 0)), mode="edge")
    by, bx = ph // 4, pw // 4
    return image.reshape(by, 4, bx, 4, 4).transpose(0, 2, 1, 3, 4).reshape(by * bx, 16, 4)


def _encode_colour(px):
    """BC1 colour part for Nx16x3 uint8 pixels -> N x 8 bytes (4-colour mode only)."""
    px = px.astype(np.int32)
    lo, hi = px.min(1), px.max(1)
    inset = (hi - lo) >> 4
    hi = np.clip(hi - inset, 0, 255)
    lo = np.clip(lo + inset, 0, 255)
    c0, c1 = _rgb565(hi), _rgb565(lo)
    swap = c0 < c1
    c0, c1 = np.where(swap, c1, c0), np.where(swap, c0, c1)
    e0, e1 = _expand565(c0), _expand565(c1)
    palette = np.stack([e0, e1, (2 * e0 + e1) // 3, (e0 + 2 * e1) // 3], 1)  # N x 4 x 3
    dist = ((px[:, :, None, :] - palette[:, None, :, :]) ** 2).sum(-1)  # N x 16 x 4
    idx = dist.argmin(-1).astype(np.uint32)
    idx[c0 == c1] = 0  # flat block: 3-colour mode would trigger, keep endpoint 0
    bits = (idx << (2 * np.arange(16, dtype=np.uint32))).sum(1, dtype=np.uint32)
    out = np.zeros((len(px), 8), np.uint8)
    out[:, 0:2] = c0.astype("<u2").view(np.uint8).reshape(-1, 2)
    out[:, 2:4] = c1.astype("<u2").view(np.uint8).reshape(-1, 2)
    out[:, 4:8] = bits.astype("<u4").view(np.uint8).reshape(-1, 4)
    return out


def _encode_alpha(alpha):
    """BC3 alpha part for Nx16 uint8 alpha -> N x 8 bytes (8-value mode)."""
    a = alpha.astype(np.int32)
    a0, a1 = a.max(1), a.min(1)
    steps = np.stack([a0, a1] + [((7 - k) * a0 + k * a1) // 7 for k in range(1, 7)], 1)  # N x 8
    idx = np.abs(a[:, :, None] - steps[:, None, :]).argmin(-1).astype(np.uint64)
    idx[a0 == a1] = 0
    bits = (idx << (3 * np.arange(16, dtype=np.uint64))).sum(1, dtype=np.uint64)
    out = np.zeros((len(a), 8), np.uint8)
    out[:, 0] = a0
    out[:, 1] = a1
    out[:, 2:8] = bits.astype("<u8").view(np.uint8).reshape(-1, 8)[:, :6]
    return out


def _coverage(alpha, ref):
    return float((alpha >= ref * 255).mean())


def _keep_coverage(alpha, target, ref):
    """Scale alpha so the cut-out area matches the top mip (leaves do not thin out)."""
    if target <= 0:
        return alpha
    lo, hi = 0.0, 8.0
    for _ in range(16):
        mid = (lo + hi) / 2
        if _coverage(np.clip(alpha * mid, 0, 255), ref) < target:
            lo = mid
        else:
            hi = mid
    return np.clip(alpha * hi, 0, 255)


def _mips(image, cutout, channels=(3,)):
    """Box-filtered mip chain down to 1x1, cut-out coverage of channels[0] preserved in every listed channel."""
    levels = [image]
    target = _coverage(image[..., channels[0]].astype(np.float32), ALPHA_REF) if cutout else 0
    current = image.astype(np.float32)
    while current.shape[0] > 1 or current.shape[1] > 1:
        h, w = current.shape[:2]
        nh, nw = max(1, h // 2), max(1, w // 2)
        current = current[: nh * (h // nh), : nw * (w // nw)]
        current = current.reshape(nh, h // nh, nw, w // nw, 4).mean((1, 3))
        level = current.copy()
        if cutout:
            kept = _keep_coverage(level[..., channels[0]], target, ALPHA_REF)
            for channel in channels:
                level[..., channel] = kept
        levels.append(np.clip(level + 0.5, 0, 255).astype(np.uint8))
    return levels


def write_dds(path, image, alpha=False, cutout=False, mask=False):
    """Write a BC1 (DXT1) or BC3 (DXT5) DDS with a full mip chain. image: HxWx4 uint8, top row first.
    mask=True writes a grey cut-out mask (BC1) whose coverage is kept across mips."""
    h, w = image.shape[:2]
    if mask:
        chain = _mips(image, True, channels=(0, 1, 2))
    else:
        chain = _mips(image, cutout and alpha)
    payload = []
    for level in chain:
        blocks = _blocks(level)
        encoded = []
        for start in range(0, len(blocks), 16384):  # bounded memory for 4096 px maps
            batch = blocks[start:start + 16384]
            colour = _encode_colour(batch[:, :, :3])
            encoded.append(np.concatenate([_encode_alpha(batch[:, :, 3]), colour], 1) if alpha else colour)
        payload.append(np.concatenate(encoded))
    block_bytes = 16 if alpha else 8
    linear = max(1, (w + 3) // 4) * max(1, (h + 3) // 4) * block_bytes
    flags = 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000  # caps height width pixelformat mipmapcount linearsize
    pixel_format = struct.pack("<II4s5I", 32, 0x4, b"DXT5" if alpha else b"DXT1", 0, 0, 0, 0, 0)
    caps = 0x1000 | 0x8 | 0x400000  # texture complex mipmap
    header = struct.pack("<7I44x", 124, flags, h, w, linear, 0, len(chain)) + pixel_format + struct.pack("<5I", caps, 0, 0, 0, 0)
    with open(path, "wb") as f:
        f.write(b"DDS " + header)
        for level in payload:
            f.write(level.tobytes())


def read_dds(path):
    """Decode a DXT1/DXT5 DDS written by write_dds (top mip only). Used by the self test."""
    data = Path(path).read_bytes()
    if data[:4] != b"DDS ":
        raise ValueError("Not a DDS file")
    h, w = struct.unpack_from("<II", data, 12)
    fourcc = data[84:88]
    alpha = fourcc == b"DXT5"
    size = 16 if alpha else 8
    bx, by = (w + 3) // 4, (h + 3) // 4
    raw = np.frombuffer(data, np.uint8, bx * by * size, 128).reshape(-1, size)
    out = np.zeros((by * bx, 16, 4), np.uint8)
    col = raw[:, 8:] if alpha else raw
    c0 = col[:, 0:2].copy().view("<u2")[:, 0].astype(np.uint32)
    c1 = col[:, 2:4].copy().view("<u2")[:, 0].astype(np.uint32)
    e0, e1 = _expand565(c0), _expand565(c1)
    palette = np.stack([e0, e1, (2 * e0 + e1) // 3, (e0 + 2 * e1) // 3], 1)
    bits = col[:, 4:8].copy().view("<u4")[:, 0]
    idx = (bits[:, None] >> (2 * np.arange(16, dtype=np.uint32))) & 3
    out[:, :, :3] = np.take_along_axis(palette, idx[:, :, None].astype(np.int64), 1)
    out[:, :, 3] = 255
    if alpha:
        a0, a1 = raw[:, 0].astype(np.int32), raw[:, 1].astype(np.int32)
        steps = np.stack([a0, a1] + [((7 - k) * a0 + k * a1) // 7 for k in range(1, 7)], 1)
        abits = np.zeros(len(raw), np.uint64)
        for k in range(6):
            abits |= raw[:, 2 + k].astype(np.uint64) << np.uint64(8 * k)
        aidx = (abits[:, None] >> (3 * np.arange(16, dtype=np.uint64))) & np.uint64(7)
        out[:, :, 3] = np.take_along_axis(steps, aidx.astype(np.int64), 1)
    image = out.reshape(by, bx, 4, 4, 4).transpose(0, 2, 1, 3, 4).reshape(by * 4, bx * 4, 4)
    return image[:h, :w]


# --------------------------------------------------------------------------- textures

def texture_set(material, cutout):
    """TreeGen maps (albedo RGBA, normal, ORM) -> GIANTS diffuse, normal, specular images (top row first)."""
    albedo, normal, orm = (np.ascontiguousarray(m[::-1]) for m in material["maps"])  # TreeGen row 0 is v=0
    diffuse = albedo.copy()
    if not cutout:
        diffuse[..., 3] = 255
    normal_map = normal.copy()
    normal_map[..., 3] = 255
    specular = np.empty_like(orm)
    specular[..., 0] = 255 - orm[..., 1]  # gloss = 1 - roughness
    specular[..., 1] = orm[..., 0]         # ambient occlusion
    specular[..., 2] = orm[..., 2]         # metallic
    specular[..., 3] = 255
    return diffuse, normal_map, specular


# --------------------------------------------------------------------------- geometry

def capsule_mesh(start, end, radius, sides=8, rings=2):
    """Closed capsule around the segment start-end. Returns (positions, triangles)."""
    a, b = np.asarray(start, float), np.asarray(end, float)
    axis = b - a
    length = np.linalg.norm(axis)
    up = axis / length if length > 1e-6 else np.array([0.0, 1.0, 0.0])
    helper = np.array([1.0, 0.0, 0.0]) if abs(up[0]) < 0.9 else np.array([0.0, 0.0, 1.0])
    u = np.cross(up, helper)
    u /= np.linalg.norm(u)
    v = np.cross(up, u)
    profile = []  # (centre, ring radius) from bottom pole to top pole
    for k in range(rings, 0, -1):
        angle = math.pi / 2 * k / (rings + 1)
        profile.append((a - up * radius * math.sin(angle), radius * math.cos(angle)))
    profile += [(a, radius), (b, radius)]
    for k in range(1, rings + 1):
        angle = math.pi / 2 * k / (rings + 1)
        profile.append((b + up * radius * math.sin(angle), radius * math.cos(angle)))
    points = [a - up * radius]
    for centre, r in profile:
        for s in range(sides):
            t = 2 * math.pi * s / sides
            points.append(centre + r * (math.cos(t) * u + math.sin(t) * v))
    points.append(b + up * radius)
    tris = []
    top = len(points) - 1
    for s in range(sides):
        tris.append((0, 1 + (s + 1) % sides, 1 + s))
    for ring in range(len(profile) - 1):
        r0, r1 = 1 + ring * sides, 1 + (ring + 1) * sides
        for s in range(sides):
            s1 = (s + 1) % sides
            tris.append((r0 + s, r0 + s1, r1 + s1))
            tris.append((r0 + s, r1 + s1, r1 + s))
    last = 1 + (len(profile) - 1) * sides
    for s in range(sides):
        tris.append((last + s, last + (s + 1) % sides, top))
    return np.array(points, np.float32), np.array(tris, np.uint32)


def fallback_capsule(levels):
    """Trunk capsule from the bark of the lowest LOD when the file has no colliders."""
    bark = next((p for p in levels[-1]["parts"] if p["name"] == "bark"), None)
    if bark is None:
        return []
    p = bark["p"]
    base = float(p[:, 1].min())
    height = max(0.5, min(3.0, 0.2 * (float(p[:, 1].max()) - base)))
    low = p[p[:, 1] <= base + height]
    centre = low[:, [0, 2]].mean(0)
    spread = np.sort(np.linalg.norm(low[:, [0, 2]] - centre, axis=1))
    radius = float(spread[len(spread) // 2])  # median without numpy.ma
    radius = max(0.05, radius)
    return [{"start": [float(centre[0]), base + radius, float(centre[1])],
             "end": [float(centre[0]), base + height, float(centre[1])], "radius": radius}]


# --------------------------------------------------------------------------- collision presets

def _mask_file(folder):
    for sub in (("shared",), ("data", "shared")):  # FS25 keeps it in <game>/shared
        path = Path(folder).joinpath(*sub, "collisionMaskFlags.xml")
        if path.is_file():
            return path
    return None


def find_game_dir(game_dir=None):
    for candidate in ([game_dir] if game_dir else []) + list(DEFAULT_GAME_DIRS):
        if candidate and _mask_file(candidate):
            return Path(candidate)
    return None


def collision_preset(game_dir, wanted=None):
    """Read group/mask for a preset from the game's collisionMaskFlags.xml. Returns (name, group, mask) or None."""
    if game_dir is None:
        return None
    root = ET.parse(_mask_file(game_dir)).getroot()
    bits = {f.get("name"): int(f.get("bit")) for f in root.findall("./flag")}
    presets = {p.get("name"): p for p in root.findall("./preset")}
    for name in ([wanted] if wanted else list(COLLISION_PRESETS)):
        preset = presets.get(name)
        if preset is None:
            continue
        group = sum(1 << bits[f.get("name")] for f in preset.findall("./group/flag") if f.get("name") in bits)
        mask_el = preset.find("./mask")
        mask = 0
        if mask_el is not None:
            if mask_el.get("value") is not None:
                mask = int(mask_el.get("value"), 16)
            else:
                mask = sum(1 << bits[f.get("name")] for f in mask_el.findall("./flag") if f.get("name") in bits)
        return name, group, mask
    raise ValueError("Collision preset not found. Available: " + ", ".join(sorted(presets)))


# --------------------------------------------------------------------------- i3d writer

def _fmt(values):
    return " ".join("%.6g" % (0.0 if abs(v) < 5e-7 else v) for v in values)


def lod_distances(levels, height, fov, scale):
    """TreeGen switches LODs by screen height. Convert to metres for a vertical field of view."""
    span = 2 * math.tan(math.radians(fov) / 2)
    out = [0.0]
    for level in levels[1:]:
        out.append(round(scale * height / (max(level["below"], 1e-4) * span), 1))
    for k in range(1, len(out)):
        out[k] = max(out[k], out[k - 1] + 1.0)
    return out


def safe_name(text):
    words = re.findall(r"[A-Za-z0-9]+", text.replace("’", "").replace("'", ""))
    if not words:
        return "tree"
    name = words[0].lower() + "".join(w[:1].upper() + w[1:] for w in words[1:])
    return name if name[0].isalpha() else "tree" + name


class _Ids:
    def __init__(self):
        self.value = 0

    def __call__(self):
        self.value += 1
        return self.value


def _triangle_set(shapes, ids, name, positions, normals, uvs, tris, tangent, generic=None):
    shape_id = ids()
    element = ET.SubElement(shapes, "IndexedTriangleSet", name=name, shapeId=str(shape_id))
    lo, hi = positions.min(0), positions.max(0)
    centre = (lo + hi) / 2
    element.set("bvCenter", _fmt(centre))
    element.set("bvRadius", "%.6g" % float(np.linalg.norm(positions - centre, axis=1).max()))
    vertices = ET.SubElement(element, "Vertices", count=str(len(positions)), normal="true")
    if uvs is not None:
        vertices.set("uv0", "true")
    if tangent:
        vertices.set("tangent", "true")
    if generic is not None:
        vertices.set("generic", "true")
    for k in range(len(positions)):
        attrs = {"p": _fmt(positions[k]), "n": _fmt(normals[k])}
        if uvs is not None:
            attrs["t0"] = _fmt(uvs[k])
        if generic is not None:
            attrs["g"] = "%.6g" % generic[k]
        ET.SubElement(vertices, "v", attrs)
    triangles = ET.SubElement(element, "Triangles", count=str(len(tris)))
    for t in tris:
        ET.SubElement(triangles, "t", vi="%d %d %d" % (t[0], t[1], t[2]))
    subsets = ET.SubElement(element, "Subsets", count="1")
    ET.SubElement(subsets, "Subset", firstVertex="0", numVertices=str(len(positions)),
                  firstIndex="0", numIndices=str(3 * len(tris)))
    return shape_id


def _unit(normals):
    length = np.linalg.norm(normals, axis=1, keepdims=True)
    return np.where(length > 1e-8, normals / np.maximum(length, 1e-8), np.array([[0.0, 1.0, 0.0]], np.float32))


def convert(data, out_dir, name=None, game_dir=None, preset=None, fov=60.0, lod_scale=1.0,
            clip_distance=1000.0, collision=True, leaf_shader=LEAF_SHADERS[0], binarize=False, log=print):
    """Convert TGE1 bytes to <out_dir>/<name>.i3d plus textures/. Returns the .i3d path.
    leaf_shader "branch" uses $data/shaders/treeBranchShader.xml (ALPHA_MAP variation, wind),
    "default" the plain GIANTS material with the cut-out in the diffuse alpha.
    binarize=True (or a path to i3dConverter.exe) stores the shapes in a binary .i3d.shapes file."""
    if leaf_shader not in LEAF_SHADERS:
        raise ValueError("leaf_shader must be one of: " + ", ".join(LEAF_SHADERS))
    header, materials, levels = read_treegen(data)
    species = header.get("recipe", {}).get("species", "tree")
    given = re.sub(r"[^A-Za-z0-9_]", "", name or "")
    name = given if given[:1].isalpha() else safe_name(species)
    out_dir = Path(out_dir)
    tex_dir = out_dir / "textures"
    tex_dir.mkdir(parents=True, exist_ok=True)
    ids = _Ids()

    root = ET.Element("i3D", {"name": name, "version": "1.6",
                              "xmlns:xsi": "http://www.w3.org/2001/XMLSchema-instance",
                              "xsi:noNamespaceSchemaLocation": "http://i3d.giants.ch/schema/i3d-1.6.xsd"})
    asset = ET.SubElement(root, "Asset")
    ET.SubElement(asset, "Export", program="TreeGen Studio GIANTS converter", version=VERSION)
    files = ET.SubElement(root, "Files")
    mats = ET.SubElement(root, "Materials")
    shapes = ET.SubElement(root, "Shapes")
    scene = ET.SubElement(root, "Scene")

    material_ids, branch_leaves = {}, False
    for part_name, material in materials.items():
        cutout = part_name == "leaf" and bool(material["maps"][0][..., 3].min() < 255)
        branch = cutout and leaf_shader == "branch"
        branch_leaves |= branch
        diffuse, normal, specular = texture_set(material, cutout)
        outputs = [("diffuse", diffuse, cutout and not branch, False), ("normal", normal, False, False),
                   ("specular", specular, False, False)]
        if branch:
            mask = np.repeat(diffuse[..., 3:4], 4, axis=2)
            mask[..., 3] = 255
            diffuse = diffuse.copy()
            diffuse[..., 3] = 255
            outputs[0] = ("diffuse", diffuse, False, False)
            outputs.append(("alpha", mask, False, True))
        refs = {}
        for key, image, alpha, is_mask in outputs:
            filename = "%s_%s_%s.dds" % (name, part_name, key)
            write_dds(tex_dir / filename, image, alpha=alpha, cutout=alpha, mask=is_mask)
            file_id = ids()
            ET.SubElement(files, "File", fileId=str(file_id), filename="textures/" + filename)
            refs[key] = file_id
        material_id = ids()
        element = ET.SubElement(mats, "Material", name="%s_%s_mat" % (name, part_name), materialId=str(material_id))
        if branch:
            shader_id = ids()
            ET.SubElement(files, "File", fileId=str(shader_id), filename="$data/shaders/treeBranchShader.xml")
            element.set("customShaderId", str(shader_id))
            element.set("customShaderVariation", "ALPHA_MAP")
            ET.SubElement(element, "Custommap", name="alphaMap", fileId=str(refs["alpha"]))
        ET.SubElement(element, "Texture", fileId=str(refs["diffuse"]))
        ET.SubElement(element, "Normalmap", fileId=str(refs["normal"]))
        ET.SubElement(element, "Glossmap", fileId=str(refs["specular"]))
        material_ids[part_name] = material_id
        log("Material %-5s %dx%d%s" % (part_name, diffuse.shape[1], diffuse.shape[0],
                                        " treeBranchShader ALPHA_MAP" if branch else " cut-out" if cutout else ""))

    trunk = fallback_capsule(levels)
    axis = np.array([trunk[0]["start"][0], trunk[0]["start"][2]]) if trunk else np.zeros(2)

    height = float(header.get("height") or max(p["p"][:, 1].max() for p in levels[0]["parts"]))
    distances = lod_distances(levels, height, fov, lod_scale)
    tree = ET.SubElement(scene, "TransformGroup", name=name, clipDistance="%g" % clip_distance, nodeId=str(ids()))
    lod = ET.SubElement(tree, "TransformGroup", name="lod", lodDistance=_fmt(distances), nodeId=str(ids()))
    big = False
    for index, level in enumerate(levels):
        group = ET.SubElement(lod, "TransformGroup", name="LOD%d" % index, nodeId=str(ids()))
        for part in level["parts"]:
            if part["name"] not in material_ids or not len(part["i"]):
                continue
            uv = part["uv"].copy()
            generic = None
            if branch_leaves and part["name"] == "leaf":  # treeBranchShader: metres to the trunk / 100
                generic = np.linalg.norm(part["p"][:, [0, 2]] - axis, axis=1) / 100.0
            shape_id = _triangle_set(shapes, ids, "%s_LOD%d_%s" % (name, index, part["name"]), part["p"],
                                     _unit(part["n"]), uv, part["i"], tangent=True, generic=generic)
            big |= len(part["p"]) > 65535
            attrs = dict(name="LOD%d_%s" % (index, part["name"]), shapeId=str(shape_id), castsShadows="true",
                         receiveShadows="true", nodeId=str(ids()), materialIds=str(material_ids[part["name"]]))
            if part["name"] == "leaf":
                attrs["doubleSided"] = "true"
            ET.SubElement(group, "Shape", attrs)
        log("LOD%d from %5.1f m: %d triangles" % (index, distances[index], sum(len(p["i"]) for p in level["parts"])))
    if big:
        log("Warning: a shape has more than 65535 vertices. Export with the Game or Mobile profile.")

    if collision:
        capsules = header.get("capsules") or []
        if not capsules:
            capsules = fallback_capsule(levels)
            log("No colliders in file, using a trunk capsule from the bark mesh")
        if capsules:
            points, tris = [], []
            for capsule in capsules:
                p, t = capsule_mesh(capsule["start"], capsule["end"], capsule["radius"])
                tris.append(t + sum(len(x) for x in points))
                points.append(p)
            points, tris = np.concatenate(points), np.concatenate(tris)
            shape_id = _triangle_set(shapes, ids, name + "_collision", points, _unit(points - points.mean(0)),
                                     None, tris, tangent=False)
            attrs = dict(name="collision", shapeId=str(shape_id), static="true", collision="true",
                         castsShadows="false", receiveShadows="false", nonRenderable="true",
                         nodeId=str(ids()), materialIds=str(next(iter(material_ids.values()))))
            found = collision_preset(find_game_dir(game_dir), preset)
            if found:
                attrs["collisionFilterGroup"] = "0x%x" % found[1]
                attrs["collisionFilterMask"] = "0x%x" % found[2]
                log("Collision preset %s (group 0x%x, mask 0x%x)" % found)
            else:
                log("Warning: collisionMaskFlags.xml not found. Set the collision preset in GIANTS Editor")
            ET.SubElement(tree, "Shape", attrs)
            log("Collision: %d capsules, %d triangles" % (len(capsules), len(tris)))

    ET.SubElement(root, "UserAttributes")
    ET.indent(root, space="  ")
    path = out_dir / (name + ".i3d")
    ET.ElementTree(root).write(path, encoding="iso-8859-1", xml_declaration=True)
    (out_dir / "TreeGen-LICENSE.txt").write_text(
        "Tree generated with TreeGen Studio (MIT License)\n"
        "Copyright (c) 2026 SamG-Coder and contributors\n"
        "https://github.com/SamG-Coder/ProcThreeTree\n", encoding="utf-8")
    log("Wrote " + str(path))
    if binarize:
        _binarize(path, binarize, find_game_dir(game_dir), log)
    return path


def find_i3d_converter(explicit=None):
    """GIANTS i3dConverter.exe: explicit path, else the newest one shipped with the GIANTS Blender exporter."""
    if explicit:
        return Path(explicit) if Path(explicit).is_file() else None
    appdata = os.environ.get("APPDATA")
    if not appdata:
        return None
    found = sorted(Path(appdata, "Blender Foundation", "Blender").glob(
        "*/scripts/addons/io_export_i3d*/util/i3dConverter.exe"), key=lambda f: f.stat().st_mtime)
    return found[-1] if found else None


def _binarize(path, converter, game_dir, log):
    """Move the shapes into a binary .i3d.shapes with GIANTS' own converter. Needs the game folder for $data."""
    exe = find_i3d_converter(None if converter is True else converter)
    if exe is None:
        log("Warning: i3dConverter.exe not found. Install the GIANTS Blender exporter or pass --i3d-converter. "
            "The .i3d keeps its shapes as XML")
        return False
    if game_dir is None:
        log("Warning: Farming Simulator 25 folder not found, skipped the binary step ($data shaders would be lost)")
        return False
    game = game_dir.as_posix().rstrip("/") + "/"
    result = subprocess.run([str(exe), "-in", str(path), "-out", str(path), "-gamePath", game],
                            capture_output=True, text=True, errors="replace", timeout=600)
    errors = sorted({line.strip() for line in (result.stdout + result.stderr).splitlines()
                     if line.strip().startswith("Error")})
    binary = 'externalShapesFile="%s.shapes"' % path.name in path.read_text(encoding="iso-8859-1", errors="replace")
    if result.returncode or errors or not binary:
        for line in errors or ["exit code %d" % result.returncode]:
            log("Warning: i3dConverter: " + line)
        return False
    log("Binary shapes: " + path.name + ".shapes")
    return True


# --------------------------------------------------------------------------- command line

def main(argv=None):
    parser = argparse.ArgumentParser(description="Convert a TreeGen .treegen file to a GIANTS Engine .i3d (FS25)")
    parser.add_argument("treegen", help="TreeGen engine file (.treegen)")
    parser.add_argument("out", help="Output folder")
    parser.add_argument("--name", help="Node and file name (default: species in lowerCamelCase)")
    parser.add_argument("--game-dir", help="Farming Simulator 25 folder, used for collision presets")
    parser.add_argument("--preset", help="Collision preset from collisionMaskFlags.xml (default: TREE, else STATIC_OBJECT)")
    parser.add_argument("--fov", type=float, default=60.0, help="Vertical field of view for LOD distances (default 60)")
    parser.add_argument("--lod-scale", type=float, default=1.0, help="Multiply all LOD distances (default 1)")
    parser.add_argument("--clip", type=float, default=1000.0, help="clipDistance of the tree in metres (default 1000)")
    parser.add_argument("--no-collision", action="store_true", help="Write no collision shape")
    parser.add_argument("--no-binary", action="store_true", help="Keep the shapes as XML (skip i3dConverter.exe)")
    parser.add_argument("--i3d-converter", help="Path to GIANTS i3dConverter.exe (default: from the GIANTS Blender exporter)")
    parser.add_argument("--leaf-shader", choices=LEAF_SHADERS, default=LEAF_SHADERS[0],
                        help="branch: GIANTS treeBranchShader with wind (default). default: plain material")
    args = parser.parse_args(argv)
    convert(Path(args.treegen).read_bytes(), args.out, name=args.name, game_dir=args.game_dir, preset=args.preset,
            fov=args.fov, lod_scale=args.lod_scale, clip_distance=args.clip, collision=not args.no_collision,
            leaf_shader=args.leaf_shader, binarize=False if args.no_binary else (args.i3d_converter or True))


# --------------------------------------------------------------------------- Blender

try:
    import bpy
    from bpy_extras.io_utils import ImportHelper
except ImportError:
    bpy = None

if bpy is not None:
    def _prefs():
        return bpy.context.preferences.addons[__name__].preferences

    def _report(operator, line):
        if line.startswith("Warning: "):
            operator.report({"WARNING"}, line[len("Warning: "):])
        else:
            operator.report({"INFO"}, line)

    def _options(self):
        return dict(game_dir=_prefs().game_dir or None, preset=self.preset or None, fov=self.fov,
                    lod_scale=self.lod_scale, clip_distance=self.clip, collision=self.collision,
                    leaf_shader=self.leaf_shader, binarize=self.binary)

    class TreeGenGiantsPreferences(bpy.types.AddonPreferences):
        bl_idname = __name__
        game_dir: bpy.props.StringProperty(name="Farming Simulator 25 folder", subtype="DIR_PATH",
                                           default=DEFAULT_GAME_DIRS[0])
        out_dir: bpy.props.StringProperty(name="Output folder for Studio trees", subtype="DIR_PATH", default="")

    class _Settings:
        preset: bpy.props.StringProperty(name="Collision preset", default="")
        fov: bpy.props.FloatProperty(name="Field of view", default=60.0, min=10.0, max=120.0)
        lod_scale: bpy.props.FloatProperty(name="LOD distance scale", default=1.0, min=0.1, max=10.0)
        clip: bpy.props.FloatProperty(name="Clip distance", default=1000.0, min=10.0)
        collision: bpy.props.BoolProperty(name="Collision", default=True)
        binary: bpy.props.BoolProperty(name="Binary shapes", default=True,
                                       description="Run GIANTS i3dConverter.exe to write a .i3d.shapes file")
        leaf_shader: bpy.props.EnumProperty(name="Leaf shader", default=LEAF_SHADERS[0], items=(
            ("branch", "Tree branch shader", "GIANTS treeBranchShader with alpha map and wind"),
            ("default", "Default material", "Plain GIANTS material, cut-out in the diffuse alpha")))

    class TreeGenGiantsImport(bpy.types.Operator, ImportHelper, _Settings):
        bl_label = "TreeGen to GIANTS (.i3d)"
        bl_idname = "import_scene.treegen_giants"
        filter_glob: bpy.props.StringProperty(default="*.treegen", options={"HIDDEN"})

        def execute(self, context):
            source = Path(self.filepath)
            out = source.with_name(source.stem + "_fs25")
            lines = []
            try:
                path = convert(source.read_bytes(), out, log=lines.append, **_options(self))
            except Exception as error:
                self.report({"ERROR"}, str(error))
                return {"CANCELLED"}
            for line in lines:
                _report(self, line)
            self.report({"INFO"}, "GIANTS tree written to " + str(path))
            return {"FINISHED"}

    class TreeGenGiantsFetch(bpy.types.Operator, _Settings):
        bl_label = "Current tree to GIANTS (.i3d)"
        bl_idname = "export_scene.treegen_giants_fetch"

        def execute(self, context):
            from urllib.request import Request, build_opener, ProxyHandler
            out_root = _prefs().out_dir
            if not out_root:
                self.report({"ERROR"}, "Set an output folder in the add-on preferences")
                return {"CANCELLED"}
            from urllib.error import HTTPError, URLError
            try:
                request = Request(STUDIO + "/call", json.dumps(dict(name="treegen_pack", args={})).encode(),
                                  {"X-TreeGen": "1", "Content-Type": "application/json"})
                with build_opener(ProxyHandler({})).open(request, timeout=65) as response:
                    data = response.read()
            except HTTPError as error:
                self.report({"ERROR"}, "TreeGen Studio: " + error.read(512).decode("utf-8", "replace"))
                return {"CANCELLED"}
            except URLError:
                self.report({"ERROR"}, "TreeGen Studio is not reachable. Run 'node scripts/bridge.js' and open "
                                       "Studio from the TreeGen sidebar first")
                return {"CANCELLED"}
            try:
                header = json.loads(data[8:8 + struct.unpack_from("<I", data, 4)[0]])
                name = safe_name(header.get("recipe", {}).get("species", "tree"))
                lines = []
                path = convert(data, Path(bpy.path.abspath(out_root)) / (name + "_fs25"), log=lines.append,
                               **_options(self))
            except Exception as error:
                self.report({"ERROR"}, str(error))
                return {"CANCELLED"}
            for line in lines:
                _report(self, line)
            self.report({"INFO"}, "GIANTS tree written to " + str(path))
            return {"FINISHED"}

    class TREEGEN_PT_giants(bpy.types.Panel):
        bl_idname = "TREEGEN_PT_giants"
        bl_label = "GIANTS (FS25)"
        bl_space_type = "VIEW_3D"
        bl_region_type = "UI"
        bl_category = "TreeGen"

        def draw(self, context):
            self.layout.prop(_prefs(), "out_dir", text="")
            self.layout.operator(TreeGenGiantsFetch.bl_idname)
            self.layout.operator(TreeGenGiantsImport.bl_idname, text="Convert .treegen file")

    def _menu(self, context):
        self.layout.operator(TreeGenGiantsImport.bl_idname)

    _classes = (TreeGenGiantsPreferences, TreeGenGiantsImport, TreeGenGiantsFetch, TREEGEN_PT_giants)

    def register():
        for cls in _classes:
            bpy.utils.register_class(cls)
        bpy.types.TOPBAR_MT_file_import.append(_menu)

    def unregister():
        bpy.types.TOPBAR_MT_file_import.remove(_menu)
        for cls in reversed(_classes):
            bpy.utils.unregister_class(cls)


if __name__ == "__main__":
    inside_blender = bpy is not None and bool(bpy.app.binary_path)  # pip's bpy module has no binary
    if inside_blender and "--" in sys.argv:
        main(sys.argv[sys.argv.index("--") + 1:])  # blender -b -P treegen_giants.py -- in.treegen out
    elif inside_blender:
        register()  # run from Blender's text editor
    else:
        main()
