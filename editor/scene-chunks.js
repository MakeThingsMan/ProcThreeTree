// The origin chunk never moves. A centred lattice keeps the existing world-space
// samplers, lightmap and root caches on the same coordinates, including at seams.
export const origin = [[0, 0]]
export const chunks = (terrain) => terrain.chunks ?? origin
export const span = (cells) => 1 + 2 * Math.max(...cells.flat().map(Math.abs))

export function chunkDimensions(t) {
  const width = span(chunks(t))
  return { size: t.size / width, resolution: (t.resolution - 1) / width + 1 }
}

export function containsGround(t, x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false
  if (!t.chunks) return Math.max(Math.abs(x), Math.abs(z)) <= t.size / 2
  const width = t.chunkSize
  return t.chunks.some(
    ([a, b]) => Math.abs(x - a * width) <= width / 2 && Math.abs(z - b * width) <= width / 2,
  )
}

export function layout(size, resolution, cells) {
  if (!Array.isArray(cells) || !cells.length || cells.length > 64)
    throw Error('Use 1 to 64 joined terrain chunks.')
  const remaining = new Set()
  for (const cell of cells) {
    if (
      !Array.isArray(cell) ||
      cell.length !== 2 ||
      !Number.isInteger(cell[0]) ||
      !Number.isInteger(cell[1]) ||
      cell.some((v) => Math.abs(v) > 63) ||
      remaining.has(cell.join())
    )
      throw Error('Invalid terrain chunk coordinates.')
    remaining.add(cell.join())
  }
  const queue = [[0, 0]]
  if (!remaining.delete('0,0')) throw Error('Missing origin chunk.')
  for (const [x, z] of queue)
    for (const next of [
      [x + 1, z],
      [x - 1, z],
      [x, z + 1],
      [x, z - 1],
    ])
      if (remaining.delete(next.join())) queue.push(next)
  if (remaining.size) throw Error('Chunks must share an edge with the joined terrain.')
  const width = span(cells)
  const chunkSize = size / width,
    steps = (resolution - 1) / width
  if (!Number.isFinite(size) || chunkSize < 16 || chunkSize > 8192 || size > 32768)
    throw Error('Reduce chunk width to keep the terrain within the scene.')
  if (!Number.isInteger(steps) || steps < 16 || steps % 16 || steps > 512 || resolution > 1537)
    throw Error('Choose 65, 129, 257 or 513 samples per chunk. Reduce samples for a larger layout.')
  if (cells.length === 1) return {}
  const mask = new Uint8Array(resolution ** 2)
  const radius = (width - 1) / 2
  for (const [x, z] of cells)
    for (let j = 0; j <= steps; j++) {
      const start = ((z + radius) * steps + j) * resolution + (x + radius) * steps
      mask.fill(1, start, start + steps + 1)
    }
  return { chunks: cells.map((c) => [...c]), chunkSize, mask }
}

export function joinTerrain(t, cells) {
  const chunk = chunkDimensions(t),
    width = span(cells)
  const size = chunk.size * width,
    resolution = (chunk.resolution - 1) * width + 1
  const grid = layout(size, resolution, cells)
  const count = resolution ** 2
  const heights = new Float32Array(count),
    weights = new Uint8Array(5 * count)
  const offset = (t.resolution - resolution) / 2
  for (let i = 0; i < count; i++) {
    const x = (i % resolution) + offset,
      z = Math.floor(i / resolution) + offset
    const old = z * t.resolution + x
    if (
      grid.mask?.[i] === 0 ||
      x < 0 ||
      z < 0 ||
      x >= t.resolution ||
      z >= t.resolution ||
      t.mask?.[old] === 0
    ) {
      weights[5 * i] = 255
      continue
    }
    heights[i] = t.heights[old]
    for (let k = 0; k < 5; k++) weights[i * 5 + k] = t.weights[old * 5 + k]
  }
  return { size, resolution, heights, weights, ...grid }
}
