// Painted grass is stored as a mask: one bit per plant on a jittered grid. Position, size and
// shape all follow from the seed, so a million plants take a few hundred kilobytes and there
// is no need for a limit. Scenes saved before that list every plant, kept here as `loose`.
import { grassPresets } from '../src/ground.js'
import { plantKind } from '../src/plants/catalog.js'
import { resolveSpecies } from '../src/plants/names.js'
import { random } from '../src/rules.js'
import { containsGround } from './scene-chunks.js'

export const grassAssets = new Map([
  ...Object.entries(grassPresets)
    .filter(([, p]) => p.density)
    .map(([id, p]) => [id, p.name]),
  ...Object.keys(plantKind)
    .filter((id) => plantKind[id] === 'grass')
    .sort()
    .map((id) => [id, id]),
])

const maxAssets = 16
const side = 32
const bytes = (side * side) / 8
const inside = (v, low, high) => Number.isFinite(v) && v >= low && v <= high
const validLayer = ({ asset, seed, density, scale }) =>
  grassAssets.has(asset) && Number.isInteger(seed) && inside(density, 0.01, 100) && inside(scale, 0.1, 4)

export const noGrass = () => ({ layers: [], loose: [], count: 0 })

function decode(text) {
  const raw = atob(text)
  if (raw.length !== bytes) throw Error('Invalid grass cover.')
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

const encode = (mask) => btoa(String.fromCharCode(...mask))

function population(mask) {
  let total = 0
  for (let byte of mask) for (; byte; byte &= byte - 1) total++
  return total
}

// Candidates for a whole block: x, z, chance and seed. Brushing over the same ground needs
// them many times, so keep the most recent blocks.
const recent = new Map()
function candidates({ seed, density }, key) {
  const id = `${seed}:${density}:${key}`
  let plants = recent.get(id)
  if (plants) return plants
  const [bx, bz] = key.split(',').map(Number)
  const step = 1 / Math.sqrt(density)
  plants = new Float64Array(side * side * 4)
  for (let n = 0; n < side * side; n++) {
    const i = bx * side + (n % side),
      j = bz * side + Math.floor(n / side)
    const rng = random(seed ^ Math.imul(i, 73856093) ^ Math.imul(j, 19349663))
    plants[n * 4] = (i + rng()) * step
    plants[n * 4 + 1] = (j + rng()) * step
    plants[n * 4 + 2] = rng()
    plants[n * 4 + 3] = Math.floor(rng() * 1000000)
  }
  if (recent.size > 1200) recent.delete(recent.keys().next().value)
  recent.set(id, plants)
  return plants
}

export const blockSize = ({ density }) => side / Math.sqrt(density)

/** Plants in one block as [x, z, asset, seed, scale]. */
export function blockRows(layer, key, terrain) {
  const mask = decode(layer.blocks[key]),
    plants = candidates(layer, key)
  const rows = []
  for (let n = 0; n < side * side; n++) {
    if (!(mask[n >> 3] & (1 << (n & 7)))) continue
    const x = plants[n * 4],
      z = plants[n * 4 + 1]
    if (!terrain || containsGround(terrain, x, z))
      rows.push([x, z, layer.asset, plants[n * 4 + 3], layer.scale])
  }
  return rows
}

export function* grassRows(grass, terrain) {
  for (const row of grass.loose) if (!terrain || containsGround(terrain, row[0], row[1])) yield row
  for (const layer of grass.layers)
    for (const key of Object.keys(layer.blocks)) yield* blockRows(layer, key, terrain)
}

const total = (layers, loose) => layers.reduce((sum, layer) => sum + layer.count, loose.length)

export function readGrass(input = [], terrain) {
  const old = Array.isArray(input)
  const { layers = [], loose = [] } = old ? { loose: input } : (input ?? {})
  if (!Array.isArray(layers) || !Array.isArray(loose)) throw Error('Invalid grass cover.')
  const assets = new Set()
  const known = (name) => {
    const asset = resolveSpecies(name)
    if (!grassAssets.has(asset) || assets.add(asset).size > maxAssets)
      throw Error('Invalid grass placement.')
    return asset
  }
  const rows = Array.from(loose, (row) => {
    if (!Array.isArray(row) || row.length !== 5) throw Error('Invalid grass patch.')
    const [x, z, name, seed, scale] = row
    if (
      !inside(x, -1e6, 1e6) ||
      !inside(z, -1e6, 1e6) ||
      !inside(scale, 0.1, 4) ||
      !Number.isInteger(seed) ||
      !inside(seed, 0, 999999)
    )
      throw Error('Invalid grass placement.')
    return [x, z, known(name), seed, scale]
  }).filter(([x, z]) => !terrain || containsGround(terrain, x, z))
  const read = layers.map((layer) => {
    const result = {
      asset: known(layer?.asset),
      seed: layer.seed,
      density: layer.density,
      scale: layer.scale,
      count: 0,
      blocks: {},
    }
    if (!validLayer(result) || !layer.blocks || typeof layer.blocks !== 'object')
      throw Error('Invalid grass cover.')
    for (const [key, text] of Object.entries(layer.blocks)) {
      if (!/^-?\d{1,6},-?\d{1,6}$/.test(key) || typeof text !== 'string')
        throw Error('Invalid grass cover.')
      const count = population(decode(text))
      if (!count) continue
      result.blocks[key] = text
      result.count += count
    }
    return result
  })
  return { layers: read, loose: rows, count: total(read, rows) }
}

// Blocks touched by a dab, with how far each one reaches from its centre.
function* touched(layer, { x, z }, radius) {
  const size = blockSize(layer)
  for (let j = Math.floor((z - radius) / size); j <= Math.floor((z + radius) / size); j++)
    for (let i = Math.floor((x - radius) / size); i <= Math.floor((x + radius) / size); i++)
      yield `${i},${j}`
}

function edit(layer, points, radius, change) {
  const masks = new Map()
  for (const point of points)
    for (const key of touched(layer, point, radius)) {
      if (!masks.has(key)) {
        const text = layer.blocks[key]
        masks.set(key, { text, mask: text ? decode(text) : new Uint8Array(bytes) })
      }
      change(masks.get(key).mask, candidates(layer, key), point)
    }
  let blocks,
    count = layer.count
  for (const [key, { text, mask }] of masks) {
    const now = population(mask),
      next = now ? encode(mask) : undefined
    if (next === text) continue
    blocks ??= { ...layer.blocks }
    count += now - (text ? population(decode(text)) : 0)
    if (next) blocks[key] = next
    else delete blocks[key]
  }
  return blocks ? { ...layer, blocks, count } : layer
}

/** Paint or erase along a stroke. Returns the same object when nothing changed. */
export function grassStroke(
  { terrain, grass },
  points,
  { asset, radius, density, seed, scale, falloff, erase },
) {
  if (
    !(radius > 0 && radius <= 128) ||
    !(falloff >= 0 && falloff <= 2) ||
    (!erase && !validLayer({ asset, seed, density, scale }))
  )
    throw Error('Invalid grass brush.')
  if (erase) {
    const reach = radius * radius
    const loose = grass.loose.filter(
      ([x, z]) => !points.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 <= reach),
    )
    const layers = grass.layers.map((layer) =>
      edit(layer, points, radius, (mask, plants, p) => {
        for (let n = 0; n < side * side; n++)
          if ((plants[n * 4] - p.x) ** 2 + (plants[n * 4 + 1] - p.z) ** 2 <= reach)
            mask[n >> 3] &= ~(1 << (n & 7))
      }),
    )
    if (
      loose.length === grass.loose.length &&
      layers.every((layer, i) => layer.count === grass.layers[i].count)
    )
      return grass
    const kept = layers.filter((layer) => layer.count)
    return { layers: kept, loose, count: total(kept, loose) }
  }
  const used = new Set([...grass.loose.map((row) => row[2]), ...grass.layers.map((l) => l.asset), asset])
  if (used.size > maxAssets) throw Error(`A scene can mix ${maxAssets} kinds of grass.`)
  const same = (l) => l.asset === asset && l.seed === seed && l.density === density && l.scale === scale
  const before = grass.layers.find(same) ?? { asset, seed, density, scale, count: 0, blocks: {} }
  // Jitter once per world cell, not per dab. Repainting the same seed only fills gaps.
  const after = edit(before, points, radius, (mask, plants, p) => {
    for (let n = 0; n < side * side; n++) {
      if (mask[n >> 3] & (1 << (n & 7))) continue
      const x = plants[n * 4],
        z = plants[n * 4 + 1]
      const d = ((x - p.x) ** 2 + (z - p.z) ** 2) / (radius * radius)
      if (d >= 1 || plants[n * 4 + 2] >= (1 - d) ** falloff || !containsGround(terrain, x, z)) continue
      mask[n >> 3] |= 1 << (n & 7)
    }
  })
  if (after === before) return grass
  const layers = grass.layers.includes(before)
    ? grass.layers.map((layer) => (layer === before ? after : layer))
    : [...grass.layers, after]
  return { layers, loose: grass.loose, count: total(layers, grass.loose) }
}
