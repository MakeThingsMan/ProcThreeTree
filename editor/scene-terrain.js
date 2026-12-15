import { deflateSync, inflateSync } from 'fflate'
import { Box3, BoxGeometry, Color, Euler, Matrix4, Vector3 } from 'three'
import { rootMesh, siteLimits } from '../src/root-site.js'
import { containsGround, layout, span } from './scene-chunks.js'

export const tileSize = 16
export const layers = ['Grass', 'Dirt', 'Rock', 'Sand', 'Leaf litter']
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const randomStream = (seed) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

export function readTerrain(data) {
  const { size, resolution, chunks } = data ?? {}
  const grid = chunks === undefined ? {} : layout(size, resolution, chunks)
  if (
    !Number.isFinite(size) ||
    size < 16 ||
    size > (grid.chunks ? 32768 : 8192) ||
    !Number.isInteger(resolution) ||
    resolution < 2 ||
    resolution > (grid.chunks ? 1537 : 513)
  )
    throw Error('Invalid scene terrain dimensions.')
  const count = resolution ** 2
  const heights = new Float32Array(count),
    weights = new Uint8Array(count * layers.length)
  if (data.encoding === 'deflate-v1') {
    const length = count * (4 + layers.length)
    if (
      typeof data.data !== 'string' ||
      data.data.length > 2 * length ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(data.data)
    )
      throw Error('Invalid compressed terrain.')
    const bytes = inflateSync(
      Uint8Array.from(atob(data.data), (c) => c.charCodeAt(0)),
      { out: new Uint8Array(length + 1) },
    )
    if (bytes.length !== length) throw Error('Invalid compressed terrain length.')
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    for (let i = 0; i < count; i++) heights[i] = view.getFloat32(i * 4, true)
    weights.set(bytes.subarray(count * 4))
  } else {
    if (
      data.encoding ||
      !(Array.isArray(data.heights) || data.heights instanceof Float32Array) ||
      data.heights.length !== count ||
      !data.heights.every((h) => Number.isFinite(h) && Math.abs(h) <= 4096)
    )
      throw Error('Invalid scene terrain heights.')
    heights.set(data.heights)
    if (data.weights != null) {
      if (
        !(Array.isArray(data.weights) || data.weights instanceof Uint8Array) ||
        data.weights.length !== weights.length ||
        !data.weights.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
      )
        throw Error('Invalid terrain weights.')
      weights.set(data.weights)
    } else for (let i = 0; i < weights.length; i += layers.length) weights[i] = 255
  }
  for (let i = 0; i < count; i++) {
    let total = 0
    for (let k = 0; k < layers.length; k++) total += weights[i * layers.length + k]
    if (!Number.isFinite(heights[i]) || Math.abs(heights[i]) > 4096 || total !== 255)
      throw Error('Invalid terrain sample.')
  }
  if (grid.chunks) return { size, resolution, heights, weights, ...grid }
  return { size, resolution, heights: Array.from(heights), weights: Array.from(weights) }
}

export function packTerrain({ size, resolution, heights, weights, chunks }) {
  const bytes = new Uint8Array(heights.length * 4 + weights.length)
  const view = new DataView(bytes.buffer)
  heights.forEach((h, i) => view.setFloat32(i * 4, h, true))
  bytes.set(weights, heights.length * 4)
  const packed = deflateSync(bytes)
  let binary = ''
  for (let i = 0; i < packed.length; i += 8192)
    binary += String.fromCharCode(...packed.subarray(i, i + 8192))
  return { size, resolution, ...(chunks && {chunks}), encoding: 'deflate-v1', data: btoa(binary) }
}

export const sampleStep = (t) => t.size / (t.resolution - 1)
export const sampleIndex = (t, v) => clamp((v + t.size / 2) / sampleStep(t), 0, t.resolution - 1)

// Footprint and slope probes can fall beyond an exposed chunk edge. Extend
// that edge as on a single terrain, without making the padding plantable.
function closestSample(t, x, z) {
  const center = (t.resolution - 1) / 2
  const steps = Math.round(t.chunkSize / sampleStep(t))
  let distance = Infinity, closest
  for (const [a, b] of t.chunks) {
    const left = center + (a - 0.5) * steps
    const top = center + (b - 0.5) * steps
    const u = clamp(x, left, left + steps)
    const v = clamp(z, top, top + steps)
    const d = (u - x) ** 2 + (v - z) ** 2
    if (d < distance) {
      distance = d
      closest = [u, v]
    }
  }
  return closest
}

export function terrainSample(t, x, z, layer = -1) {
  x = sampleIndex(t, x)
  z = sampleIndex(t, z)
  const n = t.resolution
  if (t.mask) {
    const left = Math.floor(x), right = Math.ceil(x)
    const top = Math.floor(z) * n, bottom = Math.ceil(z) * n
    if (!t.mask[top + left] || !t.mask[top + right] ||
        !t.mask[bottom + left] || !t.mask[bottom + right]) {
      [x, z] = closestSample(t, x, z)
    }
  }
  const a = Math.floor(x),
    b = Math.floor(z)
  const u = x - a,
    v = z - b
  const value = (i, j) =>
    layer < 0 ? t.heights[j * n + i] : t.weights[(j * n + i) * layers.length + layer] / 255
  const h = value(a, b),
    right = value(Math.min(a + 1, n - 1), b)
  const down = value(a, Math.min(b + 1, n - 1)),
    far = value(Math.min(a + 1, n - 1), Math.min(b + 1, n - 1))
  return u + v <= 1
    ? h + (right - h) * u + (down - h) * v
    : far + (down - far) * (1 - u) + (right - far) * (1 - v)
}

export function sampleTiles(t, indices, border = 0) {
  const result = new Set(),
    n = t.resolution,
    last = Math.ceil((n - 1) / tileSize) - 1
  for (const i of indices) {
    const x = i % n,
      z = Math.floor(i / n)
    for (
      let b = Math.max(0, Math.floor((z - 1 - border) / tileSize));
      b <= Math.min(last, Math.floor((z + border) / tileSize));
      b++
    )
      for (
        let a = Math.max(0, Math.floor((x - 1 - border) / tileSize));
        a <= Math.min(last, Math.floor((x + border) / tileSize));
        a++
      )
        result.add(a + ':' + b)
  }
  return result
}

export function brushSamples(t, x, z, radius, falloff) {
  const step = sampleStep(t),
    cx = (x + t.size / 2) / step,
    cz = (z + t.size / 2) / step
  const r = radius / step,
    n = t.resolution,
    result = []
  for (let j = Math.max(0, Math.ceil(cz - r)); j <= Math.min(n - 1, Math.floor(cz + r)); j++)
    for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(n - 1, Math.floor(cx + r)); i++) {
      const u = (i - cx) / r,
        v = (j - cz) / r,
        d = Math.hypot(u, v)
      if (d < 1 && t.mask?.[j*n+i] !== 0)
        result.push([j * n + i, 1 - (d * d * (3 - 2 * d)) ** (1 / Math.max(0.05, falloff)), u, v])
    }
  return result
}

const mix = (a, b, w) => a + (b - a) * w
export function sculpt(t, samples, brush, rng) {
  const n = t.resolution,
    count = layers.length,
    { tool, strength, height, layer, stamp } = brush
  const result = new Map()
  for (const [i, w, u, v] of samples) {
    const h = t.heights[i],
      amount = strength * w
    let next = h
    if (tool === 'raise' || tool === 'lower') next += amount * (tool === 'raise' ? 1 : -1)
    else if (tool === 'flatten' || tool === 'set') next = mix(h, height, amount)
    else if (tool === 'noise') next += (rng() * 2 - 1) * amount
    else if (tool === 'stamp') next += amount * stamp(u, v)
    else if (tool === 'smooth') {
      const x = i % n,
        z = Math.floor(i / n)
      const at = j => t.mask?.[j] === 0 ? h : t.heights[j]
      const average =
        (at(z * n + Math.max(0, x - 1)) +
          at(z * n + Math.min(n - 1, x + 1)) +
          at(Math.max(0, z - 1) * n + x) +
          at(Math.min(n - 1, z + 1) * n + x)) /
        4
      next = mix(h, average, amount)
    } else if (tool === 'paint') {
      const weights = t.weights.slice(i * count, (i + 1) * count)
      let remaining = 255
      for (let k = 0; k < count; k++)
        if (k !== layer) {
          weights[k] = Math.floor(weights[k] * (1 - amount))
          remaining -= weights[k]
        }
      weights[layer] = remaining
      result.set(i, weights)
    }
    if (tool !== 'paint' && next !== h) result.set(i, clamp(next, -4096, 4096))
  }
  return result
}

export function erode(t, samples, { tool, strength }, iterations = 16) {
  const n = t.resolution,
    step = sampleStep(t)
  const h = Float32Array.from(t.heights),
    wet = new Float32Array(h.length),
    sediment = new Float32Array(h.length)
  const mask = new Float32Array(h.length)
  const indices = new Uint32Array(samples.length)
  for (let k = 0; k < samples.length; k++) {
    indices[k] = samples[k][0]
    mask[indices[k]] = samples[k][1]
  }
  const hydraulic = tool === 'hydraulic'
  const dh = new Float32Array(h.length),
    dw = new Float32Array(h.length),
    ds = new Float32Array(h.length)
  for (let turn = 0; turn < iterations; turn++) {
    for (let k = 0; k < indices.length; k++) {
      const i = indices[k],
        w = mask[i],
        x = i % n
      if (hydraulic) wet[i] += w * strength * 0.075
      let dest = i,
        drop = 0
      for (let dir = 0; dir < 4; dir++) {
        if ((dir === 0 && !x) || (dir === 1 && x === n - 1)) continue
        const j = i + (dir === 0 ? -1 : dir === 1 ? 1 : dir === 2 ? -n : n)
        if (!mask[j]) continue
        const d = h[i] - h[j] + (hydraulic ? wet[i] - wet[j] : 0)
        if (d > drop) {
          drop = d
          dest = j
        }
      }
      if (dest === i) continue
      if (!hydraulic) {
        const move = Math.max(0, drop - step * 0.45) * strength * w * 0.14
        dh[i] -= move
        dh[dest] += move
      } else {
        const flow = Math.min(wet[i] * 0.5, drop * 0.25)
        const capacity = flow * drop * 0.35
        const exchange = clamp(capacity - sediment[i], -sediment[i], 0.12) * 0.35
        const move = ((sediment[i] + exchange) * flow) / Math.max(wet[i], 1e-6)
        dh[i] -= exchange
        dw[i] -= flow
        dw[dest] += flow
        ds[i] += exchange - move
        ds[dest] += move
      }
    }
    for (let k = 0; k < indices.length; k++) {
      const i = indices[k]
      h[i] += dh[i]
      dh[i] = 0
      if (!hydraulic) continue
      wet[i] = Math.max(0, (wet[i] + dw[i]) * 0.78)
      sediment[i] = Math.max(0, sediment[i] + ds[i])
      dw[i] = ds[i] = 0
    }
  }
  const changed = new Map()
  for (const i of indices) {
    const value = Math.fround(clamp(h[i] + sediment[i], -4096, 4096))
    if (value !== t.heights[i]) changed.set(i, value)
  }
  return changed
}

export function applySamples(t, values) {
  for (const [i, value] of values) {
    if (typeof value === 'number') t.heights[i] = Math.fround(value)
    else for (let k = 0; k < layers.length; k++) t.weights[i * layers.length + k] = value[k]
  }
}

export function plantedRecipe(entity, prefab) {
  return entity.override ?? (entity.treeSeed == null ? prefab : { ...prefab, seed: entity.treeSeed })
}

export function plantStroke(t, existing, brush, points, seed, id, prefabs = []) {
  // Keep appearance independent of the placement stream and reuse a bounded
  // seed pool across strokes, even when the stroke pattern is random.
  const variants = randomStream(seed ^ 0x723a45),
    colours = randomStream(seed ^ 0xde9bf1),
    recipes = new Map(prefabs.map((p) => [p.id, p.recipe])),
    snapshots = new Map()
  const from = new Color(brush.from),
    to = new Color(brush.to)
  const rng = randomStream(seed),
    cells = new Map(),
    added = []
  const spacing = brush.spacing
  function reserve([x, , z]) {
    const a = Math.floor(x / spacing),
      b = Math.floor(z / spacing)
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++)
        if (cells.get(i + ':' + j)?.some(([u, v]) => Math.hypot(u - x, v - z) < spacing)) return false
    const key = a + ':' + b
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push([x, z])
    return true
  }
  const total = brush.palette.reduce((sum, item) => sum + item.weight, 0)
  if (!total) return []
  for (const e of existing) {
    const [x, , z] = e.position
    const key = Math.floor(x / spacing) + ':' + Math.floor(z / spacing)
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push([x, z])
  }
  const d = sampleStep(t) * 0.5
  for (const point of points) {
    for (let i = 0; i < brush.density; i++) {
      if (existing.length + added.length >= 20000) return added
      const r = Math.sqrt(rng()) * brush.radius,
        theta = rng() * 2 * Math.PI
      const x = point.x + r * Math.cos(theta),
        z = point.z + r * Math.sin(theta)
      if (!containsGround(t,x,z)) continue
      const h = terrainSample(t, x, z)
      if (
        h < brush.minHeight ||
        h > brush.maxHeight ||
        (brush.layer >= 0 && terrainSample(t, x, z, brush.layer) < 0.5)
      )
        continue
      const slope =
        (Math.atan(
          Math.hypot(
            terrainSample(t, x + d, z) - terrainSample(t, x - d, z),
            terrainSample(t, x, z + d) - terrainSample(t, x, z - d),
          ) /
            (2 * d),
        ) *
          180) /
        Math.PI
      if (slope > brush.maxSlope || slope < brush.minSlope || !reserve([x, h, z])) continue
      let pick = rng() * total
      const choice = brush.palette.find((item) => (pick -= item.weight) < 0)
      const scale = mix(brush.minScale, brush.maxScale, rng())
      const tree = {
        id: id(),
        prefab: choice.prefab,
        position: [x, h, z],
        scale: [scale, scale, scale],
        rotation: [0, ((rng() * 2 - 1) * brush.yaw * Math.PI) / 180, 0],
      }
      const source = recipes.get(tree.prefab)
      if (!source && (brush.variants || brush.mode === 'normal')) throw Error('Missing planting recipe.')
      if (brush.variants) {
        const variant = Math.floor(variants() * brush.variants)
        tree.treeSeed = ((brush.seed ?? source.seed ?? 0) + 104729 * (variant + 1)) % 1000000
      }
      if (brush.mode === 'normal') {
        const key = tree.prefab + '/' + tree.treeSeed
        if (!snapshots.has(key)) snapshots.set(key, structuredClone(plantedRecipe(tree, source)))
        tree.override = snapshots.get(key)
        delete tree.treeSeed
        tree.independent = true
      }
      if (brush.mix)
        tree.tint = new Color().lerp(from.clone().lerp(to, colours()), brush.mix / 100).toArray()
      added.push(tree)
    }
  }
  return added
}

export function resizeTerrain(t, size, resolution) {
  let grid = {}
  if (t.chunks) {
    const width = span(t.chunks)
    size *= width
    resolution = (resolution - 1) * width + 1
    grid = layout(size, resolution, t.chunks)
  }
  const heights = [],
    weights = []
  for (let j = 0; j < resolution; j++)
    for (let i = 0; i < resolution; i++) {
      if(grid.mask?.[j*resolution+i]===0){
        heights.push(0)
        weights.push(255,0,0,0,0)
        continue
      }
      const x = t.size * (i / (resolution - 1) - 0.5),
        z = t.size * (j / (resolution - 1) - 0.5)
      heights.push(Math.fround(terrainSample(t, x, z)))
      let sum = 0,
        biggest = weights.length
      for (let k = 0; k < layers.length; k++) {
        const w = Math.floor(255 * clamp(terrainSample(t, x, z, k), 0, 1))
        if (w > weights[biggest]) biggest = weights.length
        weights.push(w)
        sum += w
      }
      weights[biggest] += 255 - sum
    }
  if (t.chunks) return { size, resolution, heights: Float32Array.from(heights), weights: Uint8Array.from(weights), ...grid }
  return { size, resolution, heights, weights }
}

export function followTerrain(scene, next) {
  const changes = []
  for (const e of scene.entities) {
    const [x, y, z] = e.position
    if (!containsGround(scene.terrain,x,z) || !containsGround(next,x,z)) continue
    const dy = terrainSample(next, x, z) - terrainSample(scene.terrain, x, z)
    if (dy) changes.push([e, { ...e, position: [x, clamp(y + dy, -16384, 16384), z] }])
  }
  return changes
}

export function treeSite(t, e, recipe, boxes = [], bake = false) {
  const world = new Matrix4()
    .makeRotationFromEuler(new Euler(...e.rotation))
    .scale(new Vector3(...e.scale))
    .setPosition(...e.position)
  const inverse = world.clone().invert()
  const up = new Vector3().setFromMatrixColumn(world, 1)
  const p = new Vector3()
  const reach = clamp(recipe.radius * 12 * (recipe.rootSite?.reach ?? 1), 0.5, 8192)
  // Intersect a local Y column with the world height field, including tree tilt.
  function sample(u, v) {
    p.set(u, 0, v).applyMatrix4(world)
    const gap = (y) => terrainSample(t, p.x + up.x * y, p.z + up.z * y) - p.y - up.y * y
    const half = t.size / 2
    if (!up.x && !up.z) return containsGround(t,p.x,p.z) ? gap(0) / up.y : 0
    let lo = -819200,
      hi = 819200
    for (const axis of ['x', 'z']) {
      if (Math.abs(up[axis]) < 1e-12) {
        if (Math.abs(p[axis]) > half) return 0
        continue
      }
      const a = (-half - p[axis]) / up[axis],
        b = (half - p[axis]) / up[axis]
      lo = Math.max(lo, Math.min(a, b))
      hi = Math.min(hi, Math.max(a, b))
    }
    if (lo > hi) return 0
    const start = clamp(0, lo, hi),
      error = gap(start)
    if (Math.abs(error) < 1e-6) return start
    const step = sampleStep(t)
    // The surface is linear between crossings of the X, Z and X+Z grid
    // lines. Walk from the planting plane to find the nearest real triangle.
    function walk(sign, limit) {
      let a = start,
        fa = error
      const crossing = (x, dx) => {
        if (Math.abs(dx) < 1e-12) return Infinity
        const cell = (x + dx * a) / step
        const next = dx * sign > 0 ? Math.floor(cell + 1e-9) + 1 : Math.ceil(cell - 1e-9) - 1
        return ((next - cell) * step) / (dx * sign)
      }
      for (let i = 0; i < 4 * t.resolution && (limit - a) * sign > 1e-9; i++) {
        const distance = Math.min(
          (limit - a) * sign,
          crossing(p.x + half, up.x),
          crossing(p.z + half, up.z),
          crossing(p.x + p.z + t.size, up.x + up.z),
        )
        const b = a + sign * distance,
          fb = gap(b)
        if (Math.abs(fb) < 1e-6) return b
        if (fa * fb < 0) return a - (fa * (b - a)) / (fb - fa)
        a = b
        fa = fb
      }
      return Infinity
    }
    const first = error * up.y >= 0 ? walk(1, hi) : walk(-1, lo)
    const other =
      error * up.y >= 0
        ? walk(-1, Math.max(lo, -Math.abs(first)))
        : walk(1, Math.min(hi, Math.abs(first)))
    return Number.isFinite(other) ? other : Number.isFinite(first) ? first : 0
  }
  const heights = []
  for (let j = -5; j <= 5; j++)
    for (let i = -5; i <= 5; i++) {
      const h = sample((i * reach) / 5, (j * reach) / 5)
      heights.push(clamp(Math.round(h * 100) / 100, -819200, 819200))
    }
  const props = []
  const local = new Box3()
  let vertices = 0,
    triangles = 0
  for (const prop of recipe.rootSite?.props ?? []) {
    if (!prop.source) continue
    vertices += prop.source.xyz.length / 16
    triangles += prop.source.tri.length / 8
  }
  for (const box of boxes) {
    const { min, max } = local.copy(box).applyMatrix4(inverse)
    if (min.x > reach || min.z > reach || max.x < -reach || max.z < -reach) continue
    const px = (min.x + max.x) / 2,
      pz = (min.z + max.z) / 2
    if (Math.max(Math.abs(px), Math.abs(pz)) > 200) continue
    const size = new Box3().copy(box).getSize(new Vector3())
    if (size.lengthSq() < 1e-12) continue
    const dimensions = local.getSize(new Vector3())
    const [pitch, yaw, roll] = e.rotation
    let shape = { kind: 'box' }
    if (!pitch && !roll && e.scale[0] === e.scale[2]) {
      shape.yaw = (-yaw * 180) / Math.PI
      dimensions.copy(size).divide(new Vector3(...e.scale))
    } else if (
      e.rotation.some(Boolean) &&
      vertices + 24 <= siteLimits.vertices &&
      triangles + 12 <= siteLimits.triangles
    ) {
      // Inverse scale can shear the proxy. Store unit-size faces, since the
      // site applies dimensions separately. At the mesh cap retain the AABB.
      const geometry = new BoxGeometry(...size.toArray().map((v) => Math.max(v, 0.001)))
      geometry.applyMatrix4(inverse.clone().setPosition(0, 0, 0))
      geometry.computeBoundingBox()
      const span = geometry.boundingBox.getSize(new Vector3())
      geometry.scale(1 / span.x, 1 / span.y, 1 / span.z)
      shape = rootMesh(geometry.attributes.position.array, geometry.index.array, 'Prop bounds')
      geometry.dispose()
      vertices += 24
      triangles += 12
    }
    props.push({
      ...shape,
      x: px,
      z: pz,
      width: clamp(dimensions.x, 0.001, 200),
      depth: clamp(dimensions.z, 0.001, 200),
      height: clamp(dimensions.y, 0.001, 200),
      lift: clamp(min.y - sample(px, pz), -200, 200),
    })
    if (props.length === 12) break
  }
  if (!bake && !props.length && !heights.some(Boolean)) return recipe
  return {
    ...recipe,
    rootSite: {
      ...recipe.rootSite,
      ground: { reach, heights },
      props: [...(recipe.rootSite?.props ?? []), ...props].slice(0, 12),
    },
  }
}
