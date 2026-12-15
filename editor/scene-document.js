import { assetKind } from '../src/catalog.js'
import { rules } from '../src/rules.js'

const object = (v) => v && typeof v === 'object' && !Array.isArray(v)
const id = (v) => typeof v === 'string' && /^[\w-]{1,80}$/.test(v)
const number = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi
const vector = (v, lo, hi) =>
  Array.isArray(v) && v.length === 3 && v.every((n) => number(n, lo, hi)) && ![...v].includes(undefined)

const daylight = { sun: 2.9, azimuth: -53, sky: 2.15, shadows: true }
export const newScene = () => ({
  kind: 'treegen-scene',
  version: 1,
  environment: { ...daylight },
  models: [],
  terrain: { size: 256, resolution: 65, heights: Array(65 ** 2).fill(0) },
  prefabs: [],
  entities: [],
})

export const sceneByteLimit = 32 * 1024 * 1024

export function packScene(scene) {
  const overrides = [], indices = new Map()
  const entities = scene.entities.map((entity) => {
    if (!entity.override) return entity
    if (!indices.has(entity.override)) indices.set(entity.override, overrides.push(entity.override) - 1)
    return { ...entity, override: indices.get(entity.override) }
  })
  return { ...scene, entities, overrides }
}

export function readScene(input) {
  if (!object(input) || input.kind !== 'treegen-scene' || input.version !== 1)
    throw Error('Unsupported scene project.')
  const { terrain, prefabs, entities, environment = daylight } = input
  if (!object(environment) || !number(environment.sun, 0, 6) || !number(environment.sky, 0, 4) ||
      !number(environment.azimuth, -180, 180) || typeof environment.shadows !== 'boolean')
    throw Error('Invalid scene environment.')
  if (
    !object(terrain) || !number(terrain.size, 16, 8192) ||
    !Number.isInteger(terrain.resolution) || !number(terrain.resolution, 2, 257) ||
    !Array.isArray(terrain.heights) || terrain.heights.length !== terrain.resolution ** 2 ||
    !Array.from(terrain.heights).every((v) => number(v, -4096, 4096)) ||
    !Array.isArray(prefabs) || prefabs.length > 512 ||
    !Array.isArray(entities) || entities.length > 20000
  ) throw Error('Invalid scene terrain or object count.')
  const ids = new Set()
  const clean = (items, validate) => Array.from(items, (v) => {
    if (!object(v) || !id(v.id) || ids.has(v.id)) throw Error('Invalid or duplicate scene ID.')
    const value = validate(v)
    ids.add(v.id)
    return value
  })
  const recipe = (v) => {
    if (!object(v) || assetKind[v.species] !== 'tree') throw Error('Unknown tree prefab.')
    return rules(v)
  }
  const nameOf = (v) => {
    if (typeof v !== 'string' || !v.trim() || v.length > 100) throw Error('Invalid asset name.')
    return v
  }
  if (!Array.isArray(input.models ?? []) || (input.models?.length ?? 0) > 512) throw Error('Invalid models.')
  const models = clean(input.models ?? [], ({ id, data }) => {
    if (typeof data !== 'string' || data.length > 16 * 1024 * 1024 ||
      !/^Z2xURgIAAA[A-Za-z0-9+/]+={0,2}$/.test(data)) throw Error('Invalid embedded GLB.')
    return { id, data }
  })
  const modelIds = new Set(ids)
  const p = clean(prefabs, ({ id, recipe: value, model, name, imported }) => {
    const info = { id, ...(name !== undefined && { name: nameOf(name) }), ...(imported === true && { imported }) }
    if (model === undefined) return { ...info, recipe: recipe(value) }
    if (!modelIds.has(model) || !info.name || value !== undefined) throw Error('Invalid model reference.')
    return { ...info, model }
  })
  const overrides = input.overrides ?? []
  if (!Array.isArray(overrides) || overrides.length > entities.length) throw Error('Invalid scene overrides.')
  const resolved = Array.from(overrides, recipe)
  const prefabIds = new Set(p.map((v) => v.id))
  const staticIds = new Set(p.filter((v) => v.model).map((v) => v.id))
  const e = clean(entities, ({ id, prefab, position, rotation, scale, hidden, override }) => {
    if (!prefabIds.has(prefab) || (staticIds.has(prefab) && override !== undefined) || !vector(position, -16384, 16384) ||
      !vector(rotation, -Math.PI * 2, Math.PI * 2) || !vector(scale, 0.01, 100) ||
      (hidden !== undefined && typeof hidden !== 'boolean'))
      throw Error('Invalid scene entity transform or prefab.')
    const value = Number.isInteger(override) && resolved[override] ? resolved[override] :
      override === undefined ? undefined : recipe(override)
    return { id, prefab, position: [...position], rotation: [...rotation], scale: [...scale],
      ...(hidden && { hidden }), ...(value && { override: value }) }
  })
  return { kind: input.kind, version: 1, environment: { ...environment }, terrain: { size: terrain.size, resolution: terrain.resolution,
    heights: [...terrain.heights] }, models, prefabs: p, entities: e }
}

export function selectEntities(current, ids, mode = 'replace') {
  const next = new Set(mode === 'replace' ? [] : current)
  for (const id of ids) {
    if (mode === 'toggle' && next.has(id)) next.delete(id)
    else next.add(id)
  }
  return next
}

export function sceneHistory(set, limit = 60) {
  const undo = [], redo = []
  function apply(command, forward, first = false) {
    set((document) => {
      const next = { ...document }
      if (command.environment) next.environment = command.environment[forward ? 1 : 0]
      for (const key of ['models', 'prefabs', 'entities']) {
        if (!command[key]) continue
        const rows = new Map(document[key].map((entry) => [entry.id, entry]))
        if (first) {
          const index = new Map(document[key].map((row, i) => [row.id, i]))
          command.removed[key] = command[key].filter(([before, after]) => before && !after)
            .map(([before]) => [index.get(before.id), before]).sort((a, b) => a[0] - b[0])
        }
        for (const [before, after] of command[key]) {
          const value = forward ? after : before
          if (value && (forward || after)) rows.set(value.id, value)
          else if (value) continue
          else rows.delete((before ?? after).id)
        }
        next[key] = [...rows.values()]
        if (!forward) for (const [i, row] of command.removed[key]) next[key].splice(i, 0, row)
      }
      return next
    }, command)
  }
  return {
    get canUndo() { return !!undo.length },
    get canRedo() { return !!redo.length },
    run(command) {
      if (!command.prefabs?.length && !command.entities?.length && !command.environment) return
      command = { ...command, removed: {} }
      undo.push(command)
      if (undo.length > limit) undo.shift()
      redo.length = 0
      apply(command, true, true)
    },
    undo() { if (undo.length) { const c = undo.pop(); redo.push(c); apply(c, false) } },
    redo() { if (redo.length) { const c = redo.pop(); undo.push(c); apply(c, true) } },
    clear() { undo.length = redo.length = 0 },
  }
}
