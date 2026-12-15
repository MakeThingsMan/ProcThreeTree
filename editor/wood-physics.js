import { Quaternion, Vector3 } from 'three'

const fps = 30
const substeps = 4
const dt = 1 / (fps * substeps)
const margin = 0.005
const basis = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)]
const up = basis[1]

function updateBounds(body) {
  const { axes, quaternion, half, extent } = body
  extent.setScalar(0)
  for (let i = 0; i < 3; i++) {
    const axis = axes[i].copy(basis[i]).applyQuaternion(quaternion)
    extent.x += half[i] * Math.abs(axis.x)
    extent.y += half[i] * Math.abs(axis.y)
    extent.z += half[i] * Math.abs(axis.z)
  }
}

function makeBody(input, index, angle, gravity) {
  const { position, quaternion, halfSize, fixed, supports, velocity, spin, fall } = input
  const half = halfSize.map((size) => Math.max(0.001, size))
  const long = half.indexOf(Math.max(...half))
  const length = half[long]
  const radius = Math.max(half[(long + 1) % 3], half[(long + 2) % 3])
  const invMass = fixed ? 0 : 1 / (half[0] * half[1] * half[2])
  const body = {
    index,
    position: new Vector3().fromArray(position),
    quaternion: new Quaternion().fromArray(quaternion),
    half,
    supports,
    long,
    axes: basis.map((v) => v.clone()),
    extent: new Vector3(),
    velocity: new Vector3(),
    spin: new Vector3(),
    invMass,
    // Uniform box inertia in the local principal axes.
    invInertia: half.map((_, i) => (3 * invMass) / (half[(i + 1) % 3] ** 2 + half[(i + 2) % 3] ** 2)),
    quiet: 0,
    awake: !fixed,
    cache: [],
    cached: 0,
  }
  updateBounds(body)

  // A cut has no explicit direction. Tip upright trunks about their lower end,
  // favouring their existing lean and giving wide cuts enough energy to clear the rim.
  const trunk = body.axes[long].clone()
  // A piece that was already moving when it was cut carries on.
  if (invMass && velocity) {
    body.velocity.fromArray(velocity)
    body.spin.fromArray(spin)
  } else if (invMass && length >= 2 * radius && Math.abs(trunk.y) > 0.8) {
    if (trunk.y < 0) trunk.negate()
    const direction = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    // A chainsaw cut fells the tree the way the saw was pushed.
    if (fall) direction.fromArray(fall).setY(0)
    else direction.addScaledVector(trunk, 3).setY(0)
    direction.normalize()
    const speed = Math.sqrt(gravity * length) * ((fall ? 0.4 : 0.25) + (1.6 * radius) / length)
    body.spin.crossVectors(up, direction).multiplyScalar(speed / length)
    body.velocity.crossVectors(body.spin, trunk).multiplyScalar(length)
  }
  return body
}

// Precompute the angular Jacobian r × axis and inverse inertia response once per
// contact direction. The iterative solver then only needs dot products and adds.
function response(body, point, axis, torque, angular) {
  torque.subVectors(point, body.position).cross(axis)
  angular.setScalar(0)
  for (let i = 0; i < 3; i++) {
    const u = body.axes[i]
    angular.addScaledVector(u, u.dot(torque) * body.invInertia[i])
  }
  return body.invMass + torque.dot(angular)
}

class Constraint {
  axis = new Vector3()
  torqueA = new Vector3()
  torqueB = new Vector3()
  angularA = new Vector3()
  angularB = new Vector3()

  init(a, b, point) {
    let inverse = response(a, point, this.axis, this.torqueA, this.angularA)
    if (b?.invMass) inverse += response(b, point, this.axis, this.torqueB, this.angularB)
    this.mass = 1 / inverse
    this.impulse = 0
  }

  solve(a, b, target, min, max) {
    const axis = this.axis
    let speed = a.velocity.dot(axis) + a.spin.dot(this.torqueA)
    if (b?.invMass) speed -= b.velocity.dot(axis) + b.spin.dot(this.torqueB)
    const total = Math.max(min, Math.min(max, this.impulse + (target - speed) * this.mass))
    this.apply(a, b, total)
  }

  apply(a, b, total) {
    const delta = total - this.impulse
    if (!delta) return
    this.impulse = total
    a.velocity.addScaledVector(this.axis, delta * a.invMass)
    a.spin.addScaledVector(this.angularA, delta)
    if (b?.invMass) {
      b.velocity.addScaledVector(this.axis, -delta * b.invMass)
      b.spin.addScaledVector(this.angularB, -delta)
    }
  }
}

class Contact {
  point = new Vector3()
  normal = new Constraint()
  tangent = new Constraint()
  bitangent = new Constraint()

  init(a, b, point, normal, depth) {
    this.a = a
    this.b = b
    this.point.copy(point)
    // Close small gaps at most once per step. Bias overlapping contacts apart
    // gradually, with a speed limit for pieces initially embedded in the terrain.
    this.target = depth < 0 ? depth / dt : Math.min(0.5, (0.2 * Math.max(0, depth - 0.001)) / dt)
    this.normal.axis.copy(normal)
    this.tangent.axis.crossVectors(normal, Math.abs(normal.y) < 0.9 ? up : basis[0]).normalize()
    this.bitangent.axis.crossVectors(normal, this.tangent.axis)
    this.normal.init(a, b, point)
    this.tangent.init(a, b, point)
    this.bitangent.init(a, b, point)
  }

  // Start from the previous support forces so weight propagates through a
  // pile even with a fixed iteration budget. Match each old point only once.
  warmStart() {
    const { a, b, normal, tangent, bitangent } = this
    for (let i = 0; i < a.cached; i++) {
      const old = a.cache[i]
      if (old.b !== b || old.point.distanceToSquared(this.point) > 0.03 ** 2) continue
      if (old.axis.dot(normal.axis) < 0.99) continue
      // Relax stale impulses when a manifold shifts or gains a new point.
      normal.apply(a, b, old.normal * 0.7)
      tangent.apply(a, b, old.tangent * 0.7)
      bitangent.apply(a, b, old.bitangent * 0.7)
      old.b = undefined
      return
    }
  }

  remember() {
    const { a, b, normal, tangent, bitangent } = this
    if (!normal.impulse || !a.awake) return
    const entry = (a.cache[a.cached++] ??= { point: new Vector3(), axis: new Vector3() })
    entry.point.copy(this.point)
    entry.axis.copy(normal.axis)
    entry.b = b
    entry.normal = normal.impulse
    entry.tangent = tangent.impulse
    entry.bitangent = bitangent.impulse
  }

  solve() {
    const { a, b, normal, tangent, bitangent } = this
    normal.solve(a, b, this.target, 0, Infinity)
    const limit = 0.65 * normal.impulse
    tangent.solve(a, b, 0, -limit, limit)
    bitangent.solve(a, b, 0, -limit, limit)
  }
}

// Sample corners and intermediate sections along the log so a terrain ridge
// can support its middle even when both ends overhang.
function terrainContacts(body, ground, add) {
  const { axes, long, half, position } = body
  const u = (long + 1) % 3,
    v = (long + 2) % 3
  const count = half[long] > 1 ? 4 : 2
  const point = new Vector3(),
    normal = new Vector3()
  for (let k = 0; k < (body.supports?.length ?? (count + 1) * 4); k++) {
    if (body.supports) point.copy(body.supports[k]).applyQuaternion(body.quaternion).add(position)
    else
      point
        .copy(position)
        .addScaledVector(axes[long], half[long] * ((2 * Math.floor(k / 4)) / count - 1))
        .addScaledVector(axes[u], k & 1 ? half[u] : -half[u])
        .addScaledVector(axes[v], k & 2 ? half[v] : -half[v])
    const { x, y, z } = point
    const height = ground(x, z)
    const depth = height - y
    // Anticipate fast impacts at the far end of a falling tree.
    const speedY = body.velocity.y + body.spin.z * (x - position.x) - body.spin.x * (z - position.z)
    if (depth < -margin && depth < speedY * dt) continue
    const h = 0.02
    normal.set(height - ground(x + h, z), h, height - ground(x, z + h)).normalize()
    add(body, null, point, normal, depth * normal.y)
  }
}

function projection(body, axis) {
  const { axes, half } = body
  return (
    Math.abs(axis.dot(axes[0])) * half[0] +
    Math.abs(axis.dot(axes[1])) * half[1] +
    Math.abs(axis.dot(axes[2])) * half[2]
  )
}

// Clip an incident face against a side plane of the reference face.
function clip(polygon, centre, axis, limit, sign) {
  const result = []
  const plane = limit + sign * centre.dot(axis)
  let prev = polygon.at(-1)
  let d = plane - sign * prev.dot(axis)
  for (const point of polygon) {
    const next = plane - sign * point.dot(axis)
    const inside = next >= 0
    if (inside !== d >= 0) result.push(prev.clone().lerp(point, d / (d - next)))
    if (inside) result.push(point)
    prev = point
    d = next
  }
  return result
}

function faceContacts(reference, incident, face, outward, add) {
  let index = 0
  for (let i = 1; i < 3; i++) {
    if (Math.abs(incident.axes[i].dot(outward)) > Math.abs(incident.axes[index].dot(outward))) index = i
  }
  const axis = incident.axes[index]
  const centre = incident.position
    .clone()
    .addScaledVector(axis, axis.dot(outward) > 0 ? -incident.half[index] : incident.half[index])
  const u = (index + 1) % 3,
    v = (index + 2) % 3
  let polygon = []
  for (let i = 0; i < 4; i++) {
    polygon.push(
      centre
        .clone()
        .addScaledVector(incident.axes[u], i === 1 || i === 2 ? incident.half[u] : -incident.half[u])
        .addScaledVector(incident.axes[v], i < 2 ? incident.half[v] : -incident.half[v]),
    )
  }
  for (let i = 0; i < 3; i++) {
    if (i === face) continue
    for (const sign of [-1, 1]) {
      polygon = clip(polygon, reference.position, reference.axes[i], reference.half[i], sign)
      if (!polygon.length) return
    }
  }
  const plane = reference.position.dot(outward) + reference.half[face]
  for (const point of polygon) {
    const depth = plane - point.dot(outward)
    if (depth >= -margin)
      add(incident, reference, point.addScaledVector(outward, depth / 2), outward, depth)
  }
}

function edgeCentre(body, index, normal, sign) {
  const centre = body.position.clone()
  for (let i = 0; i < 3; i++) {
    if (i === index) continue
    const axis = body.axes[i]
    centre.addScaledVector(axis, axis.dot(normal) * sign > 0 ? body.half[i] : -body.half[i])
  }
  return centre
}

function edgeContact(a, b, i, j, normal, depth, add) {
  const p = edgeCentre(a, i, normal, -1),
    q = edgeCentre(b, j, normal, 1)
  const u = a.axes[i],
    v = b.axes[j]
  const delta = q.clone().sub(p)
  const cosine = u.dot(v)
  const t = (delta.dot(u) - cosine * delta.dot(v)) / (1 - cosine ** 2)
  const s = cosine * t - delta.dot(v)
  p.addScaledVector(u, Math.min(a.half[i], Math.max(-a.half[i], t)))
  q.addScaledVector(v, Math.min(b.half[j], Math.max(-b.half[j], s)))
  add(a, b, p.lerp(q, 0.5), normal, depth)
}

// SAT on the six face normals and nine edge cross products. Prefer a face
// manifold on ties to keep parallel logs from balancing on a single point.
function collide(a, b, add) {
  const delta = new Vector3().subVectors(a.position, b.position)
  const normal = new Vector3(),
    cross = new Vector3()
  let depth = Infinity,
    best = -1
  for (let i = 0; i < 15; i++) {
    let axis
    if (i < 3) axis = a.axes[i]
    else if (i < 6) axis = b.axes[i - 3]
    else {
      cross.crossVectors(a.axes[Math.floor((i - 6) / 3)], b.axes[i % 3])
      if (cross.lengthSq() < 1e-10) continue
      axis = cross.normalize()
    }
    const distance = delta.dot(axis)
    const overlap = projection(a, axis) + projection(b, axis) - Math.abs(distance)
    if (overlap < -margin) return
    if (overlap < depth - (i >= 6 && best < 6 ? 0.001 : 0)) {
      depth = overlap
      best = i
      normal.copy(axis).multiplyScalar(distance < 0 ? -1 : 1)
    }
  }
  if (best < 3) faceContacts(a, b, best, normal.negate(), add)
  else if (best < 6) faceContacts(b, a, best - 3, normal, add)
  else edgeContact(a, b, Math.floor((best - 6) / 3), best % 3, normal, depth, add)
}

function near(a, b) {
  return (
    Math.abs(a.position.x - b.position.x) <= a.extent.x + b.extent.x + margin &&
    Math.abs(a.position.y - b.position.y) <= a.extent.y + b.extent.y + margin &&
    Math.abs(a.position.z - b.position.z) <= a.extent.z + b.extent.z + margin
  )
}

// Put touching logs to sleep as a group. Otherwise a quiet bottom log can
// stop responding to its neighbours for a step and make the stack jitter.
function island(body) {
  while (body.parent !== body) {
    body.parent = body.parent.parent
    body = body.parent
  }
  return body
}

function advance(body) {
  const { position, velocity, quaternion, spin, half, long } = body
  position.addScaledVector(velocity, dt)
  const speed = spin.length()
  if (speed > 0) {
    const rotation = new Quaternion().setFromAxisAngle(spin.clone().divideScalar(speed), speed * dt)
    quaternion.premultiply(rotation).normalize()
    updateBounds(body)
  }
  const axial = spin.dot(body.axes[long])
  const tipSpeedSq = (speed ** 2 - axial ** 2) * half[long] ** 2
  if (velocity.lengthSq() < 0.04 ** 2 && tipSpeedSq < 0.06 ** 2 && speed < 0.12) body.quiet++
  else body.quiet = 0
  if (body.quiet * dt < 0.35) island(body).moving = true
}

/**
 * Bake centred wood OBBs (metres, Y up, xyzw quaternions) at 30 fps.
 * Frames include the initial pose, in input order, with independent numeric arrays.
 */
export function settleWood(bodies, { ground = () => 0, seconds = 6, seed = 1, gravity = 9.81 } = {}) {
  const steps = Math.round(seconds * fps)
  if (!Number.isSafeInteger(steps) || seconds < 0) throw new RangeError('Invalid simulation duration')
  // Mix neighbouring seeds before choosing the first fall direction.
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  random()
  random()
  const pieces = bodies.map((body, index) => makeBody(body, index, random() * 2 * Math.PI, gravity))
  const contacts = []
  let count = 0
  function add(a, b, point, normal, depth) {
    // The reference face can switch between nearly parallel surfaces. Keep
    // their order stable for matching cached impulses, with a dynamic body first.
    if (!a.invMass || (b?.invMass && b.index < a.index)) {
      const other = a
      a = b
      b = other
      normal = normal.clone().negate()
    }
    if (b?.invMass) {
      const root = island(a),
        other = island(b)
      root.awake ||= other.awake
      other.parent = root
    }
    const contact = (contacts[count] ??= new Contact())
    contact.init(a, b, point, normal, depth)
    count++
  }

  function step() {
    count = 0
    for (const piece of pieces) {
      piece.parent = piece
      piece.moving = false
    }
    for (let i = 0; i < pieces.length; i++) {
      const a = pieces[i]
      for (let j = 0; j < i; j++) {
        const b = pieces[j]
        if ((a.invMass || b.invMass) && near(a, b)) collide(a, b, add)
      }
    }
    for (const piece of pieces) {
      piece.awake = island(piece).awake
      if (!piece.awake) continue
      piece.velocity.y -= gravity * dt
      piece.velocity.multiplyScalar(1 - 0.05 * dt)
      piece.spin.multiplyScalar(1 - 0.45 * dt)
      terrainContacts(piece, ground, add)
    }
    for (let i = 0; i < count; i++) if (contacts[i].a.awake) contacts[i].warmStart()
    for (let pass = 0; pass < 8; pass++) {
      for (let i = 0; i < count; i++) if (contacts[i].a.awake) contacts[i].solve()
    }
    for (const piece of pieces) piece.cached = 0
    for (let i = 0; i < count; i++) contacts[i].remember()
    for (const piece of pieces) {
      if (piece.awake) advance(piece)
    }
    for (const piece of pieces) {
      if (piece.awake && !island(piece).moving) {
        piece.awake = false
        piece.velocity.setScalar(0)
        piece.spin.setScalar(0)
      }
    }
  }

  const snapshot = () =>
    pieces.map(({ position, quaternion }) => ({
      position: position.toArray(),
      quaternion: quaternion.toArray(),
    }))
  const frames = [snapshot()]
  for (let frame = 0; frame < steps; frame++) {
    if (pieces.some((p) => p.awake)) {
      for (let i = 0; i < substeps; i++) step()
    }
    frames.push(snapshot())
  }
  return frames
}
