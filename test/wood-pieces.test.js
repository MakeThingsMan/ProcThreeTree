import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { ThreeJSTreeGen, createMeshLOD } from '../src/index.js'
import { setLeafOpacity } from '../src/leaf-opacity.js'
import { harvest, pickWood, piece, saw, showAge, simulate } from '../editor/wood-pieces.js'
import { placePiece, readWood, restoreWood, saveWood } from '../editor/wood-session.js'

const up = new T.Vector3(0, 1, 0)
const tree = new ThreeJSTreeGen({ species: 'River Red Gum', seed: 42, resolution: 128 })
const material = tree.children[0].material

test('wood replay keeps cut lineage, deletion, pinning and nonuniform placement', () => {
  const session = {
    version: 1,
    cutout: true,
    scale: [1, 1, 1],
    rotation: [0, 0, 0],
    cuts: [],
    base: { kind: 'logs', count: 2, length: 2 },
    recipe: tree.recipe,
  }
  let item = harvest(tree, material, new T.Vector3(1, 1, 1), false, 2, 2)[1]
  item.index = 1
  for (const index of [2, 4]) {
    const axis = up.clone().applyQuaternion(item.quaternion)
    const halves = saw(item, item.position, axis, (plane, at) =>
      session.cuts.push({ index: item.index, plane, at }),
    )
    item = halves[0]
    item.index = index
  }
  item.fixed = true
  const data = JSON.parse(JSON.stringify(saveWood(session, [item], 12.5)))
  const saved = readWood(data, (recipe) => recipe)
  const placement = { scale: [2, 1, 3], rotation: [0, 0.7, 0] }
  const [restored] = restoreWood(saved, null, tree, material, placement)
  const vertex = (p) =>
    new T.Vector3()
      .fromBufferAttribute(p.group.children[0].geometry.attributes.position, 0)
      .applyQuaternion(p.quaternion)
      .add(p.position)
  const expected = vertex(item)
    .multiply(new T.Vector3(...placement.scale))
    .applyEuler(new T.Euler(...placement.rotation))
  assert.ok(vertex(restored).distanceTo(expected) < 1e-5)
  const updated = saveWood(session, [restored], 12.5, placement)
  const [local] = restoreWood(updated, null, tree, material, { scale: [1, 1, 1], rotation: [0, 0, 0] })
  assert.ok(vertex(local).distanceTo(vertex(item)) < 1e-5)
  assert.equal(restored.fixed, true)
  data.pieces[0].index = 2
  assert.throws(() => readWood(data, (recipe) => recipe), /Invalid wood/)
})

test('invisible leaves do not intercept move or rotate on wood behind the crown', () => {
  const leaf = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshStandardMaterial())
  leaf.userData.woodKind = 'leaves'
  const bark = new T.Mesh(new T.BoxGeometry(), material)
  bark.position.z = -2
  const stage = new T.Group().add(new T.Group().add(leaf), new T.Group().add(bark))
  stage.updateMatrixWorld()
  const ray = new T.Raycaster(new T.Vector3(0, 0.2, 2), new T.Vector3(0, 0, -1))
  for (const tool of ['translate', 'rotate']) {
    setLeafOpacity(leaf.material, 0)
    assert.equal(pickWood(ray, stage, tool).object, bark)
    setLeafOpacity(leaf.material, 0.35)
    assert.equal(pickWood(ray, stage, tool).object, leaf)
  }
  assert.equal(pickWood(ray, stage, 'saw').object, bark)
})

test('reharvest positions scaled and tilted sections above terrain before settling', () => {
  const ground = (x, z) => 2 + 0.3 * x + 0.1 * z
  const placement = { rotation: [0.8, 0, 0], scale: [2, 0.4, 2] }
  for (const sticks of [true, false]) {
    const items = harvest(tree, material, new T.Vector3(1, 1, 1), sticks, 2, 6, ground, (item) =>
      placePiece(item, placement),
    )
    for (const item of items)
      for (const point of item.supports) {
        const v = point.clone().applyQuaternion(item.quaternion).add(item.position)
        assert.ok(v.y >= ground(v.x, v.z))
      }
  }
})

test('harvested logs and sticks contact sculpted terrain without relying on other pieces', () => {
  const ground = (x, z) => 0.4 * Math.sin(x * 0.5) + 0.6 * Math.cos(z * 0.32)
  for (const sticks of [false, true]) {
    const pieces = harvest(tree, material, new T.Vector3(1, 1, 1), sticks, 2, 12, ground)
    const end = simulate(pieces, { ground }).at(-1)
    for (const [i, pose] of end.entries()) {
      const vertices = pieces[i].group.children[0].geometry.attributes.position
      const position = new T.Vector3(...pose.position)
      const rotation = new T.Quaternion(...pose.quaternion)
      const v = new T.Vector3()
      let gap = Infinity
      for (let j = 0; j < vertices.count; j++) {
        v.fromBufferAttribute(vertices, j).applyQuaternion(rotation).add(position)
        gap = Math.min(gap, v.y - ground(v.x, v.z))
      }
      assert.ok(gap < 0.01 && gap > -0.05, `piece ${i} clearance: ${gap} m`)
    }
  }
})

test('a broad gum crown tips off its stump, ages and replays from the original cut', (t) => {
  const model = createMeshLOD(tree, 0.25)
  for (const mesh of model.children) mesh.userData.woodKind = mesh.name === 'bark' ? 'bark' : 'leaves'
  const trunk = piece(model, 'Gum', true)
  const start = performance.now()
  const pieces = saw(trunk, new T.Vector3(0, 1, 0), up)
  const split = performance.now()
  const frames = simulate(pieces, { seed: 42 })
  t.diagnostic(
    `Gum cut ${(split - start).toFixed(1)} ms, 6s settling ${(performance.now() - split).toFixed(1)} ms`,
  )
  const [crown, stump] = pieces
  assert.equal(stump.fixed, true)
  assert.equal(crown.fixed, false)
  assert.deepEqual(frames.at(-1)[1], frames[0][1])
  assert.ok(frames.at(-1)[0].position[1] < crown.position.y * 0.85)
  assert.deepEqual(simulate(pieces, { seed: 42 }), frames)
  for (const item of pieces) {
    const aged = showAge(item, 50, 42)
    assert.ok(aged.children.some((m) => m.userData.woodKind === 'end'))
    assert.ok(aged.children.some((m) => m.userData.exposedTimber))
    assert.ok(!aged.children.some((m) => m.userData.woodKind === 'leaves'))
  }
  assert.ok(showAge(crown, 0, 42).children.some((m) => m.userData.woodKind === 'leaves'))
})

test('harvest uses real bark sections, both ends capped, and a second world-space cut preserves pose', () => {
  for (const sticks of [false, true]) {
    const pieces = harvest(tree, material, new T.Vector3(1, 1, 1), sticks, 1.5, 8)
    assert.ok(pieces.length > 1 && pieces.length <= 8)
    for (const item of pieces) {
      assert.equal(item.group.children[0].material, material)
      assert.equal(item.group.children.filter((m) => m.userData.woodKind === 'end').length, 2)
    }
    const item = pieces[1]
    item.position.set(15, 6, -8)
    const axis = up.clone().applyQuaternion(item.quaternion)
    const halves = saw(item, item.position, axis)
    assert.equal(halves.length, 2)
    for (const [i, half] of halves.entries()) {
      assert.ok(half.position.clone().sub(item.position).dot(axis) * (i === 0 ? 1 : -1) > 0)
      const cap = half.group.children.at(-1)
      const vertices = cap.geometry.attributes.position
      for (let j = 0; j < vertices.count; j++) {
        const v = new T.Vector3()
          .fromBufferAttribute(vertices, j)
          .applyQuaternion(half.quaternion)
          .add(half.position)
        assert.ok(Math.abs(v.sub(item.position).dot(axis)) < 1e-5)
      }
    }
  }
})
