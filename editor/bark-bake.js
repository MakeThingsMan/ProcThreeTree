import { BufferAttribute, MathUtils, Triangle, Vector3 } from 'three'
import { linear, srgb } from '../src/foliage-mips.js'

// Each branch and root already has a continuous strip with a duplicated UV seam.
// Only the triangles touching a blend need unique texels. Keep their original
// UVs and the parent projection available to custom shaders as well.
function charts(geometry, atlas, stem) {
  const { joint, position } = geometry.attributes
  const indices = geometry.index.array
  const parents = new Map(),
    faces = []
  function root(id) {
    while (parents.has(id)) {
      const next = parents.get(id)
      if (parents.has(next)) parents.set(id, parents.get(next))
      id = next
    }
    return id
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    if (!joint.getZ(a) && !joint.getZ(b) && !joint.getZ(c)) continue
    const r = root(a)
    for (const id of [root(b), root(c)]) if (id !== r) parents.set(id, r)
    faces.push(i)
  }
  const parts = new Map()
  const tri = new Triangle()
  for (const i of faces) {
    const id = root(indices[i])
    // The trunk drifts across its own chart. Its second chart has straight columns.
    const uv = indices[i] < stem ? joint : geometry.attributes.uv
    if (!parts.has(id)) parts.set(id, { uv, columns: new Map(), area: 0, faces: [] })
    const part = parts.get(id)
    part.faces.push(i)
    part.area += tri
      .setFromAttributeAndIndices(position, indices[i], indices[i + 1], indices[i + 2])
      .getArea()
    for (let j = i; j < i + 3; j++) {
      const u = uv.getX(indices[j])
      if (!part.columns.has(u)) part.columns.set(u, new Set())
      part.columns.get(u).add(indices[j])
    }
  }
  // Straighten the sloping base of each strip. A partial root ring can
  // end in a single vertex; keep that column centred on its neighbours.
  let largest = 0
  for (const p of parts.values()) if (p.uv !== joint) largest = Math.max(largest, p.area)
  for (const p of parts.values()) {
    const { uv } = p
    // Do not let the broad foot of a buttress crowd out the branch collars.
    if (uv === joint) p.area = Math.min(p.area, 6 * (largest || p.area))
    const left = Math.min(...p.columns.keys()),
      right = Math.max(...p.columns.keys())
    const span = Math.max(1e-6, right - left)
    let height = 0
    for (const [u, ids] of p.columns) {
      const values = [...ids].map((id) => uv.getY(id))
      const bottom = Math.min(...values),
        length = Math.max(...values) - bottom
      height += length
      for (const id of ids) {
        const v = length ? (uv.getY(id) - bottom) / length : 0.5
        atlas.setXY(id, (u - left) / span, v)
      }
    }
    // Allocate texels by surface area, not width: wide, shallow branch
    // strips would otherwise lose detail to the taller root charts.
    const aspect = MathUtils.clamp(height / (p.columns.size * span), 0.25, 1)
    p.width = Math.sqrt(Math.max(0.015, p.area / (largest || 1)) / aspect)
    p.height = p.width * aspect
  }
  return [...parts.values()].sort((a, b) => b.height - a.height)
}

const pad = 5
function pack(parts, size) {
  const limit = MathUtils.clamp(size * 2.5, 384, 1536)
  for (let scale = size * 2; scale >= 1; scale *= 0.9) {
    let x = 0,
      y = 0,
      width = 0,
      height = 0
    for (const p of parts) {
      const w = Math.ceil(p.width * scale) + 2 * pad
      const h = Math.ceil(p.height * scale) + 2 * pad
      if (x + w > limit) {
        x = 0
        y = height
      }
      p.x = x + pad
      p.y = y + pad
      x += w
      width = Math.max(width, x)
      height = Math.max(height, y + h)
    }
    // Square maps preserve the two tangent axes for derivative-based viewers.
    const side = Math.max(width, height)
    if (side <= limit) return { width: side, height: side, scale }
  }
}

// Bilinear repeat, including negative coordinates and the wrap between tiles.
function sample(images, out, u, v) {
  const n = images[0].width
  const x = (u - Math.floor(u)) * n - 0.5,
    y = (v - Math.floor(v)) * n - 0.5
  const fx = x - Math.floor(x),
    fy = y - Math.floor(y)
  const left = (Math.floor(x) + n) % n,
    bottom = (Math.floor(y) + n) % n
  const right = (left + 1) % n,
    top = (bottom + 1) % n
  const a = 4 * (bottom * n + left),
    b = 4 * (bottom * n + right)
  const c = 4 * (top * n + left),
    d = 4 * (top * n + right)
  for (let m = 0; m < 3; m++) {
    const { data } = images[m]
    for (let k = 0; k < 4; k++) {
      const i = data[a + k],
        j = data[b + k],
        l = data[c + k],
        r = data[d + k]
      out[4 * m + k] =
        m === 0
          ? (linear[i] * (1 - fx) + linear[j] * fx) * (1 - fy) +
            (linear[l] * (1 - fx) + linear[r] * fx) * fy
          : (i * (1 - fx) + j * fx) * (1 - fy) + (l * (1 - fx) + r * fx) * fy
    }
  }
}

// Project both normal maps into the new chart's tangent frame.
function frame({ position, uv, joint }, atlas, a, b, c) {
  const p = new Vector3().fromBufferAttribute(position, a)
  const e = new Vector3().fromBufferAttribute(position, b).sub(p)
  const f = new Vector3().fromBufferAttribute(position, c).sub(p)
  const n = new Vector3().crossVectors(e, f).normalize()
  const s = new Vector3().crossVectors(f, n),
    t = new Vector3().crossVectors(n, e)
  function gradient(attr, k) {
    return s
      .clone()
      .multiplyScalar(attr.getComponent(b, k) - attr.getComponent(a, k))
      .addScaledVector(t, attr.getComponent(c, k) - attr.getComponent(a, k))
  }
  // Match Three's getTangentFrame: one scale for both gradients, which
  // need not be perpendicular or have equal length.
  function basis(attr) {
    const u = gradient(attr, 0),
      v = gradient(attr, 1)
    const scale = Math.max(u.length(), v.length()) || 1
    return [u.divideScalar(scale), v.divideScalar(scale)]
  }
  const [u, v] = basis(atlas)
  const [s0, t0] = basis(uv)
  // Invert the atlas basis so applying it on reload restores the original
  // perturbation. A transpose is only the inverse for orthonormal axes.
  const du = new Vector3().crossVectors(v, n),
    dv = new Vector3().crossVectors(n, u)
  const det = du.dot(u)
  if (Math.abs(det) < 1e-8) return [1, 0, 0, 1, 1, 0, 0, 1]
  du.divideScalar(det)
  dv.divideScalar(det)
  const child = [s0.dot(du), t0.dot(du), s0.dot(dv), t0.dot(dv)]
  // The live shader first projects the parent normal onto the child axes.
  const x = gradient(joint, 0).normalize()
  if (!x.lengthSq()) return [...child, ...child]
  const y = new Vector3().crossVectors(n, x)
  const project = (axis, i) => axis.dot(s0) * child[i] + axis.dot(t0) * child[i + 1]
  return [project(x, 0), project(y, 0), project(x, 2), project(y, 2), ...child]
}

function raster(geometry, faces, atlas, width, images, pixels) {
  const { uv, joint } = geometry.attributes
  const child = new Float64Array(12),
    parent = new Float64Array(12)
  const [colour, normal, orm] = pixels
  for (const i of faces) {
    const a = geometry.index.getX(i),
      b = geometry.index.getX(i + 1),
      c = geometry.index.getX(i + 2)
    const x0 = atlas.getX(a),
      y0 = atlas.getY(a)
    const x1 = atlas.getX(b),
      y1 = atlas.getY(b)
    const x2 = atlas.getX(c),
      y2 = atlas.getY(c)
    const det = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0)
    if (!det) continue
    const [xx, xy, yx, yy, sx, sy, tx, ty] = frame(geometry.attributes, atlas, a, b, c)
    const maxX = Math.max(x0, x1, x2),
      maxY = Math.max(y0, y1, y2)
    for (let y = Math.floor(Math.min(y0, y1, y2)); y < maxY; y++) {
      for (let x = Math.floor(Math.min(x0, x1, x2)); x < maxX; x++) {
        const dx = x + 0.5 - x0,
          dy = y + 0.5 - y0
        const s = (dx * (y2 - y0) - dy * (x2 - x0)) / det,
          t = (dy * (x1 - x0) - dx * (y1 - y0)) / det
        const r = 1 - s - t
        if (Math.min(r, s, t) < -1e-6) continue
        const read = (attr, k) =>
          r * attr.getComponent(a, k) + s * attr.getComponent(b, k) + t * attr.getComponent(c, k)
        sample(images, child, read(uv, 0), read(uv, 1))
        sample(images, parent, read(joint, 0), read(joint, 1))
        const weight = read(joint, 2)
        const blend = MathUtils.smoothstep(
          weight + (child[11] / 255 - 0.5) * weight * (1 - weight) * 2.5,
          0,
          1,
        )
        const nx = parent[4] - 127.5,
          ny = parent[5] - 127.5
        parent[4] = 127.5 + nx * xx + ny * xy
        parent[5] = 127.5 + nx * yx + ny * yy
        const cx = child[4] - 127.5,
          cy = child[5] - 127.5
        child[4] = 127.5 + cx * sx + cy * sy
        child[5] = 127.5 + cx * tx + cy * ty
        const mix = (k) => child[k] * (1 - blend) + parent[k] * blend
        const dst = 4 * (y * width + x)
        const length = Math.hypot(mix(4) - 127.5, mix(5) - 127.5, mix(6) - 127.5)
        for (let k = 0; k < 3; k++) {
          colour[dst + k] = srgb[Math.round(4096 * mix(k))]
          normal[dst + k] = 127.5 + (mix(k + 4) - 127.5) * (127.5 / (length || 1))
          orm[dst + k] = mix(k + 8)
        }
        colour[dst + 3] = normal[dst + 3] = orm[dst + 3] = 255
      }
    }
  }
}

// A viewer generates mips all the way to 1x1. Fill even the unused space
// between charts with the nearest texel (two-pass Manhattan distance).
function bleed(pixels, width, height) {
  const maps = pixels.map((bytes) => new Uint32Array(bytes.buffer))
  const distance = new Uint16Array(width * height)
  function extend(i, from) {
    if (distance[from] + 1 >= distance[i]) return
    for (const map of maps) map[i] = map[from]
    distance[i] = distance[from] + 1
  }
  for (let i = 0; i < distance.length; i++) {
    if (maps[0][i]) continue
    distance[i] = width + height
    if (i % width) extend(i, i - 1)
    if (i >= width) extend(i, i - width)
  }
  for (let i = distance.length - 1; i >= 0; i--) {
    if (!distance[i]) continue
    if ((i + 1) % width) extend(i, i + 1)
    if (i + width < distance.length) extend(i, i + width)
  }
}

// Below its blend a buttressed foot repeats the bark on a second chart alone.
// Move that chart into the base UVs instead of baking metres of trunk. Copy the
// ring where the blend starts, and leave the shared source attributes intact.
function settleFoot(geometry) {
  const { joint } = geometry.attributes
  const indices = geometry.index.array
  if (indices[0] !== 0 || joint.getZ(0) < 1) return 0
  const stride = indices[2] - 1
  if (stride < 4) return 0
  let rows = 0
  while ((rows + 1) * stride < joint.count && joint.getZ((rows + 1) * stride) === 1) rows++
  let stem = (rows + 1) * stride
  while (stem < joint.count && joint.getZ(stem) > 0) stem += stride
  if (!rows) return stem
  const first = rows * stride,
    count = joint.count
  for (const [key, a] of Object.entries(geometry.attributes)) {
    const n = a.itemSize
    const array = new a.array.constructor((count + stride) * n)
    array.set(a.array)
    array.set(a.array.subarray(first * n, (first + stride) * n), count * n)
    geometry.setAttribute(key, new BufferAttribute(array, n, a.normalized))
  }
  const { uv, joint: weight } = geometry.attributes
  // The original ring keeps the blend above it. Its copy closes the foot below.
  for (let i = 0; i < first + stride; i++) {
    const id = i < first ? i : count + i - first
    uv.setXY(id, weight.getX(i), weight.getY(i))
    weight.setZ(id, 0)
  }
  const Index = count + stride < 65535 ? Uint16Array : Uint32Array
  const index = Index.from(indices)
  for (let i = 0; i < rows * (stride - 1) * 6; i++)
    if (index[i] >= first) index[i] += count - first
  geometry.setIndex(new BufferAttribute(index, 1))
  return stem
}

export function bakeCollars(geometry, material) {
  if (!geometry.attributes.joint || !geometry.attributes.uv || geometry.attributes.uv1) return
  const stem = settleFoot(geometry)
  const { uv, joint } = geometry.attributes
  const atlas = new BufferAttribute(new Float32Array(uv.count * 2), 2)
  const parts = charts(geometry, atlas, stem)
  if (!parts.length) return
  const images = [material.map, material.normalMap, material.roughnessMap].map((m) => m?.image)
  if (
    !images.every(
      (image) => image?.data && image.width === images[0].width && image.height === image.width,
    )
  )
    return
  const layout = pack(parts, images[0].width)
  if (!layout) return
  const { width, height, scale } = layout
  const pixels = images.map(() => new Uint8ClampedArray(width * height * 4))
  const indices = geometry.index.array
  const sorted = new indices.constructor(indices.length)
  let base = 0,
    end = indices.length
  for (const p of parts) {
    for (const ids of p.columns.values())
      for (const id of ids)
        atlas.setXY(id, p.x + atlas.getX(id) * p.width * scale, p.y + atlas.getY(id) * p.height * scale)
    for (const i of p.faces) {
      end -= 3
      sorted.set(indices.subarray(i, i + 3), end)
    }
    raster(geometry, p.faces, atlas, width, images, pixels)
  }
  for (let i = 0; i < indices.length; i += 3) {
    if (joint.getZ(indices[i]) || joint.getZ(indices[i + 1]) || joint.getZ(indices[i + 2])) continue
    sorted[base++] = indices[i]
    sorted[base++] = indices[i + 1]
    sorted[base++] = indices[i + 2]
  }
  bleed(pixels, width, height)
  const packed = new BufferAttribute(new Uint16Array(uv.count * 2), 2, true)
  for (let i = 0; i < uv.count; i++) packed.setXY(i, atlas.getX(i) / width, atlas.getY(i) / height)
  geometry.setAttribute('uv1', packed)
  geometry.setIndex(new BufferAttribute(sorted, 1))
  if (base) geometry.addGroup(0, base, 0)
  geometry.addGroup(base, sorted.length - base, 1)
  return pixels.map((data) => ({ width, height, data }))
}
