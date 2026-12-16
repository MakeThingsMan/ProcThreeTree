import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { ThreeJSTreeGen, createMeshLOD } from '../src/index.js'
import { piece, saw, simulate } from '../editor/wood-pieces.js'

const up = new T.Vector3(0, 1, 0)

function standing(species, seed = 42) {
  const tree = new ThreeJSTreeGen({ species, seed, resolution: 128 })
  const model = createMeshLOD(tree, 0.25)
  for (const mesh of model.children) mesh.userData.woodKind = mesh.name === 'bark' ? 'bark' : 'leaves'
  return piece(model, species, true)
}

test('a trunk cut leaves hanging branches and their leaves on the crown', () => {
  const [crown, stump] = saw(standing('Weeping Willow'), new T.Vector3(0, 2.2, 0), up)
  assert.equal(stump.fixed, true)
  assert.ok(!stump.group.children.some((m) => m.userData.woodKind === 'leaves'))
  const ends = crown.group.children.filter((m) => m.userData.woodKind === 'end')
  assert.equal(ends.length, 1)
  ends[0].geometry.computeBoundingSphere()
  assert.ok(ends[0].geometry.boundingSphere.radius < 1, 'only the trunk is cut')
  const box = new T.Box3().setFromObject(crown.group, true)
  assert.ok(box.min.y + crown.position.y < 2, 'twigs still hang below the cut')
})

test('felled crowns end up on the ground, in the direction of the saw', () => {
  for (const species of ['Weeping Willow', 'English Oak', 'Scots Pine'])
    for (const height of [1, 2.2]) {
      const parts = saw(standing(species), new T.Vector3(0, height, 0), up)
      parts[0].fall = [1, 0, 0]
      const frames = simulate(parts)
      const [{ position, quaternion }] = frames.at(-1)
      const axis = up.clone().applyQuaternion(new T.Quaternion(...quaternion))
      assert.ok(Math.abs(axis.y) < 0.35, `${species} cut at ${height} m leans ${axis.y}`)
      assert.ok(position[1] < parts[0].position.y * 0.35)
      assert.ok(frames[30][0].position[0] > 3, 'falls the way the saw was pushed')
    }
})

test('a piece cut in the air keeps moving', () => {
  const parts = saw(standing('Scots Pine'), new T.Vector3(0, 1, 0), up)
  parts[0].motion = { velocity: [3, 4, 0], spin: [0, 0, 0] }
  const frames = simulate(parts, { seconds: 0.1 })
  assert.ok(frames[3][0].position[0] - frames[0][0].position[0] > 0.2)
  assert.ok(frames[3][0].position[1] > frames[0][0].position[1])
})
