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


def prototype(name):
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
                # Studio has no sky reflections, which would turn the leaves grey.
                if slot.material and slot.material.name.split(".")[0] == "leaf":
                    for node in slot.material.node_tree.nodes:
                        if node.type == "BSDF_PRINCIPLED":
                            node.inputs["Specular IOR Level"].default_value = 0.1
        models[name] = group
    return models[name]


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
        obj.instance_collection = prototype(item["model"])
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
scene.world = world
scene.view_settings.view_transform = "Standard"
# Path trace by default. Switch to EEVEE in Render properties for a faster preview.
scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.preview_samples = 256, 64
scene.cycles.use_adaptive_sampling = True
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
