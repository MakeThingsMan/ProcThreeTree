import { Euler, Vector3 } from 'three'
import { packScene, readScene, sceneByteLimit } from './scene-document.js'
import { encodeModel } from './scene-models.js'

export async function placeGenerated(ctx, { name, bytes, placements, replace, cancelled, wood, hanging, quiet }) {
  const scene = ctx.current()
  if (!placements.length) throw Error('Nothing to place.')
  if (scene.entities.length + placements.length - Number(!!replace) > 20000)
    throw Error('This batch exceeds the scene object limit.')
  if (replace && !scene.entities.includes(replace)) throw Error('The source tree changed.')
  if (bytes.length > 12 * 1024 ** 2) throw Error('Model exceeds 12 MiB. Try a smaller selection.')
  const data = encodeModel(bytes)
  const existing = scene.models.find((m) => m.data === data)
  const prior =
    (wood || hanging) &&
    scene.prefabs.find((p) => p.id === replace?.prefab && (wood ? p.wood : p.hanging))
  // Edit a single-use asset in place. A shared prefab forks only the selected placement.
  const update = prior && !scene.entities.some((e) => e !== replace && e.prefab === prior.id)
  const previous =
    update && !scene.prefabs.some((p) => p !== prior && p.model === prior.model)
      ? scene.models.find((m) => m.id === prior.model)
      : null
  const model = existing ?? { id: previous?.id ?? ctx.id(), data }
  const saved =
    !wood &&
    !hanging &&
    scene.prefabs.find((p) => p.model === model.id && !p.imported && !p.wood && !p.hanging)
  const prefab = saved || {
    id: update ? prior.id : ctx.id(),
    name: update ? prior.name : name.slice(0, 100),
    model: model.id,
  }
  try {
    const source = await ctx.models.load(data)
    if (cancelled?.()) return
    if (ctx.current() !== scene || !ctx.editable()) throw Error('Scene changed. Try placing again.')
    if (wood) {
      prefab.wood = {
        ...wood,
        pieces: wood.pieces.map((p) => ({
          ...p,
          position: new Vector3(...p.position).sub(source.pivot).toArray(),
        })),
      }
    }
    if (hanging) {
      const { x, y, z } = source.pivot
      const mm = (v) => Math.round(v * 1000) / 1000
      // The painted area moves with the plants, so store it from their pivot.
      prefab.hanging = {
        ...hanging,
        area: hanging.area.map(([a, b, c, ...rest]) => [mm(a - x), mm(b - y), mm(c - z), ...rest.map(mm)]),
      }
    }
    const entities = placements.map(({ position, rotation, scale }, i) => {
      // Imported props use a centered, bottom-aligned pivot.
      const dimensions = Array.isArray(scale) ? scale : [scale, scale, scale]
      const offset = source.pivot
        .clone()
        .multiply(new Vector3(...dimensions))
        .applyEuler(new Euler(...rotation))
      return {
        id: !i && replace ? replace.id : ctx.id(),
        ...(!i && replace?.blueprintId && { blueprintId: replace.blueprintId }),
        ...(!i && prior && replace.materialId && { materialId: replace.materialId }),
        prefab: prefab.id,
        position: new Vector3(...position).add(offset).toArray(),
        rotation,
        scale: dimensions,
      }
    })
    const remove = existing && previous && previous !== existing
    const next = packScene({
      ...scene,
      models: remove
        ? scene.models.filter((m) => m !== previous)
        : existing
          ? scene.models
          : previous
            ? scene.models.map((m) => (m === previous ? model : m))
            : [...scene.models, model],
      prefabs: update
        ? scene.prefabs.map((p) => (p === prior ? prefab : p))
        : saved
          ? scene.prefabs
          : [...scene.prefabs, prefab],
      entities: [...scene.entities.filter((e) => e !== replace), ...entities],
    })
    if (new Blob([JSON.stringify(next)]).size > sceneByteLimit)
      throw Error('These props exceed the scene save limit.')
    readScene(next)
    ctx.run({
      models: remove ? [[previous, null]] : existing ? [] : [[previous, model]],
      prefabs: saved ? [] : [[update ? prior : null, prefab]],
      entities: entities.map((entity, i) => [!i ? (replace ?? null) : null, entity]),
    })
    if (!quiet) {
      ctx.select(entities.map((e) => e.id))
      ctx.notify(`${prefab.name} · ${entities.length} placed and saved in Prefabs.`)
    }
    return entities
  } finally {
    ctx.models.retain(ctx.current().models)
  }
}
