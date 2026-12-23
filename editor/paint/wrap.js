import { BufferAttribute, BufferGeometry, Vector4 } from 'three'
import { linear, srgb } from '../../src/foliage-mips.js'
import { woodParts } from '../../src/wood-parts.js'
import { gltfGeometry } from '../model-export.js'
import { bakeCollars } from '../bark-bake.js'
import { loadPaint, size } from './sheets.js'

const clamp = (x) => Math.min(1, Math.max(0, x))
const encode = (x) => srgb[Math.round(4096 * clamp(x))]
const pad = 2
const cache = new WeakMap()

function project(p, x, y, z, m) {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15]
  return p.set(
    (0.5 + (0.5 * (m[0] * x + m[4] * y + m[8] * z + m[12])) / w) * size,
    (0.5 - (0.5 * (m[1] * x + m[5] * y + m[9] * z + m[13])) / w) * size,
    (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
    w,
  )
}
function visible(layer, i, w) {
  const d = layer.depth[i * 2] * 256 + layer.depth[i * 2 + 1]
  return d && Math.abs(d - (32768 + 2048 * Math.log2(w))) <= layer.bias
}

// Match the rest-space fragment shader, including linear-light blending.
const point = new Vector4()
export function composite(layers, x, y, z, colour, extend = false) {
  let alpha = 0
  for (const l of layers) {
    const p = project(point, x, y, z, l.matrix)
    if (p.w <= 0 || Math.abs(p.z) > 1 || p.x < 0 || p.y < 0 || p.x >= size || p.y >= size) continue
    let i = Math.floor(p.y) * size + Math.floor(p.x)
    if (!visible(l, i, p.w)) {
      if (!extend) continue
      // A texel on the edge of a masked blade filters with its neighbours
      // on reload. Extend pigment just outside the silhouette at the same
      // depth, never into a different part of the crown.
      let hit = -1
      for (let dy = -1; dy <= 1 && hit < 0; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (p.x + dx < 0 || p.x + dx >= size) continue
          const j = i + dy * size + dx
          if (l.ink[j * 4 + 3] && visible(l, j, p.w)) {
            hit = j
            break
          }
        }
      if (hit < 0) continue
      i = hit
    }
    const a = (l.ink[i * 4 + 3] / 255) * l.opacity
    if (!a) continue
    for (let k = 0; k < 3; k++) {
      const base = colour[k]
      let c = linear[l.ink[4 * i + k]]
      if (l.blend === 1) c *= base
      if (l.blend === 2) c = 1 - (1 - base) * (1 - c)
      if (l.blend === 3) c = base < 0.5 ? 2 * base * c : 1 - 2 * (1 - base) * (1 - c)
      colour[k] = base * (1 - a) + c * a
    }
    alpha += a * (1 - alpha)
  }
  return alpha
}

// Only allocate charts to faces touched by a visible painted pixel. Screen
// barycentrics interpolate reciprocal eye distance, not linear distance.
// A chart is a right triangle in the proportions of its face. Slivers in a
// square one, as around the centre of a sawn end, would blur in the distance.
function touched(g, layers) {
  const { position } = g.attributes,
    ids = g.index.array
  const a = new Vector4(),
    b = new Vector4(),
    c = new Vector4()
  const parts = new Map()
  for (const layer of layers) {
    const vertex = (v, i) =>
      project(v, position.getX(i), position.getY(i), position.getZ(i), layer.matrix)
    for (let f = 0; f < ids.length; f += 3) {
      vertex(a, ids[f])
      vertex(b, ids[f + 1])
      vertex(c, ids[f + 2])
      if (Math.max(a.w, b.w, c.w) <= 0) continue
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))),
        x1 = Math.min(size, Math.ceil(Math.max(a.x, b.x, c.x)))
      const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))),
        y1 = Math.min(size, Math.ceil(Math.max(a.y, b.y, c.y)))
      if (x0 >= x1 || y0 >= y1) continue
      const bx = b.x - a.x,
        by = b.y - a.y,
        cx = c.x - a.x,
        cy = c.y - a.y
      const det = bx * cy - by * cx
      if (!det) continue
      scan: for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const i = y * size + x
          if (!layer.ink[i * 4 + 3]) continue
          const dx = x + 0.5 - a.x,
            dy = y + 0.5 - a.y
          const s = (dx * cy - dy * cx) / det,
            t = (bx * dy - by * dx) / det,
            r = 1 - s - t
          if (Math.min(s, t, r) < -1e-5 || !visible(layer, i, 1 / (r / a.w + s / b.w + t / c.w)))
            continue
          const edges = parts.get(f) ?? [0, 0, 0]
          const opposite = [Math.hypot(cx - bx, cy - by), Math.hypot(cx, cy), Math.hypot(bx, by)]
          parts.set(f, edges.map((edge, k) => Math.max(edge, opposite[k])))
          break scan
        }
    }
  }
  const texels = (edge) => Math.max(8, Math.min(size, Math.ceil(edge * 1.5)))
  return Array.from(parts, ([face, edges]) => {
    const corner = edges.indexOf(Math.max(...edges))
    return {
      face,
      corner,
      width: texels(edges[(corner + 2) % 3]),
      height: texels(edges[(corner + 1) % 3]),
    }
  }).sort((a, b) => b.height - a.height)
}

function pack(parts) {
  for (let side = 128; side <= 4096; side *= 2) {
    for (let scale = 1; scale >= 1 / 1024; scale *= 0.85) {
      let x = 0,
        y = 0,
        end = 0
      for (const p of parts) {
        p.w = Math.max(3, Math.ceil(p.width * scale))
        p.h = Math.max(3, Math.ceil(p.height * scale))
        const w = p.w + 2 * pad
        if (x + w > side) {
          x = 0
          y = end
        }
        p.x = x + pad
        p.y = y + pad
        x += w
        end = Math.max(end, y + p.h + 2 * pad, x > side ? side + 1 : 0)
        if (end > side) break
      }
      if (end <= side) return side
      if (side < 4096) break
    }
  }
  throw Error('Paint covers too many triangles for a 4K map. Reduce model detail.')
}

function sample(image, u, v, repeat, colour) {
  const { width: n, data } = image
  const x = Math.floor((repeat ? u - Math.floor(u) : clamp(u)) * n)
  const y = Math.floor((repeat ? v - Math.floor(v) : clamp(v)) * n)
  const j = 4 * (Math.min(n - 1, y) * n + Math.min(n - 1, x))
  for (let k = 0; k < 3; k++) colour[k] = linear[data[j + k]]
  return data[j + 3]
}

function bake(mesh, layers) {
  const g = gltfGeometry(mesh.geometry)
  const wood = mesh.name !== 'leaf'
  const collars = mesh.name === 'bark' && bakeCollars(g, mesh.material)
  const parts = touched(g, layers)
  if (!parts.length) return
  const side = pack(parts)
  const bitmap = () => ({ width: side, height: side, data: new Uint8ClampedArray(side * side * 4) })
  const overlay = bitmap(),
    albedo = bitmap()
  const uv = new BufferAttribute(new Float32Array(parts.length * 6), 2)
  const selected = new Uint8Array(g.index.count / 3)
  const ids = g.index.array
  const { position, uv: original, uv1, color } = g.attributes
  const base = [0, 0, 0],
    colour = [0, 0, 0]
  const collarStart = collars ? g.groups.at(-1).start : Infinity
  const painted = new BufferGeometry()
  for (const [name, attr] of Object.entries(g.attributes)) {
    if (name === 'color') continue
    const count = attr.itemSize
    const data = new attr.array.constructor(parts.length * 3 * count)
    painted.setAttribute(name, new BufferAttribute(data, count, attr.normalized))
  }
  parts.sort((a, b) => a.face - b.face)
  let regular = 0
  for (const [j, p] of parts.entries()) {
    const f = p.face
    const [a, b, c] = [0, 1, 2].map((k) => ids[f + ((p.corner + k) % 3)])
    selected[f / 3] = 1
    const collar = f >= collarStart
    if (!collar) regular += 3
    for (let k = 0; k < 3; k++) {
      const id = ids[f + k]
      for (const [name, attr] of Object.entries(painted.attributes)) {
        const input = g.attributes[name],
          m = attr.itemSize
        attr.array.set(input.array.subarray(id * m, (id + 1) * m), (j * 3 + k) * m)
      }
      const turn = (k - p.corner + 3) % 3
      uv.setXY(
        j * 3 + k,
        (p.x + 0.5 + (turn === 1 ? p.w - 1 : 0)) / side,
        (p.y + 0.5 + (turn === 2 ? p.h - 1 : 0)) / side,
      )
    }
    const tex = collar ? collars[0] : mesh.material.map.image
    const coords = collar ? uv1 : original
    const slope = p.h ** 2 / (p.w ** 2 + p.h ** 2)
    for (let y = -pad; y < p.h + pad; y++)
      for (let x = -pad; x < p.w + pad; x++) {
        // Extend each triangle into its gutter to prevent bilinear edge seams.
        let s = clamp(x / (p.w - 1)),
          t = clamp(y / (p.h - 1))
        if (s + t > 1) {
          const over = s + t - 1
          s -= over * slope
          t -= over * (1 - slope)
        }
        const r = 1 - s - t
        const read = (attr, k) =>
          attr.getComponent(a, k) * r + attr.getComponent(b, k) * s + attr.getComponent(c, k) * t
        const dst = 4 * ((p.y + y) * side + p.x + x)
        const coverage = sample(tex, read(coords, 0), read(coords, 1), wood && !collar, base)
        for (let k = 0; k < 3; k++) {
          if (color) base[k] *= read(color, k)
          colour[k] = base[k]
        }
        const alpha = composite(
          layers,
          read(position, 0),
          read(position, 1),
          read(position, 2),
          colour,
          !wood,
        )
        for (let k = 0; k < 3; k++) {
          albedo.data[dst + k] = encode(colour[k])
          if (alpha) overlay.data[dst + k] = encode((colour[k] - base[k] * (1 - alpha)) / alpha)
        }
        // Zero alpha destroys edge RGB in canvas PNG encoders. Keep the colour
        // available to mip filters but well below the leaf discard threshold.
        albedo.data[dst + 3] = wood ? coverage : Math.max(8, Math.min(255, coverage * 1.18))
        overlay.data[dst + 3] = alpha * coverage
      }
  }
  painted.setAttribute(collars ? 'uv2' : 'uv1', uv)
  const Index = parts.length * 3 > 65535 ? Uint32Array : Uint16Array
  painted.setIndex(
    new BufferAttribute(
      Index.from({ length: parts.length * 3 }, (_, i) => i),
      1,
    ),
  )
  const rest = new ids.constructor(ids.length - parts.length * 3)
  let n = 0,
    plain = 0
  for (let f = 0; f < ids.length; f += 3)
    if (!selected[f / 3]) {
      rest.set(ids.subarray(f, f + 3), n)
      n += 3
      if (f < collarStart) plain += 3
    }
  g.setIndex(new BufferAttribute(rest, 1))
  if (collars)
    for (const [geometry, end] of [
      [g, plain],
      [painted, regular],
    ]) {
      geometry.clearGroups()
      if (end) geometry.addGroup(0, end, 0)
      if (end < geometry.index.count) geometry.addGroup(end, geometry.index.count - end, 1)
    }
  return { target: mesh.name, original: g, painted, collars, albedo, overlay }
}

// The optimized override belongs to this exact geometry, material and stack.
// Recipes retain the compressed sources so reopening or rebuilding can rebake.
export function flatten(tree, layers = tree.paintSurface?.layers ?? loadPaint(tree.recipe.paint)) {
  const results = []
  for (const mesh of woodParts(tree)) {
    // Paint on the bark runs on across its cut ends.
    const target = mesh.name === 'cut' ? 'bark' : mesh.name
    const visible = layers.filter((l) => l.target === target && l.visible && l.opacity && l.matrix)
    if (!visible.length || !mesh.geometry.index.count) continue
    const old = cache.get(mesh.geometry)
    const map = mesh.material.map
    if (old?.layers === layers && old.map === map) results.push(old.result)
    else {
      const result = bake(mesh, visible)
      if (!result) continue
      if (tree.paintSurface) cache.set(mesh.geometry, { layers, map, result })
      results.push(result)
    }
  }
  return results
}
