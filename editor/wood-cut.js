import * as T from 'three'
import { leafCards } from './wood-age.js'
import { attach } from './wood-attach.js'

function woodKind(mesh) {
  if (mesh.userData.woodKind) return mesh.userData.woodKind
  if (mesh.name === 'end') return 'end'
  return mesh.name === 'leaf' || mesh.name === 'leaves' ? 'leaves' : 'bark'
}

function piece(source, geometry, material, kind) {
  const mesh = new T.Mesh(geometry, material)
  mesh.name = kind === 'end' ? 'end' : source.name
  mesh.userData = { ...source.userData, woodKind: kind }
  mesh.castShadow = source.castShadow
  mesh.receiveShadow = source.receiveShadow
  mesh.visible = source.visible
  mesh.renderOrder = source.renderOrder
  if (material === source.material) {
    mesh.customDepthMaterial = source.customDepthMaterial
    mesh.customDistanceMaterial = source.customDistanceMaterial
  }
  return mesh
}

// Use original vertex IDs followed by IDs for the (much smaller) set of
// intersected edges. Remap once per piece, keeping the canopy indexed.
function geometryFor(source, cuts, indices, cards) {
  const count = source.attributes.position.count
  if (!cuts.length && indices.length === (source.index?.count ?? count)) {
    // Trunk cuts often leave the entire canopy intact.
    const copy = source.clone()
    if (cards && !copy.attributes.leafCard) copy.setAttribute('leafCard', cards)
    copy.clearGroups()
    return copy
  }
  const ids = new Int32Array(count + cuts.length).fill(-1)
  const vertices = []
  for (let i = 0; i < indices.length; i++) {
    const id = indices[i]
    if (ids[id] === -1) {
      ids[id] = vertices.length
      vertices.push(id)
    }
    indices[i] = ids[id]
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  // Include the generator's joint, youngSkin and wind attributes when present.
  const attributes = cards ? { ...source.attributes, leafCard: cards } : source.attributes
  for (const [name, attr] of Object.entries(attributes)) {
    const size = attr.itemSize
    const values = new Float32Array(vertices.length * size)
    const normal = new T.Vector3()
    for (let i = 0; i < vertices.length; i++) {
      const id = vertices[i]
      const offset = i * size
      if (id < count) {
        for (let j = 0; j < size; j++) values[offset + j] = attr.getComponent(id, j)
        continue
      }
      const { a, b, t, point } = cuts[id - count]
      if (name === 'position') {
        point.toArray(values, offset)
        continue
      }
      for (let j = 0; j < size; j++) {
        values[offset + j] = T.MathUtils.lerp(attr.getComponent(a, j), attr.getComponent(b, j), t)
      }
      if (name === 'normal') {
        normal.fromArray(values, offset)
        if (!normal.lengthSq()) normal.fromBufferAttribute(attr, a)
        normal.normalize().toArray(values, offset)
      }
    }
    geometry.setAttribute(name, new T.BufferAttribute(values, size))
  }
  return geometry
}

// `chosen` limits the cut to some of the contours. Other triangles that cross stay whole.
function clipMesh(mesh, plane, section, chosen) {
  const { attributes, index } = mesh.geometry
  const pos = attributes.position
  const distance = new Float64Array(pos.count)
  const p = new T.Vector3()
  const q = new T.Vector3()
  const r = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i)
    const d = plane.distanceToPoint(p)
    // Allow for rounding to Float32 on a previous cut with the same plane.
    const n = plane.normal
    const error = 1e-7 * (Math.abs(n.x * p.x) + Math.abs(n.y * p.y) + Math.abs(n.z * p.z))
    distance[i] = Math.abs(d) <= Math.max(error, 1e-9) ? 0 : d
  }

  const sides = [[], []]
  const cuts = []
  const whole = []
  const edges = new Map()
  function intersection(a, b) {
    if (distance[a] > 0) [a, b] = [b, a]
    const key = a * pos.count + b
    if (edges.has(key)) return edges.get(key)
    const t = distance[a] / (distance[a] - distance[b])
    const point = new T.Vector3().fromBufferAttribute(pos, a).lerp(q.fromBufferAttribute(pos, b), t)
    point.set(Math.fround(point.x), Math.fround(point.y), Math.fround(point.z))
    const id = pos.count + cuts.length
    cuts.push({ a, b, t, point })
    edges.set(key, id)
    return id
  }
  function read(out, id) {
    return id < pos.count ? out.fromBufferAttribute(pos, id) : out.copy(cuts[id - pos.count].point)
  }
  function faceNormal(a, b, c) {
    read(p, a)
    return read(q, b).sub(p).cross(read(r, c).sub(p))
  }
  function polygon(side, ids) {
    for (let j = 2; j < ids.length; j++) {
      const a = ids[0],
        b = ids[j - 1],
        c = ids[j]
      if (faceNormal(a, b, c).lengthSq() > 0) sides[side].push(a, b, c)
    }
  }

  // Test where the plane meets the triangle before adding any vertices.
  function crosses(...ids) {
    return ids.some((id, i) => {
      let a = id,
        b = ids[(i + 1) % 3]
      if (distance[a] === 0) return chosen.has(pointKey(p.fromBufferAttribute(pos, a)))
      if (distance[a] * distance[b] >= 0) return false
      if (distance[a] > 0) [a, b] = [b, a]
      p.fromBufferAttribute(pos, a).lerp(
        q.fromBufferAttribute(pos, b),
        distance[a] / (distance[a] - distance[b]),
      )
      return chosen.has(pointKey(p.set(Math.fround(p.x), Math.fround(p.y), Math.fround(p.z))))
    })
  }

  const length = index?.count ?? pos.count
  for (let i = 0; i < length; i += 3) {
    const a = index ? index.getX(i) : i
    const b = index ? index.getX(i + 1) : i + 1
    const c = index ? index.getX(i + 2) : i + 2
    const normal = faceNormal(a, b, c)
    if (!normal.lengthSq()) continue
    const low = Math.min(distance[a], distance[b], distance[c])
    const high = Math.max(distance[a], distance[b], distance[c])
    if (low >= 0 || high <= 0) {
      if (low === high && low === 0) {
        // A coplanar face belongs to the solid behind its outward normal.
        sides[normal.dot(plane.normal) > 0 ? 1 : 0].push(a, b, c)
        continue
      }
      const side = low >= 0 ? 0 : 1
      sides[side].push(a, b, c)
      if (section && (low === 0 || high === 0)) {
        const edge = [a, b, c].filter((id) => distance[id] === 0)
        if (edge.length === 2) section.add(read(p, edge[0]), read(q, edge[1]), 1 << side)
      }
      continue
    }

    if (chosen && !crosses(a, b, c)) {
      whole.push(a, b, c)
      continue
    }

    // Walk in source winding order. One half is a triangle and the other
    // a quad, or two triangles if the plane passes through a vertex.
    const positive = [],
      negative = [],
      edge = []
    let prev = c
    for (const id of [a, b, c]) {
      if (distance[prev] * distance[id] < 0) {
        const cross = intersection(prev, id)
        positive.push(cross)
        negative.push(cross)
        edge.push(cross)
      }
      if (distance[id] >= 0) positive.push(id)
      if (distance[id] <= 0) negative.push(id)
      if (distance[id] === 0) edge.push(id)
      prev = id
    }
    polygon(0, positive)
    polygon(1, negative)
    if (section) section.add(read(p, edge[0]), read(q, edge[1]), 3)
  }

  return { sides, cuts, whole, mesh, read }
}

// A lengthwise cut through an uncapped tube can produce two separate lines.
// Match their endpoints via the actual open rims on one half of the mesh.
function joinOpenRims(clipped, endpoints, node, add) {
  const rims = new Map()
  const p = new T.Vector3(),
    q = new T.Vector3()
  function toggle(a, b) {
    if (!rims.has(a)) rims.set(a, new Set())
    const edges = rims.get(a)
    if (!edges.delete(b)) edges.add(b)
  }
  for (const { sides, mesh, cuts, read } of clipped) {
    const count = mesh.geometry.attributes.position.count + cuts.length
    const boundary = new Set()
    const indices = sides[0]
    for (let i = 0; i < indices.length; i++) {
      const a = indices[i],
        b = indices[i % 3 === 2 ? i - 2 : i + 1]
      const edge = Math.min(a, b) * count + Math.max(a, b)
      if (!boundary.delete(edge)) boundary.add(edge)
    }
    // Weld only the remaining boundary so UV seams cancel too.
    for (const edge of boundary) {
      const a = node(read(p, Math.floor(edge / count)))
      const b = node(read(q, edge % count))
      if (a.links.has(b)) continue
      toggle(a, b)
      toggle(b, a)
    }
  }
  for (const start of endpoints) {
    if (start.links.size !== 1) continue
    let current = start
    while (rims.get(current)?.size === 1) {
      const next = rims.get(current).values().next().value
      rims.get(current).delete(next)
      rims.get(next).delete(current)
      if (next.links.size) {
        if (next.links.size === 1) add(start.point, next.point, 3)
        break
      }
      current = next
    }
  }
}

const pointKey = (point) => [point.x, point.y, point.z].map((v) => Math.round(v * 1e8)).join(',')

// Join by position at the cut. UV seams, nonindexed triangles
// and caps from earlier cuts all have independent vertex IDs.
function crossSection() {
  const nodes = new Map()
  function node(point) {
    const key = pointKey(point)
    if (!nodes.has(key)) nodes.set(key, { point: point.clone(), links: new Map() })
    return nodes.get(key)
  }
  function add(start, end, mask) {
    const a = node(start),
      b = node(end)
    if (a === b) return
    // An edge exactly on the plane only cuts wood when there are faces
    // on both sides. This excludes tangent contacts and existing ends.
    const sides = (a.links.get(b) ?? 0) | mask
    a.links.set(b, sides)
    b.links.set(a, sides)
  }
  function contours(clipped) {
    for (const { links } of nodes.values()) {
      for (const [other, mask] of links) if (mask !== 3) links.delete(other)
    }
    const endpoints = [...nodes.values()].filter((node) => node.links.size === 1)
    if (endpoints.length >= 4) joinOpenRims(clipped, endpoints, node, add)
    const paths = []
    function trace(start) {
      let current = start
      const path = []
      do {
        path.push(current.point)
        const next = current.links.keys().next().value
        if (!next) break
        current.links.delete(next)
        next.links.delete(current)
        current = next
      } while (current !== start)
      paths.push(path)
    }
    // Open branch collars and tips can leave an arc. Follow it from its
    // endpoint and close it locally, without bridging to a neighbouring limb.
    for (const start of endpoints) if (start.links.size === 1) trace(start)
    for (const start of nodes.values()) while (start.links.size) trace(start)
    return paths
  }
  return { add, contours }
}

export function endGrain(paths, normal) {
  const axis = Math.abs(normal.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0)
  const u = axis.cross(normal).normalize()
  const v = normal.clone().cross(u)
  const positions = [],
    colors = [],
    uv = [],
    burnUV = [],
    indices = []
  const p = new T.Vector3(),
    q = new T.Vector3(),
    r = new T.Vector3()
  function triangle(a, b, c) {
    p.fromArray(positions, a * 3)
    q.fromArray(positions, b * 3).sub(p)
    r.fromArray(positions, c * 3).sub(p)
    const facing = q.cross(r).dot(normal)
    if (facing > 0) indices.push(a, b, c)
    if (facing < 0) indices.push(a, c, b)
  }
  for (const path of paths) {
    if (path.length < 3) continue
    const flat = path.map((point) => {
      p.subVectors(point, path[0])
      return new T.Vector2(p.dot(u), p.dot(v))
    })
    const area = T.ShapeUtils.area(flat)
    if (Math.abs(area) < 1e-14) continue
    // Area centroid is insensitive to diagonal splits and dense tessellation
    // along just one side (e.g. where a previous cut crosses this one).
    const centre = new T.Vector2()
    for (let i = 0; i < flat.length; i++) {
      const a = flat[i],
        b = flat[(i + 1) % flat.length]
      centre.addScaledVector(a.clone().add(b), a.cross(b) / (6 * area))
    }
    const heart = path[0].clone().addScaledVector(u, centre.x).addScaledVector(v, centre.y)
    // Fit the grain to the long and short axes of oblique cuts. Both
    // halves share one UV frame, even when a cut crosses several stems.
    for (const point of flat) point.sub(centre)
    let xx = 0,
      xy = 0,
      yy = 0
    for (let i = 0; i < flat.length; i++) {
      const a = flat[i],
        b = flat[(i + 1) % flat.length]
      const w = a.cross(b) / area
      xx += w * (a.x * a.x + a.x * b.x + b.x * b.x)
      yy += w * (a.y * a.y + a.y * b.y + b.y * b.y)
      xy += w * (2 * a.x * a.y + a.x * b.y + b.x * a.y + 2 * b.x * b.y)
    }
    const axisAngle = 0.5 * Math.atan2(xy, xx - yy)
    const major = new T.Vector2(Math.cos(axisAngle), Math.sin(axisAngle))
    const minor = new T.Vector2(-major.y, major.x)
    const variation = Math.sin(heart.x * 17 + heart.y * 39 + heart.z * 23 + area * 11)
    const theta = variation * 9
    const grain = flat.map((p) => new T.Vector2(p.dot(major), p.dot(minor)))
    let width = 0,
      height = 0
    for (const p of grain) {
      width = Math.max(width, Math.abs(p.x))
      height = Math.max(height, Math.abs(p.y))
    }
    const origin = new T.Vector2()
    let radius = 1
    for (const p of grain) {
      p.set(p.x / width, p.y / height).rotateAround(origin, theta)
      radius = Math.max(radius, Math.abs(p.x), Math.abs(p.y))
    }
    const coverage = T.MathUtils.clamp(0.54 + Math.sqrt(Math.abs(area)) * 0.55, 0.54, 0.98)
    const uvScale = (coverage + 0.019 * variation) / (2 * radius)
    function vertex(point, xy, scale, shade) {
      p.lerpVectors(heart, point, scale)
      positions.push(Math.fround(p.x), Math.fround(p.y), Math.fround(p.z))
      uv.push(0.5 + xy.x * scale * uvScale, 0.5 + xy.y * scale * uvScale)
      // Map each perimeter to the same scorch radius, including oblique cuts.
      const rim = (0.49 * scale) / (xy.length() || 1)
      burnUV.push(0.5 + xy.x * rim, 0.5 + xy.y * rim)
      colors.push(shade, (0.95 + 0.034 * variation) * shade, (0.89 + 0.05 * variation) * shade)
    }

    const start = positions.length / 3
    if (!flat.every((a, i) => a.cross(flat[(i + 1) % flat.length]) * area > 0)) {
      // A fan could extend outside a concave slice of a fork or root.
      for (let i = 0; i < flat.length; i++) {
        vertex(path[i], grain[i], 1, 0.93 + 0.06 * Math.cos(i * 2.4))
      }
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(flat, []))
        triangle(start + a, start + b, start + c)
      continue
    }
    // A narrow cambium band and dark bark lip frame the textured cut.
    vertex(heart, origin, 0, 0.88)
    const count = path.length
    const lip = T.MathUtils.clamp(0.012 / Math.min(width, height), 0.014, 0.085)
    const bands = Math.abs(area) < 0.001 ? [1] : [1 - lip * 1.8, 1 - lip, 1 - lip * 0.72, 1]
    for (const [row, scale] of bands.entries()) {
      const first = positions.length / 3
      const shade = [0.96, 1, 0.31, 0.18][row]
      for (let i = 0; i < count; i++)
        vertex(path[i], grain[i], scale, shade * (0.94 + 0.06 * Math.cos(i * 2.4)))
      for (let i = 0; i < count; i++) {
        const a = first + i,
          b = first + ((i + 1) % count)
        if (row === 0) triangle(start, a, b)
        else {
          triangle(a - count, a, b)
          triangle(a - count, b, b - count)
        }
      }
    }
  }
  if (!indices.length) return null
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('burnUV', new T.Float32BufferAttribute(burnUV, 2))
  const normals = new Float32Array(positions.length)
  for (let i = 0; i < normals.length; i += 3) normal.toArray(normals, i)
  geometry.setAttribute('normal', new T.BufferAttribute(normals, 3))
  geometry.setIndex(indices)
  const opposite = geometry.clone()
  opposite.index.array.reverse()
  const flipped = opposite.attributes.normal.array
  for (let i = 0; i < flipped.length; i++) flipped[i] *= -1
  return [opposite, geometry]
}

// Matching displacements on the two faces keep a fracture closed before it falls.
function splinter(parts, plane, caps) {
  caps[0].computeBoundingBox()
  const size = caps[0].boundingBox.getSize(new T.Vector3()).length()
  const depth = Math.min(0.32, size * 0.11)
  const p = new T.Vector3()
  for (const part of parts) {
    for (const { geometry, userData } of part.children) {
      if (userData.woodKind === 'leaves') continue
      const { position } = geometry.attributes
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i)
        const weight = Math.max(0, 1 - Math.abs(plane.distanceToPoint(p)) / (depth * 2))
        if (!weight) continue
        const grain = Math.sin(43 * p.x + 57 * p.z) * Math.cos(29 * p.z - 15 * p.x)
        p.addScaledVector(plane.normal, weight * depth * grain)
        position.setXYZ(i, p.x, p.y, p.z)
      }
      geometry.computeVertexNormals()
      geometry.boundingBox = geometry.boundingSphere = null
    }
  }
}

// The wood under the saw, plus anything alongside that the bar can't miss.
function underSaw(paths, at) {
  const rings = paths.map((path) => {
    const centre = path.reduce((sum, p) => sum.add(p), new T.Vector3()).divideScalar(path.length)
    return { path, centre, radius: Math.max(...path.map((p) => p.distanceTo(centre))) }
  })
  const main = at
    ? rings.reduce((a, b) =>
        a.centre.distanceTo(at) - a.radius <= b.centre.distanceTo(at) - b.radius ? a : b,
      )
    : rings.reduce((a, b) => (a.radius >= b.radius ? a : b))
  const reach = main.radius * 1.3
  return {
    at: main.centre,
    paths: rings
      .filter((ring) => ring === main || ring.centre.distanceTo(main.centre) + ring.radius < reach)
      .map((ring) => ring.path),
  }
}

// Returns the triangles of both halves per mesh, or null if the cut leaves them joined.
function splitNear(group, wood, plane, paths) {
  const chosen = new Set(paths.flat().map(pointKey))
  const clipped = wood.map((mesh) => clipMesh(mesh, plane, null, chosen))
  const corners = [],
    faces = [],
    rim = [],
    source = []
  const p = new T.Vector3()
  for (const [m, { sides, whole, read }] of clipped.entries()) {
    const triangles = []
    for (const [side, ids] of [...sides, whole].entries())
      for (let i = 0; i < ids.length; i += 3)
        triangles.push({ ids: [ids[i], ids[i + 1], ids[i + 2]], side: side < 2 ? side : -1 })
    // Vertices are numbered from the base of each branch to its tip.
    const first = ({ ids }) => Math.min(...ids)
    triangles.sort((a, b) => first(a) - first(b))
    for (const { ids, side } of triangles) {
      for (const id of ids) {
        read(p, id)
        corners.push(p.x, p.y, p.z)
        rim.push(side >= 0 && Math.abs(plane.distanceToPoint(p)) < 1e-5 && chosen.has(pointKey(p)))
      }
      faces.push(side)
      source.push([m, ids])
    }
  }
  const joined = attach(corners, faces, rim, (x, y, z) => plane.distanceToPoint(p.set(x, y, z)))
  if (!joined) return null
  for (const part of clipped) part.sides = [[], []]
  source.forEach(([m, ids], i) => clipped[m].sides[joined.sides[i]].push(...ids))
  if (![0, 1].every((side) => clipped.some(({ sides }) => sides[side].length))) return null
  for (const mesh of group.children) {
    if (woodKind(mesh) !== 'leaves') continue
    const { geometry } = mesh
    const cards = leafCards(geometry),
      { position } = geometry.attributes
    const owners = new Map(),
      sides = [[], []]
    const length = geometry.index?.count ?? position.count
    for (let i = 0; i < length; i += 3) {
      const ids = [i, i + 1, i + 2].map((j) => (geometry.index ? geometry.index.getX(j) : j))
      const card = cards.getX(ids[0])
      if (!owners.has(card)) {
        p.fromBufferAttribute(position, ids[0])
        owners.set(card, joined.leaf(p.x, p.y, p.z))
      }
      sides[owners.get(card)].push(...ids)
    }
    clipped.push({ mesh, sides, cuts: [] })
  }
  return clipped
}

/**
 * Split in group-local space. Returns [positive, negative] or null on a miss.
 * With `at`, only the wood at that point is cut and other branches stay attached to whichever
 * half they grow from. `true` cuts the thickest wood on the plane.
 */
export function splitWood(group, plane, fractured = false, at) {
  const local = plane.clone().normalize()
  const section = crossSection()
  const wood = group.children.filter((mesh) => woodKind(mesh) !== 'leaves')
  let clipped = wood.map((mesh) => clipMesh(mesh, local, section))
  let paths = section.contours(clipped)
  if (!paths.length || ![0, 1].every((side) => clipped.some(({ sides }) => sides[side].length)))
    return null

  const parts = [new T.Group(), new T.Group()]
  const near = at && underSaw(paths, at === true ? null : at)
  const halves = near && splitNear(group, wood, local, near.paths)
  if (halves) {
    clipped = halves
    paths = near.paths
    parts.at = near.at
  } else
    for (const mesh of group.children) {
      if (woodKind(mesh) === 'leaves') clipped.push(clipMesh(mesh, local))
    }
  for (const { mesh, sides, cuts } of clipped) {
    // Both sides inherit the same card identity even when a cut bisects a leaf.
    const cards = woodKind(mesh) === 'leaves' ? leafCards(mesh.geometry) : null
    sides.forEach((indices, side) => {
      if (!indices.length) return
      const geometry = geometryFor(mesh.geometry, cuts, indices, cards)
      parts[side].add(piece(mesh, geometry, mesh.material, woodKind(mesh)))
    })
  }
  const caps = endGrain(paths, local.normal)
  if (caps) {
    const previous = wood.find((mesh) => woodKind(mesh) === 'end' && mesh.material.vertexColors)
    const material =
      previous?.material ??
      new T.MeshStandardMaterial({
        name: 'End grain',
        vertexColors: true,
        roughness: 0.83,
      })
    caps.forEach((geometry, side) => parts[side].add(piece(wood[0], geometry, material, 'end')))
    if (fractured) {
      splinter(parts, local, caps)
      parts[0].userData.fallen = true
    }
  }
  return parts
}
