import { createRuntime } from '../scene-blueprints-runtime.js'

export function blender({ data, programs }, templates, scene) {
  const fps = 30
  const frames = []
  const items = [...scene.objects, ...scene.entities]
  const targets = new Set()
  for (const [who, item] of data.items.entries()) {
    if (item.graph < 0) continue
    for (const { type, target } of programs[item.graph].steps) {
      if (
        target !== undefined &&
        ['setTransform', 'addTransform', 'setVisible', 'toggleVisible'].includes(type)
      )
        targets.add(target < 0 ? who : target)
    }
  }
  if (targets.size > 500) throw Error('Blender bake supports up to 500 animated targets.')
  // The validated document is detached from the live editor and from scene.json.
  const runtime = createRuntime(scene, null)
  const last = new Map()
  for (let frame = 1; targets.size && frame <= fps * 5; frame++) {
    runtime.tick(frame / fps, 1 / fps)
    for (const i of targets) {
      const item = items[i]
      const pose = [...item.position, ...item.rotation, ...item.scale, +!item.hidden]
      const previous = last.get(i)
      if (previous && pose.every((n, k) => previous.pose[k] === n)) continue
      if (previous && previous.frame < frame - 1) frames.push({ ...previous, frame: frame - 1 })
      const entry = { frame, i, pose }
      frames.push(entry)
      last.set(i, entry)
    }
  }
  runtime.dispose()
  return {
    'import_scene.py': templates['import_scene.py'],
    'animation.json': JSON.stringify({ fps, frames }),
    'README.txt': `Blender 4.3+: open import_scene.py from the extracted folder in the Text Editor
and Run Script, or launch blender --python /path/to/import_scene.py in a clean file.
Save As a new .blend. Geometry is shared across editable collection instances.
Blueprints are sampled for five seconds at 30 fps without input. No gameplay runtime.
${data.keys.length ? 'Unbaked keyboard controls: ' + data.keys.join(', ') : ''}
Wind zones become markers, not simulated foliage. Camera switching isn't baked.
Use an empty scene: the script adds objects and sets the scene camera and timeline.`,
  }
}
