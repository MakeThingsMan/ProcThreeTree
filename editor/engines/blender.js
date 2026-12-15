import { firstSignal } from './compiler.js'
import { createRuntime } from '../scene-blueprints-runtime.js'

function unchanged(item, pose) {
  for (let k = 0; k < 3; k++) {
    if (
      item.position[k] !== pose[k] ||
      item.rotation[k] !== pose[k + 3] ||
      item.scale[k] !== pose[k + 6]
    )
      return false
  }
  return +!item.hidden === pose[9]
}

export function blender({ data, programs }, templates, scene) {
  const fps = 30
  const frames = []
  const items = [...scene.objects, ...scene.entities]
  const targets = new Set()
  for (const [who, item] of data.items.entries()) {
    if (
      item.graph < 0 ||
      !programs[item.graph].triggers.some(({ event }) => event < 2 || event >= firstSignal)
    )
      continue
    for (const { type, target } of programs[item.graph].steps) {
      if (
        target !== undefined &&
        ['setTransform', 'addTransform', 'setVisible', 'toggleVisible'].includes(type)
      )
        targets.add(target < 0 ? who : target)
    }
  }
  // The validated document is detached from the live editor and from scene.json.
  const runtime = createRuntime(scene, null)
  const last = new Map()
  for (let frame = 1; targets.size && frame <= fps * 5; frame++) {
    runtime.tick(frame / fps, 1 / fps)
    for (const i of targets) {
      const item = items[i]
      const previous = last.get(i)
      const original = data.items[i].pose
      if (unchanged(item, previous?.pose ?? original)) continue
      if (!previous && last.size >= 500) throw Error('Blender bake supports up to 500 animated targets.')
      if ((previous?.frame ?? 0) < frame - 1)
        frames.push({ i, pose: previous?.pose ?? original, frame: frame - 1 })
      const pose = [...item.position, ...item.rotation, ...item.scale, +!item.hidden]
      const entry = { frame, i, pose }
      frames.push(entry)
      last.set(i, entry)
    }
  }
  runtime.dispose()
  return {
    'TreeGenScene.blend': Uint8Array.from(atob(templates['scene.blend.txt'].trim()), (c) =>
      c.charCodeAt(0),
    ),
    'import_scene.py': templates['import_scene.py'],
    'animation.json': JSON.stringify({ fps, frames }),
    'README.txt': `Blender 5.2+: extract the whole ZIP and open TreeGenScene.blend. Choose Allow Execution
when Blender asks. The first time, it builds the scene and saves it into that file.

Blender 4.3 to 5.1, or to add the scene to your own file: open import_scene.py from this
folder in the Text Editor and Run Script, then save.

Geometry is shared across editable collection instances.
Blueprints are sampled for five seconds at 30 fps without input. No gameplay runtime.
${data.keys.length ? 'Unbaked keyboard controls: ' + data.keys.join(', ') : ''}
Wind zones become markers, not simulated foliage. Camera switching isn't baked.
LOD is selected once at import for the scene camera. LOD0/1/2 collection references,
switch sizes and leaf tint are custom properties. Leaf colour uses Object Info on Principled materials.
Use an empty scene: the script adds objects and sets the scene camera and timeline.`,
  }
}
