import json
import math
import re
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

space = bpy.context.space_data
script = space.text.filepath if space and space.type == "TEXT_EDITOR" and space.text else __file__
folder = Path(bpy.path.abspath(script)).resolve().parent
data = json.loads((folder / "manifest.json").read_text(encoding="utf8"))
animation = json.loads((folder / "animation.json").read_text(encoding="utf8"))
scene = bpy.context.scene
grove = bpy.data.collections.new("TreeGen")
scene.collection.children.link(grove)
models = {}
to_z = Matrix.Rotation(math.pi / 2, 4, "X")


def leaf_colour(material):
    if not material or not material.use_nodes or material.get("treegen_tint"):
        return
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not shader:
        return
    colour = shader.inputs["Base Color"]
    multiply = nodes.new("ShaderNodeMixRGB")
    multiply.blend_type = "MULTIPLY"
    multiply.inputs[0].default_value = 1
    if colour.is_linked:
        links.new(colour.links[0].from_socket, multiply.inputs[1])
    else:
        multiply.inputs[1].default_value = colour.default_value
    info = nodes.new("ShaderNodeObjectInfo")
    links.new(info.outputs["Color"], multiply.inputs[2])
    links.new(multiply.outputs[0], colour)
    material["treegen_tint"] = True


def thin_leaf(material):
    # Light passes through a leaf. A solid one turns the inside of every crown black.
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    output = next((n for n in nodes if n.type == "OUTPUT_MATERIAL"), None)
    if not shader or not output or material.get("treegen_thin"):
        return
    glow = nodes.new("ShaderNodeBsdfTranslucent")
    warm = nodes.new("ShaderNodeGamma")
    warm.inputs["Gamma"].default_value = 0.75
    colour = shader.inputs["Base Color"]
    if colour.is_linked:
        links.new(colour.links[0].from_socket, warm.inputs["Color"])
    else:
        warm.inputs["Color"].default_value = colour.default_value
    links.new(warm.outputs[0], glow.inputs["Color"])
    blend = nodes.new("ShaderNodeMixShader")
    blend.inputs[0].default_value = 0.42
    links.new(shader.outputs[0], blend.inputs[1])
    links.new(glow.outputs[0], blend.inputs[2])
    # The cutout stays in front of both.
    alpha = shader.inputs["Alpha"]
    clear = nodes.new("ShaderNodeBsdfTransparent")
    cut = nodes.new("ShaderNodeMixShader")
    if alpha.is_linked:
        links.new(alpha.links[0].from_socket, cut.inputs[0])
        links.remove(alpha.links[0])
    else:
        cut.inputs[0].default_value = alpha.default_value
    alpha.default_value = 1
    links.new(clear.outputs[0], cut.inputs[1])
    links.new(blend.outputs[0], cut.inputs[2])
    links.new(cut.outputs[0], output.inputs["Surface"])
    material["treegen_thin"] = True


def prototype(name, tint=None):
    if name not in models:
        if not re.fullmatch(r"Ground|Model[0-9]+", name):
            raise ValueError("Invalid model")
        before = set(bpy.data.objects)
        result = bpy.ops.import_scene.gltf(filepath=str(folder / "models" / (name + ".glb")))
        if "FINISHED" not in result:
            raise RuntimeError("Cannot import " + name)
        group = bpy.data.collections.new(name)
        for obj in set(bpy.data.objects) - before:
            for collection in list(obj.users_collection):
                collection.objects.unlink(obj)
            group.objects.link(obj)
            for slot in obj.material_slots:
                # Studio has no sky reflections, which would turn foliage grey.
                if slot.material and (slot.material.name.split(".")[0] == "leaf" or obj.name.startswith("Grass")):
                    for node in slot.material.node_tree.nodes:
                        if node.type == "BSDF_PRINCIPLED":
                            node.inputs["Specular IOR Level"].default_value = 0.1
                    thin_leaf(slot.material)
            if name == "Ground" and obj.name.startswith("Grass"):
                # Studio grass receives shadows without casting them.
                obj.visible_shadow = False
        models[name] = group
    if not tint:
        return models[name]
    # Link the mesh data; only object colours differ between placements.
    group = bpy.data.collections.new(name + " tinted")
    for obj in models[name].objects:
        if obj.type == "MESH" and re.search(r" leaf(?:\.\d+)?$", obj.name):
            leaf_colour(obj.active_material)
            obj = obj.copy()
            obj.color = (*tint, 1)
        group.objects.link(obj)
    return group


def pose(obj, p, frame=None):
    rotation = Euler(p[3:6], "ZYX").to_matrix().to_4x4()
    obj.location = to_z @ Vector(p[:3])
    if obj.type in ("CAMERA", "LIGHT"):
        basis = to_z @ rotation
    else:
        basis = to_z @ rotation @ to_z.inverted()
        obj.scale = (p[6], p[8], p[7])
    obj.rotation_euler = basis.to_euler("XYZ", obj.rotation_euler)
    obj.hide_render = obj.hide_viewport = not p[9]
    if frame is not None:
        for channel in ("location", "rotation_euler", "scale", "hide_render", "hide_viewport"):
            obj.keyframe_insert(data_path=channel, frame=frame)


def create(item):
    name, kind = item.get("name", "EditorView"), item.get("kind", "camera")
    asset = None
    if "light" in item:
        light = item["light"]
        asset = bpy.data.lights.new(name, "SUN" if kind == "directional" else kind.upper())
        # Studio uses candelas. A Blender lamp takes watts spread over a sphere.
        asset.energy = light["intensity"] * (1 if kind == "directional" else 4 * math.pi)
        asset.color = tuple((c / 255) ** 2.2 for c in bytes.fromhex(light["color"][1:]))
        asset.use_shadow = light["shadows"]
        if kind != "directional":
            asset.use_custom_distance = True
            asset.cutoff_distance = light["range"]
        if kind == "spot":
            asset.spot_size = math.radians(light["angle"])
            asset.spot_blend = light["penumbra"]
    elif "camera" in item:
        lens = item["camera"]
        asset = bpy.data.cameras.new(name)
        asset.clip_start, asset.clip_end = lens["near"], lens["far"]
        asset.sensor_fit = "VERTICAL"
        asset.angle_y = math.radians(lens["fov"])
        if lens["projection"] == "orthographic":
            asset.type, asset.ortho_scale = "ORTHO", lens["height"]
    obj = bpy.data.objects.new(name, asset)
    grove.objects.link(obj)
    if "model" in item:
        obj.instance_type = "COLLECTION"
        obj.instance_collection = prototype(item["model"], item.get("tint"))
    if "tint" in item:
        obj["leaf_tint"] = item["tint"]
    if "lod" in item:
        lod = item["lod"]
        for index, model in enumerate(lod["models"]):
            collection = obj.instance_collection if index == 0 else prototype(model, item.get("tint"))
            collection.use_fake_user = True
            obj["LOD%d" % index] = collection
        obj["lod_pixels"] = [lod["high"], lod["low"]]
        obj["lod_hysteresis"] = lod["hysteresis"]
    if "wind" in item:
        obj["wind"] = item["wind"]
    obj["treegen_id"] = item.get("id", "")
    pose(obj, item["pose"])
    return obj


create({"kind": "ground", "name": "Ground", "model": "Ground",
        "pose": [0, 0, 0, 0, 0, 0, 1, 1, 1, 1]})
sun = bpy.data.lights.new("Sun", "SUN")
sun.energy = data["environment"]["sun"]
sun.use_shadow = data["environment"]["shadows"]
source = bpy.data.objects.new("Sun", sun)
grove.objects.link(source)
source.rotation_euler = (to_z @ Vector(data["sun"])).to_track_quat("Z", "Y").to_euler()
world = bpy.data.worlds.new("TreeGen sky")
if bpy.app.version < (5, 0, 0):
    world.use_nodes = True
sky = next(node for node in world.node_tree.nodes if node.type == "BACKGROUND")
sky.inputs["Color"].default_value = (0.89, 0.93, 1, 1)
sky.inputs["Strength"].default_value = data["environment"]["sky"] / math.pi
# The camera sees Studio's sky colour. Everything else is lit by the neutral ambient light.
tree = world.node_tree
seen = tree.nodes.new("ShaderNodeBackground")
code = data["environment"]["fogColor"].lstrip("#")
channels = [int(code[i:i + 2], 16) / 255 for i in (0, 2, 4)]
seen.inputs["Color"].default_value = [
    c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels] + [1]
mix = tree.nodes.new("ShaderNodeMixShader")
path = tree.nodes.new("ShaderNodeLightPath")
output = next(node for node in tree.nodes if node.type == "OUTPUT_WORLD")
tree.links.new(path.outputs["Is Camera Ray"], mix.inputs[0])
tree.links.new(sky.outputs[0], mix.inputs[1])
tree.links.new(seen.outputs[0], mix.inputs[2])
tree.links.new(mix.outputs[0], output.inputs["Surface"])
scene.world = world
scene.view_settings.view_transform = "Standard"
# Path trace by default. Switch to EEVEE in Render properties for a faster preview.
scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.preview_samples = 256, 64
scene.cycles.use_adaptive_sampling = True
# A ray can cross dozens of grass cutouts. The default of 8 turns dense cover black.
scene.cycles.transparent_max_bounces = 128
scene.cycles.use_denoising = scene.cycles.use_preview_denoising = True
if hasattr(scene, "eevee") and hasattr(scene.eevee, "use_raytracing"):
    scene.eevee.use_raytracing = True
nodes = [create(item) for item in data["items"]]
active = data["camera"]
scene.camera = nodes[active] if active >= 0 and not nodes[active].hide_render else create(data["fallback"])
if animation["frames"]:
    scene.render.fps = animation["fps"]
    scene.render.fps_base = 1
    scene.frame_start, scene.frame_end = 1, 5 * animation["fps"]
    for entry in animation["frames"]:
        pose(nodes[entry["i"]], entry["pose"], entry["frame"])
    scene.frame_set(1)

scene.view_layers[0].update()
camera = scene.camera
pixels = scene.render.resolution_y * scene.render.resolution_percentage / 100
for item, obj in zip(data["items"], nodes):
    if "lod" not in item:
        continue
    lod = item["lod"]
    depth = -(camera.matrix_world.inverted() @ obj.matrix_world.translation).z
    span = camera.data.ortho_scale if camera.data.type == "ORTHO" else (
        2 * max(camera.data.clip_start, depth) * math.tan(camera.data.angle_y / 2))
    height = pixels * lod["height"] * obj.scale.z / span
    index = 0 if height >= lod["high"] else 1 if height >= lod["low"] else 2
    obj.instance_collection = obj["LOD%d" % index]
