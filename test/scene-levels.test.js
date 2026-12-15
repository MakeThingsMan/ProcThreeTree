import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createForestModel } from '../src/forest/model.js'
import { defaultLevels, readQuality } from '../editor/scene-play-settings.js'
import { levelForest, levelPolicy } from '../editor/scene-levels.js'
import { bakeLevels } from '../src/forest/orbit.js'
import { modelOptions, bakeKey } from '../editor/scene-lod-bake.js'
import { newScene, packScene, readScene } from '../editor/scene-document.js'
import { hydrate, packGeometry } from '../editor/parts.js'

test('LOD policies are opt-in and reject inverted transitions and invalid budgets', () => {
  assert.equal(readQuality().lod, undefined)
  assert.deepEqual(readQuality({ lod: defaultLevels }).lod, defaultLevels)
  for (const patch of [
    { mode: 'other' },
    { low: 480 },
    { first: 0 },
    { second: Infinity },
    { hysteresis: -1 },
  ])
    assert.throws(() => readQuality({ lod: { ...defaultLevels, ...patch } }))
})

test('360 degree coverage calibrates both reductions from the same grown tree', () => {
  const input = { species: 'River Red Gum', seed: 42 }
  const lod = { ...defaultLevels, mode: 'orbit', first: 100, second: 5 }
  const quality = readQuality({ lod, resolution: 128 })
  const preview = createForestModel(input, modelOptions(input, quality))
  assert.equal(preview.orbitErrors, undefined)
  const budgets = preview.reductions.map((l) => l.stats.triangles * 1.35)
  preview.dispose()
  const key = bakeKey(input, quality)
  const result = bakeLevels(input, quality)
  quality.lod.bakes = { [key]: result }
  const saved = readScene(packScene({ ...newScene(), quality })).quality
  assert.deepEqual(modelOptions(input, saved).baked, result)
  assert.equal(modelOptions({ ...input, seed: 43 }, saved).baked, undefined)
  assert.equal(modelOptions(input, { ...saved, detail: 0.25 }).baked, undefined)
  assert.equal(modelOptions(input, { ...saved, lod: { ...saved.lod, high: 510 } }).baked, undefined)
  assert.throws(() =>
    readQuality({ lod: { ...lod, bakes: { [key]: { ratios: [0.1, 0.5], errors: [0, 0] } } } }),
  )
  const tree = createForestModel(input, modelOptions(input, saved))
  const [mid, far] = tree.reductions
  for (const level of [mid, far]) {
    const [wood, foliage] = level.children.map(({ geometry }) => packGeometry(geometry, (a) => a))
    const restored = hydrate('geometry', tree.recipe, { wood, foliage, leaves: level.stats.leaves })
    assert.equal(restored.foliage.attributes.wind.normalized, true)
  }
  assert.ok(mid.stats.triangles <= budgets[0] && far.stats.triangles <= budgets[1])
  assert.ok(tree.stats.triangles > mid.stats.triangles && mid.stats.triangles > far.stats.triangles)
  assert.equal(tree.children[1].material, far.children[1].material)
  assert.ok(tree.orbitErrors.every((e) => e > 0))
  const { high, low } = levelPolicy(tree, lod)
  assert.ok(high < lod.high && low < lod.low && low < high)
  assert.ok(high ** 2 * tree.orbitErrors[0] <= 100 && low ** 2 * tree.orbitErrors[1] <= 5)
  tree.dispose()
})

test('meshlets only draws grouped tree clusters without impostors or level swaps', () => {
  const quality = readQuality({ lod: { mode: 'meshlets' } })
  const input = { species: 'River Red Gum' }
  const tree = createForestModel(input, modelOptions(input, quality))
  assert.equal(tree.reductions, undefined)
  const entity = {
    id: 'a',
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    tint: [0.5, 1, 1],
  }
  const forest = levelForest({ instances: [{ id: 'a', model: 0 }] }, [tree], {
    entities: [entity],
    quality,
  })
  const camera = new T.PerspectiveCamera()
  camera.position.z = 1000
  forest.updateLOD(camera, 360)
  assert.deepEqual(forest.counts, [1, 0, 0])
  assert.ok(forest.children.length > 2)
  assert.equal(
    forest.children.reduce((n, m) => n + m.geometry.index.count, 0),
    tree.stats.triangles * 3,
  )
  forest.dispose()
  tree.dispose()
})

test('screen LOD compacts per-level tints and follows poses, zoom, resolution and hysteresis', () => {
  const tree = createForestModel(
    { species: 'English Oak' },
    { levels: 'pixels', resolution: 128, meshlets: false },
  )
  const entities = [1, 0.5, 0.1].map((s, i) => ({
    id: String(i),
    position: [0, 0, 0],
    scale: [s, s, s],
    rotation: [0, 0, 0],
    tint: [i / 4, 1, 1],
  }))
  const plan = { instances: entities.map(({ id }) => ({ model: 0, id })) }
  const quality = readQuality({ lod: defaultLevels })
  const h = levelPolicy(tree, quality.lod).height
  const forest = levelForest(plan, [tree], { entities, quality })
  const view = new T.PerspectiveCamera(90, 1, 0.01, 500)
  view.position.z = h
  forest.updateLOD(view, 1000)
  assert.deepEqual(forest.counts, [1, 1, 1])
  assert.equal(forest.children.at(-1).instanceColor.getX(0), 0.5)
  forest.updateLOD(view, 900)
  assert.deepEqual(forest.counts, [0, 2, 1])
  assert.equal(forest.updateLOD(view, 1000), false)
  forest.updateLOD(view, 1100)
  assert.deepEqual(forest.counts, [1, 1, 1])
  const ortho = new T.OrthographicCamera(-h, h, h, -h)
  entities[1].hidden = true
  ortho.zoom = 4
  ortho.updateProjectionMatrix()
  forest.updateLOD(ortho, 1000)
  assert.deepEqual(forest.counts, [1, 1, 0])
  assert.equal(forest.children[3].instanceColor.getX(0), 0.5)
  forest.dispose()
  tree.dispose()
})
