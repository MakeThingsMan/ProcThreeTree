import { Euler, Vector3 } from 'three'
import { packScene, readScene, sceneByteLimit } from './scene-document.js'
import { encodeModel } from './scene-models.js'

export async function placeGenerated(ctx, { name, bytes, placements, replace, cancelled }) {
  const scene = ctx.current()
  if (!placements.length) throw Error('Nothing to place.')
  if (scene.entities.length + placements.length - Number(!!replace) > 20000)
    throw Error('This batch exceeds the scene object limit.')
  if (replace && !scene.entities.includes(replace)) throw Error('The source tree changed.')
  if (bytes.length > 12 * 1024 ** 2) throw Error('Model exceeds 12 MiB. Try a smaller selection.')
  const data = encodeModel(bytes)
  const existing = scene.models.find((m) => m.data === data)
  const model = existing ?? { id: ctx.id(), data }
  const saved = scene.prefabs.find((p) => p.model === model.id && !p.imported)
  const prefab = saved ?? { id: ctx.id(), name: name.slice(0, 100), model: model.id }
  try {
    const source = await ctx.models.load(data)
    if (cancelled?.()) return
    if (ctx.current() !== scene || !ctx.editable()) throw Error('Scene changed. Try placing again.')
    const entities = placements.map(({ position, rotation, scale }, i) => {
      // Imported props use a centered, bottom-aligned pivot.
      const offset = source.pivot
        .clone()
        .multiplyScalar(scale)
        .applyEuler(new Euler(...rotation))
      return {
        id: !i && replace ? replace.id : ctx.id(),
        ...(!i && replace?.blueprintId && { blueprintId: replace.blueprintId }),
        prefab: prefab.id,
        position: new Vector3(...position).add(offset).toArray(),
        rotation,
        scale: [scale, scale, scale],
      }
    })
    const next = packScene({
      ...scene,
      models: existing ? scene.models : [...scene.models, model],
      prefabs: saved ? scene.prefabs : [...scene.prefabs, prefab],
      entities: [...scene.entities.filter((e) => e !== replace), ...entities],
    })
    if (new Blob([JSON.stringify(next)]).size > sceneByteLimit)
      throw Error('These props exceed the scene save limit.')
    readScene(next)
    ctx.run({
      models: existing ? [] : [[null, model]],
      prefabs: saved ? [] : [[null, prefab]],
      entities: entities.map((entity, i) => [!i ? (replace ?? null) : null, entity]),
    })
    ctx.select(entities.map((e) => e.id))
    ctx.notify(`${prefab.name} · ${entities.length} placed and saved in Prefabs.`)
  } finally {
    ctx.models.retain(ctx.current().models)
  }
}
