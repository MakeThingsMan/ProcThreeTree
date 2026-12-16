import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import { PerspectiveCamera } from 'three'
import { grassAssets, grassRows, grassStroke } from '../editor/grass-cover.js'
import { grassLayer, patchAtlas } from '../editor/scene-grass.js'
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
  assert.ok(grass.count > 80)
  assert.equal([...grassRows(grass)].length, grass.count)
  assert.deepEqual(grassStroke(scene, points, brush), grass)
  assert.notDeepEqual(grassStroke(scene, points, { ...brush, seed: 18 }), grass)
  assert.ok(grassStroke(scene, points, { ...brush, density: 24 }).count > grass.count * 2)
  history.run({ settings: { grass: [scene.grass, grass] } })
  assert.equal(grassStroke(scene, points, brush), grass)
  assert.equal(grassStroke(scene, points, { ...brush, erase: true }).count, 0)
  assert.deepEqual(readScene(packScene(scene)).grass, grass)
  history.undo()
  assert.equal(scene.grass.count, 0)
  history.redo()
  assert.deepEqual(scene.grass, grass)
  const file = packScene(scene)
  for (const row of [
    [0, 0, 'oak', 0, 1],
    [0, 0, 'meadow', 0, NaN],
  ])
    assert.throws(() => readScene({ ...file, grass: [row] }), /grass/)
  delete file.grass
  assert.equal(readScene(file).grass.count, 0)
  for (const layers of [
    [{ asset: 'meadow', seed: 1, density: 2, scale: 1, blocks: { '0,0': 'AAAA' } }],
    [{ asset: 'oak', seed: 1, density: 2, scale: 1, blocks: {} }],
    [{ asset: 'meadow', seed: 1, density: 2, scale: 1, blocks: { __proto__x: '' } }],
  ])
    assert.throws(() => readScene({ ...file, grass: { layers } }), /grass/)
})
test('a million plants save small, reopen and only draw what the camera needs', (t) => {
  const scene = newScene()
  const start = performance.now()
  for (let x = -100; x <= 100; x += 50)
    for (let z = -100; z <= 100; z += 50)
      scene.grass = grassStroke(scene, [{ x, z }], { ...brush, radius: 36, density: 24, falloff: 0 })
  const painted = performance.now()
  assert.ok(scene.grass.count > 1000000, String(scene.grass.count))
  const text = JSON.stringify(packScene(scene).grass)
  assert.ok(text.length < 600000, String(text.length))
  assert.equal(readScene(packScene(scene)).grass.count, scene.grass.count)
  const layer = grassLayer(new Group()),
    camera = new PerspectiveCamera(55, 1.6, 0.1, 500)
  camera.position.set(0, 1.7, 0)
  camera.updateMatrixWorld()
  layer.update(scene)
  const ready = performance.now()
  while (layer.draw(camera, 1000));
  const cards = layer.cards
  t.diagnostic(
    `${scene.grass.count} plants, paint ${(painted - start).toFixed()} ms, file ${text.length} bytes, build ${(performance.now() - ready).toFixed()} ms, ${cards} cards drawn`,
  )
  assert.ok(cards > 5000 && cards < 400000, String(cards))
  layer.dispose()
})
test('draft Michigan grass patches reopen with canonical names and unchanged placements', () => {
  const file = packScene(newScene())
  file.grass = [
    [1, -2, 'Little Bluestem (Michigan)', 137, 1.2],
    [0, 0, 'Little Bluestem', 431, 1],
  ]
  const scene = readScene(file)
  assert.deepEqual(scene.grass.loose, [[1, -2, 'Little Bluestem', 137, 1.2], file.grass[1]])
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
test('tiles follow local sculpt edits without touching distant ones', () => {
  const scene = newScene(),
    parent = new Group(),
    layer = grassLayer(parent)
  scene.grass = readScene({
    ...packScene(scene),
    grass: [
      [1, 1, 'meadow', 42, 1],
      [50, 50, 'meadow', 111, 1],
    ],
  }).grass
  const camera = new PerspectiveCamera(60, 1, 0.1, 500)
  camera.position.set(-20, 30, -20)
  camera.lookAt(20, 0, 20)
  camera.updateMatrixWorld()
  layer.update(scene)
  while (layer.draw(camera));
  const [near, far] = parent.children
  assert.equal(near.material, far.material)
  assert.ok(near.geometry.instanceCount >= 1)
  const i = 129 * 257 + 129
  scene.terrain = { ...scene.terrain, heights: scene.terrain.heights.slice() }
  scene.terrain.heights[i] = 2
  layer.update(scene, [i])
  while (layer.draw(camera));
  assert.ok(parent.children.includes(far))
  assert.ok(!parent.children.includes(near))
  const moved = parent.children.find((mesh) => mesh !== far)
  assert.ok(moved.geometry.attributes.place.getY(0) > 1.9)
  assert.equal(moved.material.alphaTest, 0.43)
  const baked = layer.bake()
  assert.equal(baked.children.length, 2)
  assert.equal(baked.children[0].geometry.index.count, 24)
  assert.ok(baked.children[0].geometry.attributes.position.getY(0) > 1.9)
  layer.dispose()
  assert.equal(parent.children.length, 0)
})
