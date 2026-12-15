import { Color, Euler, Matrix4, Vector3 } from 'three'
import { emit } from './compiler.js'

const project = `config_version=5
[application]
config/name="TreeGen Scene"
run/main_scene="res://Grove.tscn"
[rendering]
renderer/rendering_method="gl_compatibility"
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
  const lines = ['[gd_scene format=3]', '[ext_resource type="Script" path="res://Play.gd" id="Play"]']
  for (const name of models)
    lines.push(`[ext_resource type="PackedScene" path="res://models/${name}.glb" id="${name}"]`)
  const angle = new Euler().setFromRotationMatrix(
    new Matrix4().lookAt(new Vector3(...sun), new Vector3(), new Vector3(0, 1, 0)),
  )
  const active = camera >= 0 && items[camera].pose[9] ? camera : -1
  lines.push(`[sub_resource type="Environment" id="Sky"]
background_mode = 1
background_color = Color(0.71, 0.81, 0.89, 1)
ambient_light_source = 2
ambient_light_color = Color(0.95, 0.97, 1, 1)
ambient_light_energy = ${environment.sky / Math.PI}

[node name="Grove" type="Node3D"]
script = ExtResource("Play")

[node name="Environment" type="WorldEnvironment" parent="."]
environment = SubResource("Sky")

[node name="Sun" type="DirectionalLight3D" parent="."]
transform = ${transform([0, 0, 0, angle.x, angle.y, angle.z, 1, 1, 1])}
light_energy = ${environment.sun}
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
        `light_energy = ${light.intensity}`,
        `shadow_enabled = ${!!shadows && light.shadows}`,
      )
      if (kind === 'spot') lines.push(`spot_angle = ${light.angle / 2}`, `spot_range = ${light.range}`)
      if (kind === 'point') lines.push(`omni_range = ${light.range}`)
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
    'Play.gd':
      templates['Play.gd'].replace('KEY_CODES', `[${codes.join(', ')}]`) +
      '\n' +
      emit(programs, 'godot'),
    'README.txt': `Import project.godot in Godot 4.5+ and press F5. Grove.tscn contains the placed assets.
Item numbers bind to manifest.json in order. Do not rename the Item nodes.
Wind approximates whole-tree sway, not leaf deformation.
When packaging a game include manifest.json in the export preset's non-resource filters.
Keep your own changes in an inherited scene outside this generated folder.`,
  }
}
