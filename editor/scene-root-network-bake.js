import { clamp, randomStream, sampleIndex, terrainSample } from './scene-terrain.js'

const tileWidth = 16
const cellWidth = tileWidth / 2 // Longest possible link is one search cell.
const maxTrees = 20000
const validId = (id) => typeof id === 'string' && /^[\w-]{1,80}$/.test(id)
const validTile = (n) => Number.isInteger(n) && Math.abs(n) <= 16384 / tileWidth

function invalid() {
  throw Error('Invalid scene root network.')
}

function readBake(bake) {
  if (bake == null) return null
  if (bake.version !== 1 || !Array.isArray(bake.tiles) || bake.tiles.length > maxTrees) invalid()
  const keys = new Set(),
    ids = new Set()
  const tiles = Array.from(bake.tiles, (tile) => {
    const { x, z, signature, rows } = tile ?? {}
    if (
      !validTile(x) ||
      !validTile(z) ||
      keys.has(x + ':' + z) ||
      typeof signature !== 'string' ||
      !/^[\da-f]{16}$/.test(signature) ||
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length + ids.size > maxTrees
    )
      invalid()
    keys.add(x + ':' + z)
    return {
      x,
      z,
      signature,
      rows: Array.from(rows, (row) => {
        if (!Array.isArray(row) || row.length !== 4) invalid()
        const [id, fan, graft, fungus] = row
        if (
          !validId(id) ||
          ids.has(id) ||
          !Number.isInteger(fan) ||
          fan < 0 ||
          fan > 0xffffffff ||
          (graft !== null && graft === fungus)
        )
          invalid()
        ids.add(id)
        for (const target of [graft, fungus])
          if (target !== null && (!validId(target) || target <= id)) invalid()
        return [...row]
      }),
    }
  })
  // A stale bake can reference deleted trees, but must be internally consistent.
  for (const tile of tiles)
    for (const [, , graft, fungus] of tile.rows)
      if ((graft && !ids.has(graft)) || (fungus && !ids.has(fungus))) invalid()
  return { version: 1, tiles }
}

export function readRootNetwork(raw) {
  if (raw == null) return null
  if (typeof raw !== 'object' || Array.isArray(raw)) invalid()
  const { reach = 3, depth = 0.35, grafts = true, mycorrhiza = true, xray = true } = raw
  if (
    !Number.isFinite(reach) ||
    reach < 0.5 ||
    reach > 4 ||
    !Number.isFinite(depth) ||
    depth < 0.1 ||
    depth > 2 ||
    ![grafts, mycorrhiza, xray].every((v) => typeof v === 'boolean')
  )
    invalid()
  return { reach, depth, grafts, mycorrhiza, xray, bake: readBake(raw.bake) }
}

// Hash the float32 samples in the same precision used by scene terrain storage.
// Include the outer interpolation vertices and a margin for bends at link edges.
function signature(text, terrain, tile, margin) {
  let a = 2166136261,
    b = 5381
  function add(value) {
    a = Math.imul(a ^ value, 16777619)
    b = Math.imul(b, 33) ^ value
  }
  for (let i = 0; i < text.length; i++) add(text.charCodeAt(i))
  if (terrain) {
    const low = (v) => Math.floor(sampleIndex(terrain, v * tileWidth - margin))
    const high = (v) => Math.ceil(sampleIndex(terrain, (v + 1) * tileWidth + margin))
    const left = low(tile.x),
      right = high(tile.x),
      bottom = high(tile.z)
    const value = new Float32Array(1),
      bits = new Uint32Array(value.buffer)
    for (let z = low(tile.z); z <= bottom; z++)
      for (let x = left; x <= right; x++) {
        value[0] = terrain.heights[z * terrain.resolution + x]
        // Mix the sign and exponent into low bits too. Otherwise pairs of
        // equal-magnitude sign flips can cancel in a 32-bit rolling hash.
        add(bits[0] >>> 16)
        add(bits[0] & 65535)
      }
  }
  return [a, b].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('')
}

function linkKind(a, b, distanceSq, settings) {
  if (!distanceSq) return null
  if (settings.grafts && a.species === b.species && distanceSq <= settings.reach ** 2) return 'graft'
  if (settings.mycorrhiza && distanceSq <= (2 * settings.reach) ** 2) return 'fungus'
  return null
}

const distanceSquared = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2

function matches(tile, baked, trees, settings) {
  if (baked?.signature !== tile.signature || baked.rows.length !== tile.trees.length) return false
  return baked.rows.every(([id, , graft, fungus], index) => {
    const tree = tile.trees[index]
    function valid(target, kind) {
      if (!target) return true
      const other = trees.get(target)
      return other && linkKind(tree, other, distanceSquared(tree, other), settings) === kind
    }
    return tree.id === id && valid(graft, 'graft') && valid(fungus, 'fungus')
  })
}

function* neighborhood(tiles, tile) {
  for (let z = tile.z - 1; z <= tile.z + 1; z++)
    for (let x = tile.x - 1; x <= tile.x + 1; x++) yield tiles.get(x + ':' + z)
}

// Scan inputs on committed scene edits. This never searches for new links.
export function inspectRootNetwork({ rootNetwork: settings, entities, prefabs, terrain }) {
  const recipes = new Map(prefabs.filter((p) => !p.model).map((p) => [p.id, p.recipe]))
  const tiles = new Map(),
    trees = new Map()
  for (const entity of entities) {
    if (entity.hidden || !recipes.has(entity.prefab)) continue
    const { species, radius, seed } = entity.override ?? recipes.get(entity.prefab)
    const [x, , z] = entity.position
    const tree = {
      id: entity.id,
      x,
      z,
      y: terrainSample(terrain, x, z),
      species,
      seed: entity.override ? seed : (entity.treeSeed ?? seed),
      yaw: entity.rotation[1],
      radius: radius * Math.sqrt(entity.scale[0] * entity.scale[2]),
    }
    trees.set(tree.id, tree)
    const tx = Math.floor(x / tileWidth),
      tz = Math.floor(z / tileWidth),
      key = tx + ':' + tz
    if (!tiles.has(key)) tiles.set(key, { x: tx, z: tz, trees: [] })
    tiles.get(key).trees.push(tree)
  }
  for (const tile of tiles.values()) {
    tile.trees.sort((a, b) => (a.id < b.id ? -1 : 1))
    tile.stamp = signature(JSON.stringify(tile.trees))
  }
  const { reach, depth, grafts, mycorrhiza, bake } = settings
  const previous = new Map(bake?.tiles.map((tile) => [tile.x + ':' + tile.z, tile]))
  let dirty = 0,
    graftCount = 0,
    fungusCount = 0,
    bakedTrees = 0
  for (const [key, tile] of tiles) {
    const inputs = [terrain.size, terrain.resolution, reach, depth, grafts, mycorrhiza]
    // An owner's choice only depends on this halo. No recursive propagation
    // through a neighbor's own chosen links or its tile signature.
    for (const neighbor of neighborhood(tiles, tile)) inputs.push(neighbor?.stamp)
    tile.signature = signature(inputs.join('/'), terrain, tile, 2 * reach + 1)
    const cached = previous.get(key)
    previous.delete(key)
    if (matches(tile, cached, trees, settings)) {
      tile.cached = cached
      bakedTrees += cached.rows.length
      for (const [, , graft, fungus] of cached.rows) {
        if (graft) graftCount++
        if (fungus) fungusCount++
      }
    } else dirty++
  }
  return {
    settings,
    terrain,
    tiles,
    trees,
    dirty,
    removed: previous.size,
    bakedTrees,
    graftCount,
    fungusCount,
  }
}

// One byte for the rotated fan bearing, three for the slope-limited lengths.
// Derive positions from these and the validated terrain when showing the overlay.
export function rootAngle(fan, arm) {
  return Math.PI * 2 * ((fan & 255) / 256 + arm / 3)
}

function fanShape(tree, terrain, reach) {
  let seed = tree.seed
  for (let i = 0; i < tree.id.length; i++) seed = Math.imul(seed ^ tree.id.charCodeAt(i), 16777619)
  const random = randomStream(seed)
  let fan = Math.round((random() - tree.yaw / (2 * Math.PI)) * 256) & 255
  for (let i = 0; i < 3; i++) {
    const angle = rootAngle(fan, i)
    const length = reach * (0.65 + random() * 0.35)
    const y = terrainSample(
      terrain,
      tree.x + length * Math.cos(angle),
      tree.z + length * Math.sin(angle),
    )
    const slope = (y - tree.y) / length
    const ratio = clamp(length / Math.hypot(1, slope) / reach, 0.25, 1)
    fan |= Math.round((ratio - 0.25) * 340) << (8 * (i + 1))
  }
  return fan >>> 0
}

// IDs order each bucket and assign each undirected edge to exactly one tree.
// Even a mass of coincident instances gets a bounded candidate budget.
function firstAfter(bucket, id) {
  let low = 0,
    high = bucket.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (bucket[middle].id <= id) low = middle + 1
    else high = middle
  }
  return low
}

function bakeTile(tile, state, grid, stats) {
  const { settings, terrain } = state
  const rows = tile.trees.map((tree) => {
    const fan = fanShape(tree, terrain, settings.reach)
    const cx = Math.floor(tree.x / cellWidth),
      cz = Math.floor(tree.z / cellWidth)
    const target = { graft: null, fungus: null },
      best = { graft: Infinity, fungus: Infinity }
    for (let z = cz - 1; z <= cz + 1; z++)
      for (let x = cx - 1; x <= cx + 1; x++) {
        const bucket = grid.get(x + ':' + z)
        if (!bucket) continue
        const start = firstAfter(bucket, tree.id)
        for (let i = start; i < Math.min(start + 24, bucket.length); i++) {
          const other = bucket[i]
          stats.checks++
          const distance = distanceSquared(tree, other)
          const kind = linkKind(tree, other, distance, settings)
          if (kind && distance < best[kind]) {
            best[kind] = distance
            target[kind] = other.id
          }
        }
      }
    return [tree.id, fan, target.graft, target.fungus]
  })
  return { x: tile.x, z: tile.z, signature: tile.signature, rows }
}

export function bakeRootNetwork(state) {
  const { settings, tiles, dirty, removed } = state
  const stats = { updated: dirty, reused: tiles.size - dirty, removed, checks: 0 }
  if (settings.bake && !dirty && !removed) return { network: settings, stats }
  const grid = new Map()
  // Search cells subdivide tiles exactly, so each bucket inherits sorted IDs.
  if (dirty && (settings.grafts || settings.mycorrhiza)) {
    const sources = new Set()
    for (const tile of tiles.values())
      if (!tile.cached) for (const source of neighborhood(tiles, tile)) if (source) sources.add(source)
    for (const tile of sources)
      for (const tree of tile.trees) {
        const key = Math.floor(tree.x / cellWidth) + ':' + Math.floor(tree.z / cellWidth)
        if (!grid.has(key)) grid.set(key, [])
        grid.get(key).push(tree)
      }
  }
  const baked = Array.from(tiles.values(), (tile) => tile.cached ?? bakeTile(tile, state, grid, stats))
  baked.sort((a, b) => a.z - b.z || a.x - b.x)
  return { network: { ...settings, bake: { version: 1, tiles: baked } }, stats }
}
