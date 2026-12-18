"""Self test for treegen_giants.py. Run: python plugins/giants/test_treegen_giants.py [path/to/i3d-1.6.xsd]"""
import json
import struct
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import treegen_giants as g  # noqa: E402

XSD = sys.argv.pop(1) if len(sys.argv) > 1 and sys.argv[1].endswith(".xsd") else None


def quad(y, size):
    p = np.array([[-size, y, 0], [size, y, 0], [size, y + 2 * size, 0], [-size, y + 2 * size, 0]], np.float32)
    n = np.tile(np.array([[0, 0, 1]], np.float32), (4, 1))
    c = np.ones((4, 3), np.float32)
    uv = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], np.float32)
    wind = np.zeros((4, 4), np.uint8)
    i = np.array([0, 1, 2, 0, 2, 3], np.uint32)
    return [p, n, c, uv, wind, i]


def make_tge1(capsules=True, size=16):
    rng = np.random.default_rng(3)
    chunks, materials = [], []
    for name in ("bark", "leaf"):
        maps = []
        for k in range(3):
            yy, xx = np.mgrid[0:size, 0:size] / (size - 1)
            smooth = np.stack([xx, yy, (xx + yy) / 2, 1 - xx], -1) * 220 + rng.integers(0, 24, (size, size, 4))
            image = smooth.astype(np.uint8)
            if name == "leaf" and k == 0:
                image[..., 3] = np.where(rng.random((size, size)) > 0.5, 255, 0)
            elif k == 0:
                image[..., 3] = 255
            chunks.append(image)
            maps.append({"width": size, "height": size})
        materials.append({"name": name, "maps": maps, "opacity": 1})
    levels = []
    for below, scale in ((1, 1.0), (0.4, 0.8), (0.1, 0.6)):
        parts = []
        for name, y in (("bark", 0.0), ("leaf", 3.0)):
            arrays = quad(y, scale)
            chunks.extend(arrays)
            parts.append({"name": name, "n": 4, "i": 6})
        levels.append({"below": below, "parts": parts})
    header = {"recipe": {"species": "Test Gum"}, "nanite": False, "profile": "game", "height": 6.0,
              "capsules": [{"part": "trunk", "start": [0, 0.3, 0], "end": [0, 2, 0], "radius": 0.3}] if capsules else [],
              "materials": materials, "levels": levels}
    text = json.dumps(header).encode()
    return b"TGE1" + struct.pack("<I", len(text)) + text + b"".join(np.ascontiguousarray(c).tobytes() for c in chunks)


class Converter(unittest.TestCase):
    def convert(self, data, **options):
        folder = Path(tempfile.mkdtemp())
        lines = []
        path = g.convert(data, folder, log=lines.append, **options)
        return path, ET.parse(path).getroot(), lines

    def test_reader_rejects_other_files(self):
        with self.assertRaises(ValueError):
            g.read_treegen(b"PTT1\x02\x00\x00\x00{}")
        with self.assertRaises(ValueError):
            g.read_treegen(make_tge1()[:-1])

    def test_structure(self):
        path, root, _ = self.convert(make_tge1())
        self.assertEqual(root.get("version"), "1.6")
        self.assertEqual(path.name, "testGum.i3d")
        lod = root.find("Scene/TransformGroup/TransformGroup[@name='lod']")
        distances = [float(v) for v in lod.get("lodDistance").split()]
        self.assertEqual(distances[0], 0)
        self.assertEqual(distances, sorted(distances))
        self.assertEqual(len(lod), 3)
        leaf = lod.find("TransformGroup/Shape[@name='LOD0_leaf']")
        self.assertEqual(leaf.get("doubleSided"), "true")
        collision = root.find("Scene/TransformGroup/Shape[@name='collision']")
        self.assertEqual(collision.get("nonRenderable"), "true")
        self.assertEqual(collision.get("static"), "true")
        ids = [int(e.get(k)) for e in root.iter() for k in ("fileId", "materialId", "nodeId")
               if e.get(k) and e.tag in ("File", "Material", "TransformGroup", "Shape")]
        ids += [int(e.get("shapeId")) for e in root.iter("IndexedTriangleSet")]
        self.assertEqual(len(ids), len(set(ids)))
        for f in root.find("Files"):
            if not f.get("filename").startswith("$data/"):
                self.assertTrue((path.parent / f.get("filename")).is_file())
        material = root.find("Materials/Material[@name='testGum_leaf_mat']")
        self.assertEqual(material.get("customShaderVariation"), "ALPHA_MAP")
        shader = root.find("Files/File[@fileId='%s']" % material.get("customShaderId"))
        self.assertEqual(shader.get("filename"), "$data/shaders/treeBranchShader.xml")
        leaf_set = root.find("Shapes/IndexedTriangleSet[@name='testGum_LOD0_leaf']")
        self.assertEqual(leaf_set.find("Vertices").get("generic"), "true")
        self.assertIsNotNone(leaf_set.find("Vertices/v").get("g"))
        bark_set = root.find("Shapes/IndexedTriangleSet[@name='testGum_LOD0_bark']")
        self.assertIsNone(bark_set.find("Vertices").get("generic"))

    def test_default_leaf_material(self):
        _, root, _ = self.convert(make_tge1(), leaf_shader="default")
        material = root.find("Materials/Material[@name='testGum_leaf_mat']")
        self.assertIsNone(material.get("customShaderId"))
        self.assertIsNone(root.find("Shapes/IndexedTriangleSet/Vertices[@generic]"))
        with self.assertRaises(ValueError):
            self.convert(make_tge1(), leaf_shader="nope")

    def test_textures(self):
        data = make_tge1()
        _, materials, _ = g.read_treegen(data)
        leaf = g.texture_set(materials["leaf"], True)[0]
        path, root, _ = self.convert(data, leaf_shader="default")
        decoded = g.read_dds(path.parent / "textures" / "testGum_leaf_diffuse.dds")
        self.assertEqual(decoded.shape, leaf.shape)
        self.assertTrue(np.array_equal(decoded[..., 3] >= 128, leaf[..., 3] >= 128))
        branch_path, _, _ = self.convert(data)
        textures = branch_path.parent / "textures"
        mask = g.read_dds(textures / "testGum_leaf_alpha.dds")
        self.assertEqual((textures / "testGum_leaf_alpha.dds").read_bytes()[84:88], b"DXT1")
        self.assertTrue(np.array_equal(mask[..., 0] >= 128, leaf[..., 3] >= 128))
        self.assertTrue((g.read_dds(textures / "testGum_leaf_diffuse.dds")[..., 3] == 255).all())
        self.assertLess(np.abs(decoded[..., :3].astype(int) - leaf[..., :3]).mean(), 14)  # source has +-12 noise
        try:
            from PIL import Image  # independent DXT decoder, if installed
        except ImportError:
            return
        for dds in (path.parent / "textures").glob("*.dds"):
            other = np.asarray(Image.open(dds).convert("RGBA")).astype(int)
            self.assertLessEqual(np.abs(other - g.read_dds(dds).astype(int)).max(), 1, dds.name)
        raw = (path.parent / "textures" / "testGum_bark_diffuse.dds").read_bytes()
        self.assertEqual(raw[84:88], b"DXT1")
        self.assertEqual(struct.unpack_from("<I", raw, 28)[0], 5)  # 16, 8, 4, 2, 1

    def test_fallback_and_no_collision(self):
        _, root, lines = self.convert(make_tge1(capsules=False))
        self.assertIsNotNone(root.find(".//Shape[@name='collision']"))
        self.assertTrue(any("trunk capsule" in line for line in lines))
        _, root, _ = self.convert(make_tge1(), collision=False)
        self.assertIsNone(root.find(".//Shape[@name='collision']"))

    def test_collision_preset(self):
        game = Path(tempfile.mkdtemp())
        (game / "data" / "shared").mkdir(parents=True)
        (game / "data" / "shared" / "collisionMaskFlags.xml").write_text(
            '<collisionMaskFlags><flag bit="1" name="STATIC_OBJECT"/><flag bit="4" name="PLAYER"/>'
            '<preset name="STATIC_OBJECT"><group><flag name="STATIC_OBJECT"/></group>'
            '<mask><flag name="PLAYER"/></mask></preset></collisionMaskFlags>')
        _, root, _ = self.convert(make_tge1(), game_dir=str(game))
        collision = root.find(".//Shape[@name='collision']")
        self.assertEqual(collision.get("collisionFilterGroup"), "0x2")
        self.assertEqual(collision.get("collisionFilterMask"), "0x10")

    def test_binary_step_without_converter(self):
        path, root, lines = self.convert(make_tge1(), binarize=str(Path(tempfile.mkdtemp()) / "missing.exe"))
        self.assertTrue(any("i3dConverter.exe not found" in line for line in lines))
        self.assertIsNotNone(root.find("Shapes/IndexedTriangleSet"))
        self.assertIsNone(g.find_i3d_converter(str(path.parent / "missing.exe")))

    @unittest.skipUnless(XSD, "pass the path of i3d-1.6.xsd to validate against the GIANTS schema")
    def test_schema(self):
        from lxml import etree
        path, _, _ = self.convert(make_tge1())
        schema = etree.XMLSchema(etree.parse(XSD))
        self.assertTrue(schema.validate(etree.parse(str(path))), schema.error_log)


if __name__ == "__main__":
    unittest.main()
