import { assetKind } from '../src/catalog.js'
import { resolveSpecies } from '../src/plants/names.js'
import { rules } from '../src/rules.js'
import { rootSiteSettings } from '../src/root-site.js'
import { readQuality, readCamera } from './scene-play-settings.js'
import { readRootNetwork } from './scene-root-network-bake.js'
import { readWood } from './wood-session.js'
import { readHanging } from '../src/hanging/plants.js'
import { readLight, readLighting } from './scene-lighting.js'
import { readMaterials } from './scene-materials.js'
import { readWind } from './scene-wind.js'
import { modelMetadata, readComponents } from './scene-component-data.js'
import { readBlueprints } from './scene-blueprints-runtime.js'
import { applySamples, layers, packTerrain, readTerrain } from './scene-terrain.js'
import { noGrass, readGrass } from './grass-cover.js'

const object = (v) => v && typeof v === 'object' && !Array.isArray(v)
const id = (v) => typeof v === 'string' && /^[\w-]{1,80}$/.test(v)
const number = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi
const vector = (v, lo, hi) =>
  Array.isArray(v) && v.length === 3 && v.every((n) => number(n, lo, hi)) && ![...v].includes(undefined)

const daylight = { sun: 2.9, azimuth: -53, sky: 2.15, shadows: true }
export const newScene = () => ({
  kind: 'treegen-scene',
  version: 1,
  name: 'Scene',
  environment: { ...daylight },
  models: [],
  objects: [],
  quality: readQuality(),
  cameraId: null,
  lighting: readLighting(),
  materials: [],
  blueprints: [],
  terrain: readTerrain({ size: 256, resolution: 257, heights: Array(257 ** 2).fill(0) }),
  grass: noGrass(),
  brushes: [],
  liveRoots: true,
  rootNetwork: null,
  prefabs: [],
  entities: [],
})

export const sceneByteLimit = 32 * 1024 * 1024

function packWithTerrain(scene, terrain) {
  const overrides = [], indices = new Map()
  const entities = scene.entities.map((entity) => {
    if (!entity.override) return entity
    if (!indices.has(entity.override)) indices.set(entity.override, overrides.push(entity.override) - 1)
    return { ...entity, override: indices.get(entity.override) }
  })
  return { ...scene, entities, overrides, terrain }
}

export function packScene(scene) {
  return packWithTerrain(scene, packTerrain(scene.terrain))
}

// History replaces committed terrain on every edit. Never cache mutable brush previews.
const budgetTerrain = new WeakMap()
export function packForBudget(scene) {
  const terrain = scene.terrain
  if (!budgetTerrain.has(terrain)) budgetTerrain.set(terrain, packTerrain(terrain))
  return packWithTerrain(scene, budgetTerrain.get(terrain))
}

export function readScene(input) {
  if (!object(input) || input.kind !== 'treegen-scene' || input.version !== 1)
    throw Error('Unsupported scene project.')
  const { terrain, prefabs, entities, environment = daylight } = input
  if (!object(environment) || !number(environment.sun, 0, 6) || !number(environment.sky, 0, 4) ||
      !number(environment.azimuth, -180, 180) || typeof environment.shadows !== 'boolean')
    throw Error('Invalid scene environment.')
  if (
    !Array.isArray(input.brushes ?? []) || input.brushes?.length > 128 ||
    typeof (input.liveRoots ?? true) !== 'boolean' ||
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
    if (!object(v) || assetKind[resolveSpecies(v.species)] !== 'tree') throw Error('Unknown tree prefab.')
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
  const modelIds = new Map(models.map(m => [m.id, modelMetadata(m)]))
  const p = clean(prefabs, ({ id, recipe: value, model, name, imported, components, wood, hanging }) => {
    const info = { id, ...readComponents({ components }, modelIds.get(model)), ...(name !== undefined && { name: nameOf(name) }), ...(imported === true && { imported }) }
    if (wood !== undefined && (model === undefined || imported)) throw Error('Invalid wood prefab.')
    if (hanging !== undefined && (model === undefined || imported || wood !== undefined)) throw Error('Invalid hanging plants.')
    if (model === undefined) return { ...info, recipe: recipe(value) }
    if (!modelIds.has(model) || !info.name || value !== undefined) throw Error('Invalid model reference.')
    return { ...info, model, ...(wood !== undefined && { wood: readWood(wood, recipe) }),
      ...(hanging !== undefined && { hanging: readHanging(hanging) }) }
  })
  const overrides = input.overrides ?? []
  if (!Array.isArray(overrides) || overrides.length > entities.length) throw Error('Invalid scene overrides.')
  const resolved = Array.from(overrides, recipe)
  // IndexedDB preserves shared recipe objects, including in older unpacked autosaves.
  const recovered = new WeakMap()
  function readOverride(value) {
    if (Number.isInteger(value) && resolved[value]) return resolved[value]
    if (!recovered.has(value)) recovered.set(value, recipe(value))
    return recovered.get(value)
  }
  const prefabIds = new Set(p.map((v) => v.id))
  const staticIds = new Map(p.filter((v) => v.model).map((v) => [v.id, modelIds.get(v.model)]))
  const materials = readMaterials(input.materials)
  const materialIds = new Set(materials.map(m => m.id))
  const blueprints = readBlueprints(input.blueprints)
  const links = ({materialId,blueprintId}) => {
    if (materialId != null && !materialIds.has(materialId)) throw Error('Unknown scene material.')
    if (blueprintId != null && !blueprints.some(g => g.id === blueprintId)) throw Error('Unknown blueprint.')
    return {...(materialId && {materialId}), ...(blueprintId && {blueprintId})}
  }
  if (!Array.isArray(input.objects ?? []) || input.objects?.length > 2048) throw Error('Invalid scene objects.')
  const objects = clean(input.objects ?? [], (item) => {
    const {id, name, kind, position, rotation, scale, hidden} = item
    if (!['empty','camera','point','directional','spot','wind'].includes(kind) ||
        !vector(position,-16384,16384) || !vector(rotation,-2*Math.PI,2*Math.PI) ||
        !vector(scale,.01,100) || (hidden !== undefined && typeof hidden !== 'boolean'))
      throw Error('Invalid scene object.')
    const o = { id, name:nameOf(name), kind, position:[...position], rotation:[...rotation], scale:[...scale], ...links(item), ...readComponents(item, false) }
    if (hidden) o.hidden = true
    if (kind === 'camera') o.camera = readCamera(item.camera)
    if (kind === 'wind') o.wind = readWind(item.wind)
    if (['point','directional','spot'].includes(kind)) o.light = readLight(item.light,kind)
    return o
  })
  const cameraId = input.cameraId ?? null
  if (cameraId !== null && !objects.some(o => o.id === cameraId && o.kind === 'camera'))
    throw Error('Unknown active camera.')
  const e = clean(entities, item => {
    const { id, prefab, position, rotation, scale, hidden, override, rootBake } = item
    const { treeSeed, tint, independent } = item
    if ((treeSeed !== undefined && (!Number.isInteger(treeSeed) || !number(treeSeed,0,999999) || override !== undefined)) ||
        (tint !== undefined && !vector(tint,0,1)) ||
        (independent !== undefined && (typeof independent !== 'boolean' || independent && override === undefined)) ||
        (staticIds.has(prefab) && (treeSeed !== undefined || tint !== undefined || independent)))
      throw Error('Invalid painted tree.')
    if (!prefabIds.has(prefab) || (staticIds.has(prefab) && override !== undefined) || !vector(position, -16384, 16384) ||
      !vector(rotation, -Math.PI * 2, Math.PI * 2) || !vector(scale, 0.01, 100) ||
      (hidden !== undefined && typeof hidden !== 'boolean'))
      throw Error('Invalid scene entity transform or prefab.')
    const value = override === undefined ? undefined : readOverride(override)
    return { id, prefab, position: [...position], rotation: [...rotation], scale: [...scale], ...links(item),
      ...readComponents(item, staticIds.get(prefab)),
      ...(hidden && { hidden }), ...(value && { override: value }),
      ...(independent && { independent }), ...(treeSeed !== undefined && { treeSeed }), ...(tint && { tint: [...tint] }),
      ...(rootBake != null && { rootBake: rootSiteSettings(rootBake) }) }
  })
  const brushes = clean(input.brushes ?? [], (b) => {
    if (!['instance','normal',undefined].includes(b.mode) ||
        (b.seed != null && (!Number.isInteger(b.seed) || !number(b.seed,0,999999))) ||
        (b.variants !== undefined && (!Number.isInteger(b.variants) || !number(b.variants,0,16))) ||
        (b.mix !== undefined && !number(b.mix,0,100)) ||
        [b.from,b.to].some(c => (c !== undefined || b.mix) && (typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c))))
      throw Error('Invalid brush variation.')
    if (!Array.isArray(b.palette) || !b.palette.length || b.palette.length > 512 ||
        typeof b.name !== 'string' || !b.name.trim() || b.name.length > 80 ||
        !Number.isInteger(b.density) || !number(b.density, 1, 100) || !number(b.spacing,.1,100) ||
        !number(b.radius,.5,128) || !number(b.minScale,.01,100) || !number(b.maxScale,b.minScale,100) ||
        !number(b.minHeight,-4096,4096) || !number(b.maxHeight,b.minHeight,4096) ||
        !number(b.minSlope,0,90) || !number(b.maxSlope,b.minSlope,90) || !number(b.yaw,0,180) ||
        !Number.isInteger(b.layer) || !number(b.layer,-1,layers.length-1)) throw Error('Invalid planting brush.')
    const palette = Array.from(b.palette, ({ prefab, weight }) => {
      if (!prefabIds.has(prefab) || staticIds.has(prefab) || !number(weight,1,100)) throw Error('Invalid brush palette.')
      return { prefab, weight }
    })
    return { ...b, palette }
  })
  const ground = readTerrain(terrain)
  return { kind: input.kind, version: 1, environment: { ...environment }, terrain: ground,
    grass: readGrass(input.grass, ground),
    name: input.name === undefined ? 'Scene' : nameOf(input.name),
    quality:readQuality(input.quality), lighting:readLighting(input.lighting), cameraId, objects, materials, blueprints,
    rootNetwork: readRootNetwork(input.rootNetwork),
    models, prefabs: p, entities: e, brushes, liveRoots: input.liveRoots ?? true }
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
      for (const [key, pair] of Object.entries(command.settings ?? {})) next[key] = pair[forward ? 1 : 0]
      if (command.terrain) {
        next.terrain = { ...document.terrain, heights: document.terrain.heights.slice(), weights: document.terrain.weights.slice() }
        applySamples(next.terrain, command.terrain[forward ? 1 : 0])
      }
      for (const key of ['models', 'prefabs', 'entities', 'brushes', 'objects']) {
        if (!command[key]?.length) continue
        const rows = new Map(document[key].map((entry) => [entry.id, entry]))
        if (first) {
          const removed = command[key].filter(([before, after]) => before && !after)
          if (removed.length) {
            const index = new Map(document[key].map((row, i) => [row.id, i]))
            command.removed[key] = removed.map(([before]) => [index.get(before.id), before])
              .sort((a, b) => a[0] - b[0])
          }
        }
        for (const [before, after] of command[key]) {
          const value = forward ? after : before
          if (value && (forward || after)) rows.set(value.id, value)
          else if (value) continue
          else rows.delete((before ?? after).id)
        }
        next[key] = [...rows.values()]
        if (!forward) for (const [i, row] of command.removed[key] ?? []) next[key].splice(i, 0, row)
      }
      return next
    }, command)
  }
  return {
    get canUndo() { return !!undo.length },
    get canRedo() { return !!redo.length },
    run(command) {
      if (!command.prefabs?.length && !command.entities?.length && !command.environment &&
          !command.brushes?.length && !command.terrain && !command.settings && !command.objects?.length) return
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
