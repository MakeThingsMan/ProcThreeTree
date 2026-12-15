import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { ThreeJSTreeGen } from '../src/index.js'
import { splitWood } from '../editor/wood-cut.js'

const horizontal = new T.Plane(new T.Vector3(0, 1, 0), 0)
const vertical = new T.Plane(new T.Vector3(1, 0, 0), 0)

function mesh(geometry, kind = 'bark') {
  const result = new T.Mesh(geometry, new T.MeshStandardMaterial())
  result.userData.woodKind = kind
  return result
}

function near(value, expected) {
  assert.ok(Math.abs(value - expected) < 1e-5, `${value} != ${expected}`)
}

function area(mesh, outward) {
  const {
    attributes: { position },
    index,
  } = mesh.geometry
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  let total = 0
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    a.fromBufferAttribute(position, index ? index.getX(i) : i)
    b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1)
    c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2)
    const cross = b.sub(a).cross(c.sub(a))
    assert.ok(cross.lengthSq() > 0)
    if (outward) assert.ok(cross.dot(outward) > 0)
    total += cross.length() / 2
  }
  return total
}

function checkParts(parts, plane) {
  assert.equal(parts.length, 2)
  for (const [side, group] of parts.entries()) {
    const sign = side === 0 ? 1 : -1
    group.updateMatrixWorld()
    assert.ok(group.isGroup && group.matrix.equals(new T.Matrix4()))
    for (const child of group.children) {
      assert.ok(child.isMesh && child.matrix.equals(new T.Matrix4()))
      assert.ok(child.material.isMeshStandardMaterial)
      assert.deepEqual(child.geometry.groups, [])
      const { position, normal, uv } = child.geometry.attributes
      assert.equal(position.count, normal.count)
      assert.equal(position.count, uv.count)
      const point = new T.Vector3()
      for (let i = 0; i < position.count; i++) {
        assert.ok(sign * plane.distanceToPoint(point.fromBufferAttribute(position, i)) >= -1e-5)
      }
      for (const attr of Object.values(child.geometry.attributes))
        assert.ok(attr.array.every(Number.isFinite))
      assert.ok(area(child) > 0)
    }
    const cap = group.children.at(-1)
    assert.equal(cap.userData.woodKind, 'end')
    assert.ok(cap.material.vertexColors)
    const { position, normal, uv, color } = cap.geometry.attributes
    const outward = plane.normal.clone().multiplyScalar(-sign)
    const point = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      near(plane.distanceToPoint(point.fromBufferAttribute(position, i)), 0)
      near(point.fromBufferAttribute(normal, i).dot(outward), 1)
      assert.ok(color.getX(i) > color.getY(i) && color.getY(i) > color.getZ(i))
    }
    assert.ok(uv.array.every((x) => x >= 0 && x <= 1))
    assert.ok(area(cap, outward) > 0)
  }
}

test('misses, grazing contacts, separated wood and leaf-only intersections return null', () => {
  const leaves = mesh(new T.PlaneGeometry(2, 4), 'leaves')
  const input = new T.Group().add(leaves)
  assert.equal(splitWood(input, horizontal), null)
  input.add(mesh(new T.BoxGeometry().translate(0, 1, 0)), mesh(new T.BoxGeometry().translate(0, -1, 0)))
  for (const height of [0, 0.5, 1.5, 3]) {
    assert.equal(splitWood(input, new T.Plane(horizontal.normal, -height)), null)
  }
})

test('an oblique plane through vertices drops zero-area faces and keeps both halves closed', () => {
  const box = new T.BoxGeometry(2, 2, 2)
  box.setIndex([...box.index.array, 0, 0, 1])
  const plane = new T.Plane(new T.Vector3(1, 1, 1), -1).normalize()
  const parts = splitWood(new T.Group().add(mesh(box)), plane)
  checkParts(parts, plane)
  for (const part of parts) {
    near(area(part.children.at(-1)), 2 * Math.sqrt(3))
    const edges = new Map()
    for (const { geometry } of part.children) {
      const positions = geometry.attributes.position
      const index = geometry.index.array
      const points = Array.from({ length: positions.count }, (_, i) =>
        new T.Vector3().fromBufferAttribute(positions, i).toArray().join(','),
      )
      for (let i = 0; i < index.length; i++) {
        const a = points[index[i]]
        const b = points[index[i % 3 === 2 ? i - 2 : i + 1]]
        const key = [a, b].sort().join(':')
        edges.set(key, (edges.get(key) ?? 0) + 1)
      }
    }
    for (const count of edges.values()) assert.equal(count, 2)
  }
})

test('a cut along an existing ring welds the UV seam and a second cut spans the previous end', () => {
  const trunk = mesh(new T.CylinderGeometry(1, 1, 2, 16, 2))
  const input = new T.Group().add(trunk)
  input.position.set(8, -3, 4)
  input.rotation.z = 1
  input.updateMatrixWorld()
  const original = trunk.geometry.clone()
  const parts = splitWood(input, horizontal)
  checkParts(parts, horizontal)
  const disc = 8 * Math.sin(Math.PI / 8)
  for (const part of parts) {
    const [bark, end] = part.children
    assert.equal(bark.material, trunk.material)
    assert.equal(bark.userData.woodKind, 'bark')
    assert.equal(bark.geometry.attributes.color, undefined)
    near(area(end), disc)
    assert.equal(splitWood(part, horizontal), null)
    const red = end.geometry.attributes.color
    assert.ok(new Set(Array.from({ length: red.count }, (_, i) => red.getX(i))).size > 4)
  }
  const quarters = splitWood(parts[0], vertical)
  checkParts(quarters, vertical)
  for (const part of quarters) {
    const [bark, oldEnd, newEnd] = part.children
    assert.equal(bark.material, trunk.material)
    assert.equal(oldEnd.material, parts[0].children[1].material)
    near(area(oldEnd), disc / 2)
    near(area(newEnd), 2)
  }
  assert.equal(trunk.parent, input)
  assert.deepEqual(trunk.geometry.index.array, original.index.array)
  assert.deepEqual(trunk.geometry.attributes.position.array, original.attributes.position.array)
  assert.deepEqual(trunk.geometry.groups, original.groups)
})

test('nonindexed cards interpolate UVs, normals and normalized colors without adding grain', () => {
  const card = new T.PlaneGeometry(2, 2).toNonIndexed()
  const { position, normal } = card.attributes
  const color = new T.Uint8BufferAttribute(new Uint8Array(position.count * 4), 4, true)
  for (let i = 0; i < position.count; i++) {
    const top = position.getY(i) > 0
    normal.setXYZ(i, top ? 1 : 0, top ? 0 : 1, 0)
    color.setXYZW(i, top ? 1 : 0, 0, top ? 0 : 1, 1)
  }
  card.setAttribute('color', color)
  const leaves = mesh(card, 'leaves')
  const input = new T.Group().add(mesh(new T.BoxGeometry().toNonIndexed()), leaves)
  const parts = splitWood(input, horizontal)
  checkParts(parts, horizontal)
  for (const part of parts) {
    const [, leaf, cap] = part.children
    near(area(cap), 1)
    near(area(leaf), 2)
    assert.equal(leaf.material, leaves.material)
    assert.equal(leaf.userData.woodKind, 'leaves')
    const { position, color, normal, uv } = leaf.geometry.attributes
    let edge = 0
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) !== 0) continue
      edge++
      near(uv.getX(i), (position.getX(i) + 1) / 2)
      near(uv.getY(i), 0.5)
      near(normal.getX(i), Math.SQRT1_2)
      near(normal.getY(i), Math.SQRT1_2)
      near(color.getX(i), 0.5)
      near(color.getZ(i), 0.5)
      near(color.getW(i), 1)
    }
    assert.ok(edge >= 3)
  }
})

test('lengthwise cuts close two open tubes independently, including a nonindexed one', () => {
  const tube = new T.CylinderGeometry(1, 1, 3, 12, 3, true)
  const input = new T.Group().add(
    mesh(tube.clone().translate(0, 0, -3)),
    mesh(tube.toNonIndexed().translate(0, 0, 3)),
  )
  const parts = splitWood(input, vertical)
  checkParts(parts, vertical)
  for (const part of parts) near(area(part.children.at(-1)), 12)
})

test('concave wood sections retain the notch', () => {
  const shape = new T.Shape(
    [
      [0, 0],
      [3, 0],
      [3, 1],
      [1, 1],
      [1, 3],
      [0, 3],
    ].map(([x, y]) => new T.Vector2(x, y)),
  )
  const solid = new T.ExtrudeGeometry(shape, { depth: 2, bevelEnabled: false })
  const plane = new T.Plane(new T.Vector3(0, 0, 1), -1)
  const parts = splitWood(new T.Group().add(mesh(solid)), plane)
  checkParts(parts, plane)
  for (const part of parts) near(area(part.children.at(-1)), 5)
})

test('an oblique cut through a real ThreeJSTreeGen preserves bark and foliage shader inputs', () => {
  const tree = new ThreeJSTreeGen({
    species: 'English Oak',
    seed: 42,
    branches: 6,
    forks: 3,
    resolution: 128,
  })
  const plane = new T.Plane(new T.Vector3(0.25, 1, 0.1).normalize(), -tree.parameters.height * 0.6)
  const original = plane.clone()
  const parts = splitWood(tree, plane)
  checkParts(parts, plane)
  assert.ok(plane.equals(original))
  for (const part of parts) {
    const [bark, leaves] = part.children
    assert.equal(bark.material, tree.children[0].material)
    assert.equal(leaves.material, tree.children[1].material)
    assert.equal(bark.userData.woodKind, 'bark')
    assert.equal(leaves.userData.woodKind, 'leaves')
    assert.ok(bark.geometry.attributes.joint && bark.geometry.attributes.youngSkin)
    assert.ok(leaves.geometry.attributes.wind)
    assert.equal(splitWood(part, plane), null)
  }
  assert.equal(tree.children[0].userData.woodKind, undefined)
  tree.dispose()
})
