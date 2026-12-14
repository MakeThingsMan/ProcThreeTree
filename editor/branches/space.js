import { Vector3 as V, Vector2, Plane, Raycaster, MathUtils, CatmullRomCurve3 } from 'three'
import { branchHierarchy, pointLimit, branchLimit } from '../../src/branch-sketch.js'

const clamp = MathUtils.clamp
export const round = (x) => Math.round(x * 1e5) / 1e5
const xyz = (p) => p.toArray().map(round)

// Use the actual bark rings, even for shaded models. Skip the duplicated seam,
// collar, root grids and peeling bark. The projection is cached until the view
// changes. Pointer moves only need a 2D segment test, even inside dense foliage.
export function scaffold(wood) {
  const { branchLayout: layout, lodGrids, rigLinks } = wood
  const { nodes } = branchHierarchy(rigLinks, layout)
  const pos = wood.attributes.position
  const limbs = [],
    handles = new Map()
  let start = 0
  for (let grid = 0; grid < layout.end; grid++) {
    const [rows, sides] = lodGrids.subarray(grid * 3, grid * 3 + 2)
    const node = nodes[grid]
    if (node) {
      const line = [],
        radii = []
      for (let i = rigLinks[grid * 3 + 2]; i <= rows; i++) {
        const v = start + i * (sides + 1),
          mid = new V(),
          q = new V()
        for (let s = 0; s < sides; s++) mid.add(q.fromBufferAttribute(pos, v + s))
        mid.divideScalar(sides)
        line.push(mid)
        radii.push(mid.distanceTo(q.fromBufferAttribute(pos, v)))
      }
      // The ring at a graft can have been moved out to the surface of the
      // bark. Use the actual parent axis for the editable centre of the joint.
      const parent = grid ? nodes[rigLinks[grid * 3]] : null
      if (parent?.line) line[0] = along(parent.line, rigLinks[grid * 3 + 1])
      Object.assign(node, {
        line,
        radii,
        parent,
        primary: !node.path.length,
        screen: line.map(() => new V()),
        widths: [],
      })
      limbs.push(node)
      if (node.primary) handles.set(node.owner, node)
    }
    start += (rows + 1) * (sides + 1)
  }
  return { limbs, handles }
}

export function along(line, t) {
  const f = t * (line.length - 1),
    i = Math.min(line.length - 2, Math.floor(f))
  return line[i].clone().lerp(line[i + 1], f - i)
}

export function pencilSpace(camera, canvas) {
  const ray = new Raycaster(),
    plane = new Plane(),
    v = new V()
  let w, h
  function project(world, result = new V()) {
    result.copy(world).project(camera)
    result.x = ((result.x + 1) * w) / 2
    result.y = ((1 - result.y) * h) / 2
    return result
  }
  function update(limbs) {
    w = canvas.clientWidth
    h = canvas.clientHeight
    camera.updateMatrixWorld()
    const pixels = h / (2 * Math.tan((camera.fov * Math.PI) / 360))
    for (const axis of limbs) {
      for (let i = 0; i < axis.line.length; i++) {
        project(axis.line[i], axis.screen[i])
        const depth = -v.copy(axis.line[i]).applyMatrix4(camera.matrixWorldInverse).z
        axis.widths[i] = clamp((axis.radii[i] * pixels) / depth, 1, Math.max(w, h) * 0.25)
      }
    }
  }
  function unproject(pt, anchor) {
    plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(v), anchor)
    ray.setFromCamera(new Vector2((pt.x * 2) / w - 1, 1 - (pt.y * 2) / h), camera)
    return ray.ray.intersectPlane(plane, new V())
  }
  // At crossings prefer the closest visible stem. In shape mode, only the
  // authored skeleton is selectable, regardless of twigs in front of it.
  function pick(limbs, pt, reach, shape = false) {
    let hit,
      score = Infinity
    for (const axis of limbs) {
      if (shape && !axis.primary) continue
      const { screen, widths } = axis
      for (let i = 1; i < screen.length; i++) {
        const a = screen[i - 1],
          b = screen[i]
        if (a.z >= 1 || a.z < -1 || b.z >= 1 || b.z < -1) continue
        const dx = b.x - a.x,
          dy = b.y - a.y
        const u = clamp(((pt.x - a.x) * dx + (pt.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
        const x = a.x + u * dx,
          y = a.y + u * dy
        const d = Math.hypot(x - pt.x, y - pt.y)
        const width = widths[i - 1] * (1 - u) + widths[i] * u
        if (d > width + reach) continue
        const z = a.z + (b.z - a.z) * u
        const rank =
          Math.max(0, d - width) * 2 + (d / (width + 1)) * 0.42 + z * 300 + (axis.primary ? 0 : 0.8)
        if (rank >= score) continue
        score = rank
        const t = (i - 1 + u) / (screen.length - 1)
        hit = { axis, t, base: along(axis.line, t), x, y }
      }
    }
    return hit
  }
  return { project, unproject, update, pick }
}

// Distance-based sampling discards pointer jitter and keeps editing, worker
// transfer and JSON storage independent of the pointer's reporting rate.
export function simplify(samples, height) {
  const points = [samples[0]]
  for (const p of samples.slice(1)) {
    if (p.distanceToSquared(points.at(-1)) > height * height * 1e-8) points.push(p)
  }
  if (points.length < 2) return []
  const path = new CatmullRomCurve3(points)
  const n = clamp(Math.ceil((path.getLength() / height) * 32), 5, pointLimit)
  const smooth = path.getSpacedPoints(n)
  return smooth.slice(1).map((p, i) => {
    p = p.clone()
    if (i < n - 1)
      p.multiplyScalar(0.48)
        .addScaledVector(smooth[i], 0.26)
        .addScaledVector(smooth[i + 2], 0.26)
    return xyz(p.sub(points[0]).divideScalar(height))
  })
}

export function bend(stroke, t, delta) {
  // Keep the parent joint fixed. A pull near the end moves the tip, a pull
  // inside the stroke bows a local section and leaves both ends in place.
  const points = stroke.points.map((coords, i) => {
    const u = (i + 1) / stroke.points.length
    const w =
      t > 0.9
        ? u * u * (3 - 2 * u)
        : Math.max(0, 1 - Math.abs(u - t) / (u < t ? Math.min(0.46, t) : Math.min(0.46, 1 - t)))
    return xyz(new V(...coords).addScaledVector(delta, t > 0.9 ? w : w * w * (3 - 2 * w)))
  })
  return { ...stroke, points }
}

export const nextId = (sketch) => Math.max(0, ...sketch.branches.map((b) => b.id)) + 1

// A single compound edit clones all the selected limb's descendants, including
// their local attachments. Rotate around the host tangent, not the world's Y.
export function whorl(sketch, id, axis) {
  const owners = new Set([id])
  const family = sketch.branches.filter((b) => {
    if (owners.has(b.parent)) owners.add(b.id)
    return owners.has(b.id)
  })
  const branches = [...sketch.branches]
  if (branches.length + family.length * 2 > branchLimit)
    throw Error('Not enough room for two more copies of this branch.')
  let newId = nextId(sketch)
  for (const sign of [-1, 1]) {
    const remap = new Map()
    for (const b of family) {
      const copy = {
        ...b,
        id: newId++,
        parent: remap.get(b.parent) ?? b.parent,
        points: b.points.map((v) => xyz(new V(...v).applyAxisAngle(axis, (sign * 2 * Math.PI) / 3))),
      }
      remap.set(b.id, copy.id)
      branches.push(copy)
    }
  }
  return { ...sketch, branches }
}
