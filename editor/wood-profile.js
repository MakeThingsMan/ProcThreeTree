import * as T from 'three'
import { CatmullRom } from 'three/src/extras/core/Interpolations.js'

const spline = (a, b, c, d, t) => CatmullRom(t, a, b, c, d)

// Resample only the selected section. Preserve the bends and taper of the
// source bole, without faceting long spans between the original growth rings.
export function logProfile(attributes, section, scale, sticks, random) {
  const point = new T.Vector3()
  const { base, start, row, sides, direction, first, last } = section
  const rows = row - start
  const center = (ring) => ring.reduce((sum, p) => sum.add(p), new T.Vector3()).divideScalar(sides)
  const origin = center(first)
  const length = origin.distanceTo(center(last))
  const axis = new T.Quaternion().setFromUnitVectors(direction, new T.Vector3(0, 1, 0))
  const radius = origin.distanceTo(first[0])
  const columns = sticks ? 24 : radius > 0.35 ? 72 : 48
  const spans = Math.max(sticks ? 10 : 16, Math.min(36, rows * 2))
  const bevel = Math.min(0.014, radius * 0.043, length * 0.018)
  const grid = []
  for (let j = 0; j <= rows; j++) {
    const ring = []
    for (let i = 0; i <= sides; i++) {
      const k = base + (start + j) * (sides + 1) + i
      const p = new T.Vector3()
        .fromBufferAttribute(attributes.position, k)
        .multiply(scale)
        .sub(origin)
        .applyQuaternion(axis)
      ring.push([
        p.x,
        p.y,
        p.z,
        attributes.uv.getX(k),
        attributes.uv.getY(k),
        attributes.color?.getX(k) ?? 1,
        attributes.color?.getY(k) ?? 1,
        attributes.color?.getZ(k) ?? 1,
      ])
    }
    grid.push(ring)
  }
  const positions = [],
    uv = [],
    colors = [],
    indices = [],
    ends = []
  for (let j = 0; j <= spans + 2; j++) {
    const edge = j === 0 || j === spans + 2
    const t = T.MathUtils.clamp((j - 1) / spans, 0, 1)
    const y = t * rows,
      a = Math.min(Math.floor(y), rows - 1)
    const curve = Array.from({ length: sides + 1 }, (_, i) =>
      grid[a][i].map((v, k) =>
        spline(
          grid[Math.max(0, a - 1)][i][k],
          v,
          grid[a + 1][i][k],
          grid[Math.min(rows, a + 2)][i][k],
          y - a,
        ),
      ),
    )
    const cx = curve.slice(0, sides).reduce((s, p) => s + p[0], 0) / sides
    const cz = curve.slice(0, sides).reduce((s, p) => s + p[2], 0) / sides
    const mean = curve.slice(0, sides).reduce((s, p) => s + Math.hypot(p[0] - cx, p[2] - cz), 0) / sides
    const rim = []
    for (let i = 0; i <= columns; i++) {
      const x = (i * sides) / columns,
        b = Math.min(Math.floor(x), sides - 1)
      const at = (k) =>
        spline(
          curve[(b + sides - 1) % sides][k],
          curve[b][k],
          curve[b + 1][k],
          curve[(b + 2) % sides][k],
          x - b,
        )
      const dx = at(0) - cx,
        dz = at(2) - cz
      const r = Math.hypot(dx, dz)
      // Soften deep root fluting. Chips interrupt the narrow bevel at the saw line.
      const size =
        T.MathUtils.lerp(r, mean, 0.44) - (edge ? Math.min(0.08 * mean, bevel * (0.35 + random())) : 0)
      const factor = r > 1e-8 ? size / r : 1
      const height = edge ? t * length : bevel + t * (length - 2 * bevel)
      point.set(cx + dx * factor, height, cz + dz * factor)
      if (i === columns) point.fromArray(positions, positions.length - 3 * columns)
      positions.push(...point.toArray())
      if (edge && i < columns) rim.push(point.clone())
      const u = T.MathUtils.lerp(curve[b][3], curve[b + 1][3], x - b)
      uv.push(u, at(4) + 0.5 * (height - t * length))
      const shade = edge ? 0.58 + random() * 0.3 : 1
      for (let k = 5; k <= 7; k++) colors.push(T.MathUtils.clamp(at(k) * shade, 0, 1))
      if (i && j) {
        const v = (j - 1) * (columns + 1) + i - 1,
          w = v + columns + 1
        indices.push(v, v + 1, w + 1, v, w + 1, w)
      }
    }
    if (edge) ends.push(rim)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const normals = geometry.attributes.normal
  for (let i = 0; i < normals.count; i += columns + 1) {
    point
      .fromBufferAttribute(normals, i)
      .add(new T.Vector3().fromBufferAttribute(normals, i + columns))
      .normalize()
    for (const j of [i, i + columns]) normals.setXYZ(j, point.x, point.y, point.z)
  }
  return { geometry, ends, sides: columns, rings: spans + 2 }
}
