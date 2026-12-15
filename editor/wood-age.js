import { BufferAttribute, BufferGeometry, Color, Group, MathUtils } from 'three'
import { noiseSource } from '../src/noise.js'
import { random } from '../src/rules.js'

const firstDrop = 0.12
const lastDrop = 4.12

// A cut can leave any number of triangles in a card. Join by position and
// atlas coordinates so duplicated corners in triangle soup still shed together.
export function leafCards(geometry) {
  if (geometry.attributes.leafCard) return geometry.attributes.leafCard
  const { position, uv } = geometry.attributes
  const count = position.count
  const parent = new Uint32Array(count)
  function root(i) {
    while (i !== parent[i]) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }

  // Open addressing keeps the weld table compact for large crowns.
  const slots = new Uint32Array(2 * count + 1)
  const round = (x) => Math.round(x * 1e5)
  for (let i = 0; i < count; i++) {
    const x = round(position.getX(i))
    const y = round(position.getY(i))
    const z = round(position.getZ(i))
    const hash = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)
    let slot = (hash >>> 0) % slots.length
    while (slots[slot]) {
      const j = slots[slot] - 1
      if (
        x === round(position.getX(j)) &&
        y === round(position.getY(j)) &&
        z === round(position.getZ(j)) &&
        round(uv.getX(i)) === round(uv.getX(j)) &&
        round(uv.getY(i)) === round(uv.getY(j))
      )
        break
      slot = (slot + 1) % slots.length
    }
    if (!slots[slot]) slots[slot] = i + 1
    parent[i] = slots[slot] - 1
  }
  const indices = geometry.index?.array
  for (let i = 0; i < (indices?.length ?? count); i += 3) {
    const a = root(indices ? indices[i] : i)
    parent[root(indices ? indices[i + 1] : i + 1)] = a
    parent[root(indices ? indices[i + 2] : i + 2)] = a
  }
  const ids = new Float32Array(count)
  let next = 0
  for (let i = 0; i < count; i++) {
    const card = root(i)
    if (!ids[card]) ids[card] = ++next
    ids[i] = ids[card]
  }
  return new BufferAttribute(ids, 1)
}

// Compact the surviving triangles. Split bark edges reference additional
// vertices after the original buffer, shared between both sides of the cut.
function surface(source, faces, cuts = []) {
  const count = source.attributes.position.count
  const offsets = new Uint32Array(count + cuts.length)
  let size = 0
  for (const id of faces) if (!offsets[id]) offsets[id] = ++size
  const geometry = new BufferGeometry()
  const Index = size < 65535 ? Uint16Array : Uint32Array
  const indices = new Index(faces.length)
  for (let i = 0; i < faces.length; i++) indices[i] = offsets[faces[i]] - 1
  geometry.setIndex(new BufferAttribute(indices, 1))
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const input = source.attributes[name]
    if (!input) continue
    const width = input.itemSize
    const output = new BufferAttribute(new Float32Array(width * size), width)
    for (let i = 0; i < count; i++) {
      if (!offsets[i]) continue
      for (let k = 0; k < width; k++) output.setComponent(offsets[i] - 1, k, input.getComponent(i, k))
    }
    for (let i = 0; i < cuts.length; i++) {
      const { a, b, t } = cuts[i]
      const dst = offsets[count + i] - 1
      for (let k = 0; k < width; k++)
        output.setComponent(
          dst,
          k,
          MathUtils.lerp(input.getComponent(a, k), input.getComponent(b, k), t),
        )
    }
    geometry.setAttribute(name, output)
  }
  if (cuts.length) geometry.normalizeNormals()
  return geometry
}

function addMesh(group, source, geometry) {
  const mesh = source.clone(false)
  mesh.geometry = geometry
  mesh.material = source.material.clone()
  group.add(mesh)
  return mesh
}

function ageLeaves(group, mesh, years, seed) {
  if (years >= lastDrop) return
  const source = mesh.geometry
  const cards = leafCards(source)
  const indices = source.index?.array
  const kept = []
  for (let i = 0; i < (indices?.length ?? cards.count); i += 3) {
    const id = cards.getX(indices ? indices[i] : i)
    const lifetime = MathUtils.lerp(firstDrop, lastDrop, random(seed ^ Math.imul(id, 0x9e3779b1))() ** 4)
    if (lifetime <= years) continue
    if (indices) kept.push(indices[i], indices[i + 1], indices[i + 2])
    else kept.push(i, i + 1, i + 2)
  }
  if (!kept.length) return
  const { material, geometry } = addMesh(group, mesh, surface(source, kept))
  const dry = MathUtils.smoothstep(years, 0, 0.4)
  // The leaf atlas supplies the green albedo and cutout. Attenuate its
  // green channel as chlorophyll is lost, retaining the veins and alpha.
  const straw = material.map ? new Color(1, 0.19, 0.09) : new Color(0xb07b3d)
  material.color.lerp(straw, dry)
  material.roughness = MathUtils.lerp(material.roughness, 1, dry)
  const { color } = geometry.attributes
  if (material.vertexColors && color) {
    const tint = new Color()
    const gray = new Color()
    for (let i = 0; i < color.count; i++) {
      tint.fromBufferAttribute(color, i)
      const shade = tint.r * 0.3 + tint.g * 0.6 + tint.b * 0.1
      tint.lerp(gray.setScalar(shade), dry)
      color.setXYZ(i, tint.r, tint.g, tint.b)
    }
  }
}

// TreeGen wraps U around a branch and advances V along its length. Long
// bands with a finer, wandering edge give each patch a fixed year of loss.
function peelYear(noise, u, v) {
  const drift = 0.065 * (noise(u, v / 11, 3, 15) - 0.5)
  const band = noise(u + drift, v / 17, 5, 10)
  const fringe = noise(u + drift, v / 11, 13, 22)
  return 0.5 + 36 * (0.74 * band + 0.26 * fringe) ** 2
}

function splitBark(source, noise, years) {
  const { uv } = source.attributes
  const time = new Float32Array(uv.count)
  for (let i = 0; i < uv.count; i++) time[i] = peelYear(noise, uv.getX(i), uv.getY(i)) - years

  const bark = []
  const timber = []
  const cuts = []
  const edges = new Map()
  function crossing(a, b) {
    if (time[a] === 0) return a
    if (time[b] === 0) return b
    if (a > b) return crossing(b, a)
    const key = a * uv.count + b
    if (edges.has(key)) return edges.get(key)
    const id = uv.count + cuts.length
    cuts.push({ a, b, t: time[a] / (time[a] - time[b]) })
    edges.set(key, id)
    return id
  }

  // Rotate the triangle so that A lies alone on one side of the contour.
  // Both materials use the same intersections, with no holes or overlap.
  function split(a, b, c) {
    const lone = time[a] > 0 ? bark : timber
    const pair = time[a] > 0 ? timber : bark
    const ab = crossing(a, b)
    const ac = crossing(a, c)
    if (a !== ab && a !== ac) lone.push(a, ab, ac)
    if (ab !== b) pair.push(ab, b, c)
    if (ac !== c && ac !== ab) pair.push(ab, c, ac)
  }
  const indices = source.index?.array
  for (let i = 0; i < (indices?.length ?? uv.count); i += 3) {
    const a = indices ? indices[i] : i
    const b = indices ? indices[i + 1] : i + 1
    const c = indices ? indices[i + 2] : i + 2
    const x = time[a] > 0
    const y = time[b] > 0
    const z = time[c] > 0
    if (x === y && y === z) (x ? bark : timber).push(a, b, c)
    else if (y === z) split(a, b, c)
    else if (x === z) split(b, c, a)
    else split(c, a, b)
  }
  return { bark, timber, cuts }
}

function weatherTimber(mesh, years, noise) {
  mesh.name = 'Exposed timber'
  mesh.userData.exposedTimber = true
  const { geometry, material } = mesh
  material.name = mesh.name
  material.map = null
  material.roughnessMap = material.metalnessMap = null
  material.roughness = 0.94
  material.metalness = 0
  material.normalScale.multiplyScalar(0.16)
  material.color.set(0xffffff)
  const { uv, color } = geometry.attributes
  const tint = new BufferAttribute(new Float32Array(3 * uv.count), 3)
  const fresh = new Color(0xc99a62)
  const silver = new Color(0xaba99e)
  const wood = new Color()
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    const exposure = Math.max(0, years - peelYear(noise, u, v))
    const grain = noise(u, v / 13, 31, 16)
    const shade = color && material.vertexColors ? MathUtils.clamp(color.getY(i), 0.45, 1.15) : 1
    wood.copy(fresh).lerp(silver, 1 - Math.exp(-exposure / 6))
    wood.multiplyScalar(shade * (0.62 + 0.55 * grain))
    tint.setXYZ(i, wood.r, wood.g, wood.b)
  }
  geometry.setAttribute('color', tint)
  material.vertexColors = true
}

function ageBark(group, mesh, years, noise) {
  const { bark, timber, cuts } = splitBark(mesh.geometry, noise, years)
  if (bark.length) {
    const { material } = addMesh(group, mesh, surface(mesh.geometry, bark, cuts))
    const weather = 1 - Math.exp(-years / 7)
    material.color.multiply(new Color().lerp(new Color(0xbeb9b1), weather))
    material.roughness = MathUtils.lerp(material.roughness, 1, weather)
    material.normalScale.multiplyScalar(1 - 0.45 * weather)
  }
  if (timber.length) {
    const exposed = addMesh(group, mesh, surface(mesh.geometry, timber, cuts))
    weatherTimber(exposed, years, noise)
  }
}

/** Always age the original, tree-local group. Each result owns its meshes,
 * geometries and materials. Keep source textures alive until all users finish. */
export function ageWood(group, years = 0, seed = 0, damage) {
  const result = new Group()
  const age = MathUtils.clamp(Number(years) || 0, 0, 50)
  const leaves = damage ? Math.max(age, 5 * damage.fire, 1.1 * damage.lightning, 2 * damage.decay) : age
  const bark = damage ? Math.max(age, damage.decay * 14) : age
  let noise
  for (const mesh of group.children) {
    const kind = mesh.userData.woodKind
    if (leaves && kind === 'leaves') ageLeaves(result, mesh, leaves, seed)
    else if (bark && kind === 'bark') {
      noise ??= noiseSource(seed | 0).noise
      ageBark(result, mesh, bark, noise)
    } else {
      const geometry = mesh.geometry.clone()
      geometry.userData = structuredClone(mesh.geometry.userData)
      if (kind === 'end' && damage?.fire && geometry.attributes.burnUV)
        geometry.setAttribute('uv', geometry.attributes.burnUV)
      addMesh(result, mesh, geometry)
    }
  }
  return result
}
