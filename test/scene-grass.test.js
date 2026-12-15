import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import { grassAssets, grassLayer, grassStroke, patchAtlas } from '../editor/scene-grass.js'
import { newScene, packScene, readScene, sceneHistory } from '../editor/scene-document.js'
import { rules } from '../src/rules.js'
import { grassPresets } from '../src/ground.js'

const brush = { asset: 'meadow', radius: 2, seed: 37, density: 12, scale: 1, falloff: 0.25 }
const points = [
  { x: 0, z: 0 },
  { x: 1, z: 0 },
]
test('grass strokes are seed-stable, idempotent and undoable, with a validated round trip', () => {
  let scene = newScene()
  const history = sceneHistory((update) => {
    scene = update(scene)
  })
  const grass = grassStroke(scene, points, brush)
  assert.ok(grass.length > 80)
  assert.deepEqual(grassStroke(scene, points, brush), grass)
  assert.notDeepEqual(grassStroke(scene, points, { ...brush, seed: 18 }), grass)
  assert.ok(grassStroke(scene, points, { ...brush, density: 24 }).length > grass.length)
  history.run({ settings: { grass: [scene.grass, grass] } })
  assert.deepEqual(grassStroke(scene, points, brush), grass)
  assert.deepEqual(grassStroke(scene, points, { ...brush, erase: true }), [])
  assert.deepEqual(readScene(packScene(scene)).grass, grass)
  history.undo()
  assert.deepEqual(scene.grass, [])
  history.redo()
  assert.deepEqual(scene.grass, grass)
  const file = packScene(scene)
  for (const row of [
    [0, 0, 'oak', 0, 1],
    [129, 0, 'meadow', 0, 1],
    [0, 0, 'meadow', 0, NaN],
  ])
    assert.throws(() => readScene({ ...file, grass: [row] }), /grass/)
  delete file.grass
  assert.deepEqual(readScene(file).grass, [])
})
test('draft Michigan grass patches reopen with canonical names and unchanged placements', () => {
  const file = packScene(newScene())
  file.grass = [[1, -2, 'Little Bluestem (Michigan)', 137, 1.2], [0, 0, 'Little Bluestem', 431, 1]]
  const scene = readScene(file)
  assert.deepEqual(scene.grass, [[1, -2, 'Little Bluestem', 137, 1.2], file.grass[1]])
  assert.deepEqual(readScene(packScene(scene)).grass, scene.grass)
  assert.ok(!grassAssets.has('Little Bluestem (Michigan)'))
})
test('all grass profiles produce four populated cutouts with distance mips', () => {
  for (const id of grassAssets.keys()) {
    const map = patchAtlas(grassPresets[id] ?? rules({ species: id, detail: 'closeup' }), 256)
    assert.equal(map.mipmaps.length, 9)
    const { data, width } = map.image
    const counts = [0, 0, 0, 0]
    for (let i = 0; i < width * width; i++)
      if (data[4 * i + 3] > 110) counts[+(i % width >= width / 2) + 2 * (i >= (width * width) / 2)]++
    assert.ok(
      counts.every((c) => c > 25 && c < (width * width) / 4),
      id,
    )
    map.dispose()
  }
})
test('flat batches follow local sculpt edits without touching distant patches', () => {
  const scene = newScene(),
    parent = new Group(),
    layer = grassLayer(parent)
  scene.grass = [
    [0, 0, 'meadow', 42, 1],
    [54, 54, 'meadow', 111, 1],
  ]
  layer.update(scene)
  const [near, far] = parent.children
  assert.equal(near.geometry.index.count, 24)
  assert.equal(near.material, far.material)
  const i = 128 * 257 + 128
  scene.terrain = { ...scene.terrain, heights: scene.terrain.heights.slice() }
  scene.terrain.heights[i] = 2
  layer.update(scene, [i])
  assert.equal(parent.children[0], far)
  assert.ok(parent.children[1].geometry.attributes.position.getY(0) > 1.9)
  assert.equal(parent.children[1].material.alphaTest, 0.43)
  layer.dispose()
  assert.equal(parent.children.length, 0)
  layer.update(scene)
  assert.equal(parent.children.length, 2)
  assert.notEqual(parent.children[0].material, near.material)
  assert.equal(parent.children[0].material.map.image.width, 1024)
  layer.dispose()
})
