import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ageWood } from '../editor/wood-age.js'
import { splitWood } from '../editor/wood-cut.js'

function part(kind, geometry, options = {}) {
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial(options))
  mesh.userData.woodKind = kind
  mesh.castShadow = true
  return mesh
}

// Mix triangles, quads and clipped pentagons with a shared atlas tile.
function leaves() {
  const geometry = new T.BufferGeometry()
  const positions = []
  const uvs = []
  const indices = []
  for (let card = 0; card < 120; card++) {
    const start = positions.length / 3
    const corners = 3 + (card % 3)
    for (let i = 0; i < corners; i++) {
      const a = (2 * Math.PI * i) / corners
      const u = 0.5 + 0.4 * Math.cos(a)
      const v = 0.5 + 0.4 * Math.sin(a)
      positions.push(card + u, v, 0)
      uvs.push(u, v)
      if (i >= 2) indices.push(start, start + i - 1, start + i)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function cards(group) {
  if (!group.children.length) return []
  const { index, attributes } = group.children[0].geometry
  const counts = new Map()
  for (const i of index.array) {
    const card = Math.floor(attributes.position.getX(i))
    counts.set(card, (counts.get(card) ?? 0) + 1)
  }
  for (const [id, count] of counts) assert.equal(count, 3 * (1 + (id % 3)))
  return [...counts.keys()]
}

test('seeded shedding removes whole cut cards in the same order for indexed and expanded geometry', () => {
  const geometry = leaves()
  const map = new T.Texture()
  const source = (g) => new T.Group().add(part('leaves', g, { map, alphaTest: 0.43 }))
  const indexed = source(geometry)
  const expanded = source(geometry.toNonIndexed())
  let previous = cards(indexed)
  for (const age of [0.4, 1, 2, 3, 5]) {
    const aged = ageWood(indexed, age, 42)
    const remaining = cards(aged)
    assert.deepEqual(remaining, cards(ageWood(expanded, age, 42)))
    assert.ok(remaining.length < previous.length)
    assert.ok(remaining.every((id) => previous.includes(id)))
    previous = remaining
  }
  assert.equal(previous.length, 0)
  const dry = ageWood(indexed, 1, 42)
  const { material } = dry.children[0]
  assert.equal(material.map, map)
  assert.equal(material.alphaTest, 0.43)
  assert.ok(material.color.r > material.color.g && material.color.g > material.color.b)
  assert.notDeepEqual(cards(dry), cards(ageWood(indexed, 1, 43)))
  assert.equal(cards(indexed).length, 120)
  assert.equal(indexed.children[0].material.color.getHex(), 0xffffff)
})

test('repeated cuts preserve shedding even when leaf cards are clipped and reordered', () => {
  const source = new T.Group().add(
    part('leaves', leaves()),
    part('bark', new T.BoxGeometry(120, 2, 2).translate(60, 0, 0)),
  )
  function remaining(pieces, years) {
    const ids = new Set()
    for (const piece of pieces) {
      const leaf = ageWood(piece, years, 42).children.find((m) => m.userData.woodKind === 'leaves')
      if (!leaf) continue
      const p = leaf.geometry.attributes.position
      for (let i = 0; i < p.count; i++) ids.add(Math.floor(p.getX(i)))
    }
    return ids
  }
  const cut = (group, x) => splitWood(group, new T.Plane(new T.Vector3(1, 0, 0), -x))
  const [right, left] = cut(source, 39.5)
  const pieces = [left, ...cut(right, 80.5)]
  for (const years of [0.3, 1, 2]) {
    assert.deepEqual(remaining(pieces, years), remaining([source], years))
  }
})

test('fresh meshes and end grain are detached copies in tree-local coordinates with borrowed maps', () => {
  const map = new T.Texture()
  const source = new T.Group().add(
    part('bark', new T.CylinderGeometry(), { map }),
    part('leaves', leaves(), { map }),
    part('end', new T.CircleGeometry().toNonIndexed(), { map }),
  )
  source.position.set(2, 4, 7)
  const end = source.children[2]
  end.geometry.userData.rings = [1, 2, 3]
  for (const age of [-1, 0, 50]) {
    const result = ageWood(source, age, 17)
    assert.ok(result.isGroup && result !== source)
    assert.deepEqual(result.position.toArray(), [0, 0, 0])
    if (age <= 0) assert.equal(result.children.length, 3)
    for (const mesh of result.children) {
      const original = source.children.find((m) => m.userData.woodKind === mesh.userData.woodKind)
      assert.ok(mesh.isMesh && mesh.castShadow && mesh.material.isMeshStandardMaterial)
      assert.notEqual(mesh, original)
      assert.notEqual(mesh.material, original.material)
      assert.notEqual(mesh.geometry, original.geometry)
      assert.notEqual(mesh.userData, original.userData)
      if (age > 0 && mesh.userData.woodKind !== 'end') continue
      assert.equal(mesh.material.map, map)
      for (const [name, attr] of Object.entries(original.geometry.attributes)) {
        const copy = mesh.geometry.attributes[name]
        assert.notEqual(copy.array, attr.array)
        assert.deepEqual(copy.array, attr.array)
      }
    }
    const cap = result.children.at(-1)
    assert.equal(cap.userData.woodKind, 'end')
    cap.geometry.userData.rings.pop()
    assert.deepEqual(end.geometry.userData.rings, [1, 2, 3])
  }
})

function area(mesh) {
  const { attributes, index } = mesh.geometry
  const triangle = new T.Triangle()
  let total = 0
  for (let i = 0; i < index.count; i += 3) {
    triangle.setFromAttributeAndIndices(
      attributes.position,
      index.getX(i),
      index.getX(i + 1),
      index.getX(i + 2),
    )
    total += triangle.getArea()
  }
  return total
}

test('longitudinal peeling follows local UVs, conserves area and weathers fresh timber to silver', () => {
  const log = new T.CylinderGeometry(1, 1, 8, 40, 16, true).rotateZ(Math.PI / 2)
  const color = new T.Float32BufferAttribute(
    new Float32Array(log.attributes.position.count * 3).fill(0.8),
    3,
  )
  log.setAttribute('color', color)
  const map = new T.Texture()
  const bark = part('bark', log, { map, vertexColors: true, normalMap: map })
  const source = new T.Group().add(bark)
  const total = area(bark)
  let previous = 0
  for (const age of [3, 9, 15, 50]) {
    const result = ageWood(source, age, 5)
    const exposed = result.children.find((m) => m.userData.exposedTimber)
    assert.ok(exposed.material.vertexColors)
    assert.equal(exposed.material.map, null)
    assert.equal(exposed.material.normalMap, map)
    assert.ok(exposed.material.normalScale.x < bark.material.normalScale.x)
    const stripped = area(exposed)
    assert.ok(stripped > previous)
    const sum = result.children.reduce((sum, mesh) => sum + area(mesh), 0)
    assert.ok(Math.abs(total - sum) < 1e-5)
    previous = stripped
    const { color } = exposed.geometry.attributes
    let warmth = 0
    for (let i = 0; i < color.count; i++) warmth += color.getX(i) - color.getZ(i)
    if (age === 3) assert.ok(warmth / color.count > 0.2)
    if (age === 50) assert.ok(warmth / color.count < 0.1)
  }
  const split = (g, seed) => ageWood(new T.Group().add(part('bark', g)), 9, seed).children[0]
  const indexed = split(log, 5)
  assert.ok(Math.abs(area(indexed) - area(split(log.toNonIndexed(), 5))) < 1e-5)
  const upright = split(log.clone().rotateZ(-Math.PI / 2), 5)
  assert.deepEqual(indexed.geometry.index.array, upright.geometry.index.array)
  assert.deepEqual(indexed.geometry.attributes.uv.array, upright.geometry.attributes.uv.array)
  assert.notDeepEqual(indexed.geometry.index.array, split(log, 6).geometry.index.array)
  assert.equal(bark.material.map, map)
  assert.equal(bark.material.normalScale.x, 1)
  assert.ok(color.array.every((value) => value === Math.fround(0.8)))
})

test('static wood round-trips through binary glTF with one standard material per mesh', async () => {
  globalThis.FileReader ??= class {
    async readAsArrayBuffer(blob) {
      this.result = await blob.arrayBuffer()
      this.onloadend()
    }
  }
  const source = new T.Group().add(
    part('bark', new T.CylinderGeometry(1, 1, 4, 32, 5, true)),
    part('leaves', leaves()),
    part('end', new T.CircleGeometry()),
  )
  const aged = ageWood(source, 3, 5)
  assert.equal(aged.children.length, 4)
  const glb = await new GLTFExporter().parseAsync(aged, { binary: true })
  const { scene } = await new GLTFLoader().parseAsync(glb, '')
  const meshes = scene.children[0].children
  assert.equal(meshes.length, aged.children.length)
  for (const mesh of meshes) {
    assert.ok(mesh.material.isMeshStandardMaterial)
    const { attributes, index } = mesh.geometry
    assert.ok(index.count && index.count % 3 === 0)
    assert.ok(index.array.every((id) => id < attributes.position.count))
    for (const attr of Object.values(attributes)) {
      assert.equal(attr.count, attributes.position.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
  }
})
