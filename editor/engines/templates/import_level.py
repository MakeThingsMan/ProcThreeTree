import json
import math
import re
from pathlib import Path

import unreal as ue

folder = Path(__file__).resolve().parent
data = json.loads((folder / "manifest.json").read_text(encoding="utf8"))
levels = ue.get_editor_subsystem(ue.LevelEditorSubsystem)
actors = ue.get_editor_subsystem(ue.EditorActorSubsystem)
tools = ue.AssetToolsHelpers.get_asset_tools()
base = "/Game/TreeGrove"
if ue.get_editor_subsystem(ue.EditorAssetSubsystem).does_directory_exist(base):
    raise RuntimeError("Move the existing TreeGrove folder before importing another level.")


def load(name):
    if not re.fullmatch(r"Ground|Model[0-9]+", name):
        raise ValueError("Invalid model name")
    task = ue.AssetImportTask()
    task.set_editor_property("filename", str(folder / "models" / (name + ".glb")))
    task.set_editor_property("destination_path", base + "/" + name)
    task.set_editor_property("automated", True)
    task.set_editor_property("save", True)
    tools.import_asset_tasks([task])
    meshes = [obj for obj in task.get_objects() if isinstance(obj, ue.StaticMesh)]
    if not meshes:
        raise RuntimeError("No meshes imported from " + name)
    return meshes


def spawn(asset, label):
    factory = actors.spawn_actor_from_object if isinstance(asset, ue.StaticMesh) else actors.spawn_actor_from_class
    actor = factory(asset, ue.Vector(0, 0, 0))
    if not actor:
        raise RuntimeError("Could not spawn " + label)
    actor.set_actor_label(label)
    actor.root_component.set_mobility(ue.ComponentMobility.MOVABLE)
    return actor


def place(item):
    kind = item["kind"]
    name = item["name"]
    if item.get("model"):
        group = []
        for level, model in enumerate(model_names(item)):
            for mesh in models[model]:
                part = spawn(mesh, name)
                if "lod" in item:
                    part.set_actor_enable_collision(level == 0)
                if "tint" in item:
                    component = part.get_component_by_class(ue.StaticMeshComponent)
                    for slot in range(component.get_num_materials()):
                        material = component.get_material(slot)
                        if material and "leaf" in material.get_name().lower():
                            component.set_default_custom_primitive_data_vector3(0, ue.Vector(*item["tint"]))
                            break
                group.append(part)
        return group
    if kind == "camera":
        actor = spawn(ue.CameraActor, name)
        component = actor.get_component_by_class(ue.CameraComponent)
        lens = item["camera"]
        if lens["projection"] == "orthographic":
            component.set_projection_mode(ue.CameraProjectionMode.ORTHOGRAPHIC)
            component.set_ortho_width(lens["height"] * 100 * 16 / 9)
            component.set_auto_calculate_ortho_planes(False)
            component.set_update_ortho_planes(False)
            component.set_ortho_near_clip_plane(lens["near"] * 100)
            component.set_ortho_far_clip_plane(lens["far"] * 100)
        else:
            component.set_field_of_view(math.degrees(2 * math.atan(
                math.tan(math.radians(lens["fov"]) / 2) * 16 / 9)))
    elif "light" in item:
        actor = spawn({"point": ue.PointLight, "spot": ue.SpotLight,
                       "directional": ue.DirectionalLight}[kind], name)
        lamp = item["light"]
        light = actor.get_component_by_class(ue.LightComponent)
        light.set_intensity(lamp["intensity"])
        light.set_cast_shadows(lamp["shadows"] and bool(data["shadows"]))
        rgb = [(v / 255) ** 2.2 for v in bytes.fromhex(lamp["color"][1:])]
        light.set_light_color(ue.LinearColor(*rgb, 1.0))
        if kind != "directional":
            light.set_attenuation_radius(lamp["range"] * 100)
        if kind == "spot":
            light.set_outer_cone_angle(lamp["angle"] / 2)
            light.set_inner_cone_angle(lamp["angle"] / 2 * (1 - lamp["penumbra"]))
    else:
        actor = spawn(ue.TargetPoint, name)
        if "wind" in item:
            actor.set_editor_property("tags", [ue.Name(json.dumps(item["wind"]))])
    return [actor]


def model_names(item):
    return item["lod"]["models"] if "lod" in item else [item["model"]]


models = {name: load(name) for name in sorted({"Ground"} | {
    name for item in data["items"] if item.get("model") for name in model_names(item)})}
if data["quality"].get("lod", {}).get("mode") == "meshlets":
    editor = ue.get_editor_subsystem(ue.StaticMeshEditorSubsystem)
    assets = ue.get_editor_subsystem(ue.EditorAssetSubsystem)
    for name in sorted({item["model"] for item in data["items"] if item["kind"] == "tree"}):
        for mesh in models[name]:
            settings = editor.get_nanite_settings(mesh)
            settings.set_editor_property("enabled", True)
            editor.set_nanite_settings(mesh, settings, True)
            if not editor.get_nanite_settings(mesh).get_editor_property("enabled"):
                raise RuntimeError("Could not enable Nanite for " + name)
            assets.save_loaded_asset(mesh)
if not levels.new_level(base + "/Grove"):
    raise RuntimeError("Cannot create Grove level")
for tile in models["Ground"]:
    spawn(tile, "Ground")
sun = spawn(ue.DirectionalLight, "Sun")
x, y, z = data["sun"]
sun.set_actor_rotation(ue.MathLibrary.make_rot_from_x(ue.Vector(-x, -z, -y)), False)
sunlight = sun.get_component_by_class(ue.DirectionalLightComponent)
sunlight.set_intensity(data["environment"]["sun"])
sunlight.set_cast_shadows(data["environment"]["shadows"] and bool(data["shadows"]))
director = spawn(ue.TreeGroveDirector, "TreeGen")
logic = director.get_component_by_class(ue.TreeGroveLogic)
slots, parts, poses, programs = [], [], [], []
trees, zones, fields = [], [], []
detail, thresholds = [], []
for index, item in enumerate(data["items"] + [dict(data["fallback"], name="EditorView", kind="camera")]):
    group = place(item)
    slots.extend([index] * len(group))
    parts.extend(group)
    if "lod" in item:
        lod = item["lod"]
        thresholds.append(ue.Vector4(lod["height"] * 100, lod["high"], lod["low"], lod["hysteresis"]))
        for level, model in enumerate(model_names(item)):
            detail.extend([level] * len(models[model]))
    else:
        thresholds.append(ue.Vector4(0, 0, 0, 0))
        detail.extend([-1] * len(group))
    poses.extend(item["pose"])
    programs.append(item.get("graph", -1))
    if item["kind"] == "tree":
        trees.append(index)
    if item["kind"] == "wind":
        zones.append(index)
        wind = item["wind"]
        radius = wind["radius"] if wind["mode"] == "sphere" else 0
        fields.append(ue.Vector4(radius, wind["strength"], wind["flutter"], wind["pulse"]))
for field, value in {"parts": parts, "slots": slots, "poses": poses,
                     "detail": detail, "thresholds": thresholds,
                     "tree_slots": trees, "wind_slots": zones, "wind_fields": fields,
                     "programs": programs, "active_lens": data["camera"],
                     "editor_view": parts[-1]}.items():
    logic.set_editor_property(field, value)
logic.place()
if not levels.save_current_level():
    raise RuntimeError("Could not save Grove level")
