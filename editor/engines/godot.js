import { Color, Euler, Matrix4, Vector3 } from 'three'
import { emit } from './compiler.js'

const project = `config_version=5
[application]
config/name="TreeGen Scene"
run/main_scene="res://Grove.tscn"
[rendering]
renderer/rendering_method="forward_plus"
anti_aliasing/quality/msaa_3d=2
anti_aliasing/quality/screen_space_aa=1
lights_and_shadows/directional_shadow/size=8192
lights_and_shadows/directional_shadow/soft_shadow_filter_quality=4
lights_and_shadows/positional_shadow/atlas_size=8192
lights_and_shadows/positional_shadow/soft_shadow_filter_quality=4
environment/ssao/quality=3
environment/ssil/quality=3
global_illumination/sdfgi/probe_ray_count=3
`

function transform(pose) {
  const m = new Matrix4().makeRotationFromEuler(new Euler(...pose.slice(3, 6)))
  m.scale(new Vector3().fromArray(pose, 6)).setPosition(...pose.slice(0, 3))
  return `Transform3D(${[0, 4, 8, 1, 5, 9, 2, 6, 10, 12, 13, 14].map((i) => m.elements[i]).join(', ')})`
}

function cameraSettings(c) {
  return `projection = ${+(c.projection === 'orthographic')}
fov = ${c.fov}
size = ${c.height}
near = ${c.near}
far = ${c.far}`
}

function sceneText({ items, fallback, environment, sun, camera, shadows }) {
  const models = new Set([
    'Ground',
    ...items.flatMap((item) => item.lod?.models ?? [item.model]).filter(Boolean),
  ])
  // Studio's fog grows with squared distance, which leaves nearby trees clear. Godot's
  // exponential mode fogs them too. These depth values were matched side by side.
  const sky = new Color(environment.fogColor).convertLinearToSRGB().toArray().join(', ')
  const lines = ['[gd_scene format=3]', '[ext_resource type="Script" path="res://Play.gd" id="Play"]']
  for (const name of models)
    lines.push(`[ext_resource type="PackedScene" path="res://models/${name}.glb" id="${name}"]`)
  const angle = new Euler().setFromRotationMatrix(
    new Matrix4().lookAt(new Vector3(...sun), new Vector3(), new Vector3(0, 1, 0)),
  )
  const active = camera >= 0 && items[camera].pose[9] ? camera : -1
  // The eye sees the fog colour. Light bounced from the sky stays neutral, as in Studio, or a
  // sunset sky would stain every leaf and trunk.
  lines.push(`[sub_resource type="Shader" id="SkyShader"]
code = "shader_type sky;
uniform vec3 seen : source_color;
uniform vec3 cast : source_color;
void sky() { COLOR = AT_CUBEMAP_PASS ? cast : seen; }
"

[sub_resource type="ShaderMaterial" id="SkyMaterial"]
shader = SubResource("SkyShader")
shader_parameter/seen = Color(${sky}, 1)
shader_parameter/cast = Color(0.714, 0.812, 0.886, 1)

[sub_resource type="Sky" id="SkyDome"]
sky_material = SubResource("SkyMaterial")
radiance_size = 0

[sub_resource type="Environment" id="Sky"]
background_mode = 2
sky = SubResource("SkyDome")
ambient_light_source = 2
ambient_light_color = Color(0.95, 0.97, 1, 1)
ambient_light_energy = ${environment.sky / Math.PI}
reflected_light_source = 1
ssao_enabled = true
ssil_enabled = true
sdfgi_enabled = true
sdfgi_use_occlusion = true
sdfgi_energy = 0.8
fog_enabled = ${environment.fog}
fog_light_color = Color(${sky}, 1)
fog_sky_affect = 0.0
fog_mode = 1
fog_density = 1.0
fog_depth_begin = 0.0
fog_depth_end = ${environment.density > 0 ? 1.8 / environment.density : 1e6}
fog_depth_curve = 2.0

[node name="Grove" type="Node3D"]
script = ExtResource("Play")

[node name="Environment" type="WorldEnvironment" parent="."]
environment = SubResource("Sky")

[node name="Sun" type="DirectionalLight3D" parent="."]
transform = ${transform([0, 0, 0, angle.x, angle.y, angle.z, 1, 1, 1])}
light_energy = ${environment.sun / Math.PI}
shadow_enabled = ${environment.shadows && !!shadows}

[node name="Ground" parent="." instance=ExtResource("Ground")]

[node name="EditorView" type="Camera3D" parent="."]
transform = ${transform(fallback.pose)}
${cameraSettings(fallback.camera)}
current = ${active < 0}`)
  const types = {
    point: 'OmniLight3D',
    spot: 'SpotLight3D',
    directional: 'DirectionalLight3D',
    camera: 'Camera3D',
  }
  // Godot's light energy already includes the factor of pi in Studio's diffuse shading.
  // An attenuation of 2 is the inverse square falloff.
  for (const [i, item] of items.entries()) {
    const { kind, pose, light, model } = item
    lines.push(`[node name="Item${i}" type="${types[kind] ?? 'Node3D'}" parent="."]
transform = ${transform(light || item.camera ? [...pose.slice(0, 6), 1, 1, 1] : pose)}
visible = ${!!pose[9]}
metadata/treegen_id = ${JSON.stringify(item.id)}`)
    if (item.camera) lines.push(cameraSettings(item.camera), `current = ${active === i}`)
    if (light) {
      const rgb = new Color(light.color).convertLinearToSRGB().toArray()
      lines.push(
        `light_color = Color(${rgb.join(', ')}, 1)`,
        `light_energy = ${light.intensity / Math.PI}`,
        `shadow_enabled = ${!!shadows && light.shadows}`,
      )
      if (kind === 'spot')
        lines.push(
          `spot_angle = ${light.angle / 2}`,
          `spot_range = ${light.range}`,
          'spot_attenuation = 2',
        )
      if (kind === 'point') lines.push(`omni_range = ${light.range}`, 'omni_attenuation = 2')
    }
    if (item.lod) {
      lines.push(`[node name="Model" type="Node3D" parent="Item${i}"]`)
      item.lod.models.forEach((name, index) =>
        lines.push(
          `[node name="LOD${index}" parent="Item${i}/Model" instance=ExtResource("${name}")]\nvisible = ${index === 0}`,
        ),
      )
    } else if (model)
      lines.push(`[node name="Model" parent="Item${i}" instance=ExtResource("${model}")]`)
  }
  return lines.join('\n\n') + '\n'
}

export function godot({ data, programs }, templates) {
  const codes = data.keys.map((code) => 'KEY_' + code.replace(/^(Key|Digit|Arrow)/, '').toUpperCase())
  return {
    'project.godot':
      project +
      (data.quality?.lod
        ? `
[importer_defaults]
scene={
"meshes/generate_lods": false
}
`
        : ''),
    'Grove.tscn': sceneText(data),
    'Grass.gdshader': templates['Grass.gdshader'],
    'Leaf.gdshader': templates['Leaf.gdshader'],
    'Play.gd':
      templates['Play.gd'].replace('KEY_CODES', `[${codes.join(', ')}]`) +
      '\n' +
      emit(programs, 'godot'),
    'README.txt': `Import project.godot in Godot 4.5+ and press F5. Grove.tscn contains the placed assets.
Item numbers bind to manifest.json in order. Do not rename the Item nodes.
Trees sway as a whole and their leaves flutter in Leaf.gdshader.
When packaging a game include manifest.json in the export preset's non-resource filters.
Keep your own changes in an inherited scene outside this generated folder.`,
  }
}
