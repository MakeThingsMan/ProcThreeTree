import json
import math
import re
from pathlib import Path

import unreal as ue

folder = Path(__file__).resolve().parent
data = json.loads((folder / "manifest.json").read_text(encoding="utf8"))
levels = ue.get_editor_subsystem(ue.LevelEditorSubsystem)
actors = ue.get_editor_subsystem(ue.EditorActorSubsystem)
meshes_tool = ue.get_editor_subsystem(ue.StaticMeshEditorSubsystem)
graph = ue.MaterialEditingLibrary
tools = ue.AssetToolsHelpers.get_asset_tools()
base = "/Game/TreeGrove"
if ue.get_editor_subsystem(ue.EditorAssetSubsystem).does_directory_exist(base):
    raise RuntimeError("Move the existing TreeGrove folder before importing another level.")


def surface(name, maps=True, leaf=False):
    # The stock glTF material ignores vertex colours. They hold the painted
    # terrain and the shading of every leaf and branch.
    mat = tools.create_asset(name, base + "/Materials", ue.Material, ue.MaterialFactoryNew())
    mat.set_editor_property("two_sided", maps)
    mat.set_editor_property("used_with_nanite", True)

    def node(kind, x, y):
        return graph.create_material_expression(mat, kind, x, y)

    def sample(parameter, kind, y):
        item = node(ue.MaterialExpressionTextureSampleParameter2D, -800, y)
        item.set_editor_property("parameter_name", parameter)
        item.set_editor_property("sampler_type", kind)
        item.set_editor_property("texture", defaults[parameter])
        return item

    # Studio has no sky reflections, which would turn foliage and ground grey.
    sheen = node(ue.MaterialExpressionConstant, -400, 200)
    sheen.set_editor_property("r", 0.1 if maps else 0.0)
    graph.connect_material_property(sheen, "", ue.MaterialProperty.MP_SPECULAR)
    paint = node(ue.MaterialExpressionVertexColor, -800, -300)
    if not maps:
        rough = node(ue.MaterialExpressionConstant, -400, 100)
        rough.set_editor_property("r", 1.0)
        graph.connect_material_property(paint, "", ue.MaterialProperty.MP_BASE_COLOR)
        graph.connect_material_property(rough, "", ue.MaterialProperty.MP_ROUGHNESS)
    else:
        color = sample("BaseColorTexture", ue.MaterialSamplerType.SAMPLERTYPE_COLOR, 0)
        tint = node(ue.MaterialExpressionMultiply, -400, -100)
        graph.connect_material_expressions(color, "RGB", tint, "A")
        graph.connect_material_expressions(paint, "", tint, "B")
        graph.connect_material_property(tint, "", ue.MaterialProperty.MP_BASE_COLOR)
        packed = sample("MetallicRoughnessTexture", ue.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR, 300)
        graph.connect_material_property(packed, "R", ue.MaterialProperty.MP_AMBIENT_OCCLUSION)
        graph.connect_material_property(packed, "G", ue.MaterialProperty.MP_ROUGHNESS)
        graph.connect_material_property(packed, "B", ue.MaterialProperty.MP_METALLIC)
        bump = sample("NormalTexture", ue.MaterialSamplerType.SAMPLERTYPE_NORMAL, 600)
        graph.connect_material_property(bump, "RGB", ue.MaterialProperty.MP_NORMAL)
        if leaf:
            mat.set_editor_property("blend_mode", ue.BlendMode.BLEND_MASKED)
            mat.set_editor_property("shading_model", ue.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
            mat.set_editor_property("opacity_mask_clip_value", 0.43)
            graph.connect_material_property(color, "A", ue.MaterialProperty.MP_OPACITY_MASK)
            graph.connect_material_property(tint, "", ue.MaterialProperty.MP_SUBSURFACE_COLOR)
    graph.recompile_material(mat)
    return mat


defaults, surfaces = {}, {}


def dress(name, mesh):
    for index, slot in enumerate(mesh.static_materials):
        source = slot.material_interface
        if name == "Ground":
            if "Ground" not in surfaces:
                surfaces["Ground"] = surface("Terrain", maps=False)
            mesh.set_material(index, surfaces["Ground"])
            continue
        kind = source.get_name() if source else ""
        wanted = ("BaseColorTexture", "MetallicRoughnessTexture", "NormalTexture")
        found = {str(p) for p in graph.get_texture_parameter_names(source)} if source else set()
        if kind not in ("bark", "leaf") or not found.issuperset(wanted):
            ue.log_warning("Keeping the imported material on " + mesh.get_name())
            continue
        textures = {p: graph.get_material_instance_texture_parameter_value(source, p) for p in wanted}
        if kind not in surfaces:
            defaults.update(textures)
            surfaces[kind] = surface(kind.capitalize(), leaf=kind == "leaf")
        item = tools.create_asset(name + "_" + kind, base + "/Materials", ue.MaterialInstanceConstant,
                                  ue.MaterialInstanceConstantFactoryNew())
        graph.set_material_instance_parent(item, surfaces[kind])
        for parameter, texture in textures.items():
            graph.set_material_instance_texture_parameter_value(item, parameter, texture)
        graph.update_material_instance(item)
        mesh.set_material(index, item)
        if kind == "leaf":
            # Keep the canopy full at a distance by enlarging the leaves that remain.
            # Hold enough detail in memory to avoid a coarse tree in the first frames.
            nanite = meshes_tool.get_nanite_settings(mesh)
            for field, value in {"enabled": True,
                                 "shape_preservation": ue.NaniteShapePreservation.PRESERVE_AREA,
                                 "target_minimum_residency_in_kb": 2048,
                                 "fallback_target": ue.NaniteFallbackTarget.PERCENT_TRIANGLES,
                                 "fallback_percent_triangles": 1.0,
                                 "fallback_relative_error": 0.0}.items():
                nanite.set_editor_property(field, value)
            meshes_tool.set_nanite_settings(mesh, nanite, apply_changes=True)
            # Lumen traces distance fields, which need both sides of a leaf.
            build = meshes_tool.get_lod_build_settings(mesh, 0)
            build.set_editor_property("generate_distance_field_as_if_two_sided", True)
            meshes_tool.set_lod_build_settings(mesh, 0, build)
    ue.EditorAssetLibrary.save_loaded_asset(mesh)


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
    if name == "Ground" or name in trees_used:
        for mesh in meshes:
            dress(name, mesh)
    return meshes


def spawn(asset, label):
    factory = actors.spawn_actor_from_object if isinstance(asset, ue.StaticMesh) else actors.spawn_actor_from_class
    actor = factory(asset, ue.Vector(0, 0, 0))
    if not actor:
        raise RuntimeError("Could not spawn " + label)
    actor.set_actor_label(label)
    actor.root_component.set_mobility(ue.ComponentMobility.MOVABLE)
    return actor


def orient(actor, p):
    # The same conversion as TreeGroveLogic, for scenes without the C++ plug-in.
    def turn(axis, angle):
        return ue.MathLibrary.quat_make_from_euler(ue.Vector(*[math.degrees(angle) * v for v in axis]))

    spin = ue.MathLibrary.multiply_quat_quat
    q = spin(spin(turn((1, 0, 0), -p[3]), turn((0, 0, 1), -p[4])), turn((0, 1, 0), -p[5]))
    optical = isinstance(actor, (ue.CameraActor, ue.Light))
    if optical:
        q = spin(q, turn((0, 0, 1), -math.pi / 2))
    size = (1, 1, 1) if optical else (p[6], p[8], p[7])
    place_at = ue.Vector(p[0] * 100, p[2] * 100, p[1] * 100)
    actor.set_actor_transform(ue.Transform(place_at, q.rotator(), ue.Vector(*size)), False, False)
    actor.set_actor_hidden_in_game(not p[9])
    actor.root_component.set_visibility(bool(p[9]), True)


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


trees_used = {name for item in data["items"] if item["kind"] == "tree" for name in model_names(item)}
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
sunlight.set_editor_property("atmosphere_sun_light", True)
spawn(ue.SkyAtmosphere, "Sky")
# Studio's ambient light is neutral, so use a flat grey sky light instead of a blue capture.
sky = spawn(ue.SkyLight, "Ambient").get_component_by_class(ue.SkyLightComponent)
sky.set_editor_property("source_type", ue.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
sky.set_editor_property("cubemap", ue.load_asset("/Engine/EngineResources/GrayLightTextureCube"))
sky.set_intensity(data["environment"]["sky"] / math.pi)
haze = spawn(ue.ExponentialHeightFog, "Haze").get_component_by_class(ue.ExponentialHeightFogComponent)
haze.set_fog_density(0.005)
haze.set_start_distance(20000)
# Fade the empty horizon into the sky.
haze.set_fog_inscattering_color(ue.LinearColor(0.16, 0.22, 0.27, 1.0))
# Studio has a fixed exposure and no film curve. Either would wash out its colours.
grade = spawn(ue.PostProcessVolume, "Exposure")
grade.set_editor_property("unbound", True)
look = grade.get_editor_property("settings")
for field, value in {"auto_exposure_method": ue.AutoExposureMethod.AEM_MANUAL,
                     "auto_exposure_apply_physical_camera_exposure": False,
                     "auto_exposure_bias": 0.0,
                     "tone_curve_amount": 0.0,
                     "expand_gamut": 0.0,
                     "blue_correction": 0.0,
                     "vignette_intensity": 0.0,
                     "dynamic_global_illumination_method": ue.DynamicGlobalIlluminationMethod.LUMEN,
                     "reflection_method": ue.ReflectionMethod.LUMEN,
                     "lumen_scene_lighting_quality": 2.0,
                     "lumen_scene_detail": 2.0,
                     "lumen_final_gather_quality": 2.0}.items():
    look.set_editor_property("override_" + field, True)
    look.set_editor_property(field, value)
grade.set_editor_property("settings", look)
ue.EditorAssetLibrary.save_directory(base + "/Materials")
slots, parts, poses, programs, ids = [], [], [], [], []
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
    ids.append(item.get("id", ""))
    programs.append(item.get("graph", -1))
    if item["kind"] == "tree":
        trees.append(index)
    if item["kind"] == "wind":
        zones.append(index)
        wind = item["wind"]
        radius = wind["radius"] if wind["mode"] == "sphere" else 0
        fields.append(ue.Vector4(radius, wind["strength"], wind["flutter"], wind["pulse"]))
for actor, slot, level in zip(parts, slots, detail):
    pose = poses[slot * 10:slot * 10 + 10]
    if level > 0:
        pose[9] = 0
    orient(actor, pose)
needs_logic = any(item.get("wind") or item.get("lod") or item.get("graph", -1) >= 0
                  for item in data["items"])
if needs_logic and hasattr(ue, "TreeGroveDirector"):
    director = spawn(ue.TreeGroveDirector, "TreeGen")
    logic = director.get_component_by_class(ue.TreeGroveLogic)
    for field, value in {"parts": parts, "slots": slots, "poses": poses, "ids": ids,
                         "detail": detail, "thresholds": thresholds,
                         "tree_slots": trees, "wind_slots": zones, "wind_fields": fields,
                         "programs": programs, "active_lens": data["camera"],
                         "editor_view": parts[-1]}.items():
        logic.set_editor_property(field, value)
    logic.place()
else:
    if needs_logic:
        ue.log_warning("Build the TreeGrove plug-in for wind, LOD switching and Blueprint motion.")
    active = data["camera"]
    if active < 0 or not data["items"][active]["pose"][9]:
        active = len(poses) // 10 - 1
    lens = parts[slots.index(active)]
    lens.set_editor_property("auto_activate_for_player", ue.AutoReceiveInput.PLAYER0)
if not levels.save_current_level():
    raise RuntimeError("Could not save Grove level")
