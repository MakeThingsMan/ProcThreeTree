import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { readCamera, readQuality } from '../editor/scene-play.js'
import { playCamera } from '../editor/scene-play-settings.js'
import { createForestModel } from '../src/forest/model.js'
import { assembleForest } from '../src/forest/render.js'
import { modelInstances } from '../editor/scene-models.js'
import { createRuntime } from '../editor/scene-blueprints-runtime.js'
import { readWind, windFields } from '../editor/scene-wind.js'

test('Blueprint ticks move and reveal all instanced parts of a tree without moving its neighbour', () => {
  const tree = new T.Group().add(new T.Mesh(), new T.Mesh())
  const batches = modelInstances(new T.Scene())
  const item = { id: 'oak', position: [1, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }
  const entities = [item, { ...item, id: 'other', hidden: true, blueprintId: 'move' }]
  const runtime = createRuntime({
    entities,
    blueprints: [
      {
        id: 'move',
        name: 'Move',
        nodes: [
          { id: 'tick', type: 'tick', x: 0, y: 0, next: { then: 'shift' } },
          { id: 'shift', type: 'addTransform', x: 100, y: 0, next: { then: 'toggle' } },
          { id: 'toggle', type: 'toggleVisible', x: 200, y: 0 },
        ],
      },
    ],
  })
  batches.batch(tree, entities, true)
  assert.equal(batches.group.children.length, 2)
  const matrix = new T.Matrix4()
  for (let i = 1; i <= 2; i++) {
    runtime.tick(i, 0.1)
    batches.sync()
    for (const mesh of batches.group.children) {
      mesh.getMatrixAt(0, matrix)
      assert.equal(matrix.elements[12], 1)
      mesh.getMatrixAt(1, matrix)
      assert.equal(matrix.elements[12], i + 1)
      assert.equal(matrix.determinant(), i % 2)
    }
  }
  runtime.dispose()
  batches.clear()
})

test('Wind fields respect visible order, scale, yaw and the shader limit', () => {
  const zone = {
    kind: 'wind',
    position: [1, 2, 3],
    scale: [2, 2, 2],
    rotation: [0, Math.PI / 2, 0],
    wind: readWind({ mode: 'sphere', radius: 3 }),
  }
  const fields = windFields([
    { ...zone, hidden: true },
    zone,
    ...Array(9).fill({ ...zone, wind: readWind() }),
  ])
  assert.equal(fields.length, 8)
  assert.deepEqual(fields[0].slice(0, 4), [1, 2, 3, 6])
  assert.equal(fields[0][5], -0.5)
  assert.equal(fields[1][3], 0)
  assert.throws(() => readWind({ strength: NaN }), /wind/)
})

test('quality defaults and partial overrides are portable, with bounded forest budgets', () => {
  const medium = { preset: 'Medium', detail: 0.12, resolution: 256, nearBudget: 80, shadows: 2048 }
  assert.deepEqual(readQuality(), medium)
  assert.deepEqual(readQuality({ nearBudget: 0, shadows: 0, extra: 'ignore' }), {
    ...medium,
    nearBudget: 0,
    shadows: 0,
  })
  const levels = ['Mobile', 'Low', 'Medium', 'High', 'Epic'].map((preset) => readQuality({ preset }))
  for (const [index, level] of levels.entries()) {
    assert.deepEqual(readQuality(JSON.parse(JSON.stringify(level))), level)
    if (index) {
      assert.ok(level.detail > levels[index - 1].detail)
      assert.ok(level.resolution >= levels[index - 1].resolution)
      assert.ok(level.nearBudget > levels[index - 1].nearBudget)
      assert.ok(level.shadows >= levels[index - 1].shadows)
    }
  }
  for (const invalid of [
    null,
    [],
    'Mobile',
    { preset: '__proto__' },
    { preset: ['Low'] },
    { detail: NaN },
    { detail: 0 },
    { detail: 1.001 },
    { resolution: '128' },
    { resolution: 8192 },
    { nearBudget: -1 },
    { nearBudget: 2.5 },
    { nearBudget: 513 },
    { shadows: false },
    { shadows: 3000 },
  ])
    assert.throws(() => readQuality(invalid))
})

test('quality profiles change real tree meshes, textures and distance LOD', () => {
  const recipe = { species: 'English Oak', branches: 6, forks: 2 }
  const profile = readQuality({ preset: 'Mobile' })
  const mobile = createForestModel(recipe, { ...profile, meshlets: false })
  const medium = createForestModel(recipe, { ...readQuality(), meshlets: false })
  const triangles = (model) => model.children.reduce((n, part) => n + part.geometry.index.count / 3, 0)
  assert.ok(triangles(mobile) < triangles(medium))
  assert.equal(mobile.children[0].material.map.image.width, 128)
  assert.equal(medium.children[0].material.map.image.width, 256)
  const atlas = {
    center: new T.Vector3(),
    radius: 10,
    grid: 5,
    tile: 96,
    system: 'nearest',
    target: { textures: [null, null] },
  }
  const instances = Array.from({ length: 20 }, (_, i) => ({
    model: 0,
    x: i - 10,
    y: 0,
    z: 0,
    yaw: 0,
    width: 1,
    height: 1,
    depth: 1,
    tint: [1, 1, 1],
  }))
  const forest = assembleForest({ instances }, [mobile], [atlas], profile)
  const eye = new T.PerspectiveCamera(60, 1, 0.1, 2000)
  eye.position.z = 20
  forest.updateLOD(eye)
  assert.equal(forest.stats.nearTrees, profile.nearBudget)
  eye.position.z = 500
  forest.updateLOD(eye)
  assert.equal(forest.stats.nearTrees, 0)
  forest.dispose()
  mobile.dispose()
  medium.dispose()
})

test('camera data defaults missing fields and rejects invalid projections and clipping ranges', () => {
  assert.deepEqual(readCamera(), {
    projection: 'perspective',
    fov: 60,
    near: 0.1,
    far: 2000,
    height: 10,
  })
  assert.deepEqual(readCamera({ height: 50, other: {} }), { ...readCamera(), height: 50 })
  for (const invalid of [
    null,
    false,
    [],
    { projection: 'panorama' },
    { fov: 0 },
    { fov: 180 },
    { height: Infinity },
    { height: -1 },
    { near: 0 },
    { near: 50, far: 50 },
    { near: 10, far: 5 },
    { far: '2000' },
  ])
    assert.throws(() => readCamera(invalid))
})

test('runtime cameras follow XYZ transforms and aspect changes across projection switches', () => {
  const object = { position: [1, 2, 3], rotation: [0, Math.PI / 2, 0], camera: { fov: 46 } }
  const view = playCamera(object, 2)
  assert.ok(view.isPerspectiveCamera)
  assert.equal(view.fov, 46)
  assert.equal(view.aspect, 2)
  assert.ok(new T.Vector3(-1, 2, 3).project(view).length() < 1)
  object.position[0] = 4
  assert.equal(playCamera(object, 1, view), view)
  assert.equal(view.position.x, 4)
  assert.equal(view.aspect, 1)
  object.camera = { projection: 'orthographic', height: 8, near: 1, far: 100 }
  const ortho = playCamera(object, 2, view)
  assert.ok(ortho.isOrthographicCamera)
  assert.deepEqual([ortho.top, ortho.bottom, ortho.left, ortho.right], [4, -4, -8, 8])
  assert.deepEqual([ortho.near, ortho.far], [1, 100])
  assert.equal(playCamera(object, 0.5, ortho).right, 2)
})
