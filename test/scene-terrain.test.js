import test from 'node:test'
import assert from 'node:assert/strict'
import { newScene, packScene, readScene, sceneHistory } from '../editor/scene-document.js'
import {
  applySamples,
  brushSamples,
  erode,
  followTerrain,
  layers,
  plantStroke,
  randomStream,
  resizeTerrain,
  sampleTiles,
  sculpt,
  terrainSample,
  treeSite,
} from '../editor/scene-terrain.js'
import { createRootSite, rootMesh, rootSiteSettings, siteLimits } from '../src/root-site.js'
import { landscape } from '../editor/scene-landscape.js'

const terrain = () => resizeTerrain(newScene().terrain, 32, 33)
test('A stroke updates adjacent tiles, seats trees and undoes as one command', () => {
  const t = terrain(),
    index = 16 * 33 + 16
  const e = { id: 'oak', position: [0, 1, 0] }
  let scene = { ...newScene(), terrain: t, entities: [e] }
  const history = sceneHistory((fn) => {
    scene = fn(scene)
  })
  const patch = sculpt(t, brushSamples(t, 0, 0, 1, 1), { tool: 'raise', strength: 1 })
  assert.equal(sampleTiles(t, patch.keys()).size, 4)
  const next = structuredClone(t)
  applySamples(next, patch)
  history.run({ terrain: [new Map([[index, 0]]), patch], entities: followTerrain(scene, next) })
  assert.equal(scene.entities[0].position[1], 2)
  const land = landscape(t)
  land.update(scene.terrain, patch.keys())
  for (const mesh of land.group.children) assert.equal(mesh.geometry.boundingSphere.center.y, 0.5)
  land.dispose()
  history.undo()
  assert.equal(terrainSample(scene.terrain, 0, 0), 0)
  assert.equal(scene.entities[0].position[1], 1)
  history.redo()
  assert.equal(terrainSample(scene.terrain, 0.25, 0.25), 0.5)
})
test('Terrain weights, erosion and stamps survive compressed save and resampling', () => {
  const t = terrain()
  for (const tool of ['stamp', 'paint', 'noise', 'thermal', 'hydraulic', 'smooth', 'lower', 'flatten']) {
    const b = { tool, layer: 2, height: 1, strength: 0.7, stamp: () => 1 }
    const samples = brushSamples(t, 0, 0, 6, 1)
    applySamples(
      t,
      ['thermal', 'hydraulic'].includes(tool)
        ? erode(t, samples, b)
        : sculpt(t, samples, b, randomStream(1)),
    )
  }
  const next = resizeTerrain(t, 64, 65)
  assert.ok(terrainSample(next, 0, 0, 2) > 0.5)
  const file = packScene({ ...newScene(), terrain: next })
  assert.deepEqual(readScene(file).terrain, next)
  assert.throws(() => readScene({ ...file, terrain: { ...file.terrain, resolution: 66 } }))
  next.weights.fill(0, 0, layers.length)
  assert.throws(() => readScene({ ...file, terrain: next }))
})
test('Planting honours layer filters, spacing and maximum count', () => {
  const t = terrain()
  const b = {
    palette: [{ prefab: 'oak', weight: 1 }],
    spacing: 2,
    density: 100,
    radius: 10,
    minScale: 0.5,
    maxScale: 1,
    minHeight: 0,
    maxHeight: 1,
    minSlope: 0,
    maxSlope: 10,
    yaw: 180,
    layer: 2,
  }
  const stroke = (existing) =>
    plantStroke(t, existing, b, [{ x: 0, z: 0 }], 99, () => crypto.randomUUID())
  assert.equal(stroke([]).length, 0)
  b.layer = 0
  const items = stroke([])
  assert.ok(items.length > 10)
  const all = items.concat(stroke(items))
  for (const [i, a] of all.entries())
    for (const b of all.slice(i + 1))
      assert.ok(Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2]) >= 2)
  assert.equal(stroke(Array(19999).fill(items[0])).length, 1)
})
test('Root patches transform slope and prop bounds to local tree coordinates', () => {
  const t = terrain()
  t.heights = t.heights.map((_, i) => ((i % 33) - 16) * 0.5)
  const e = { position: [0, 0, 0], rotation: [0, Math.PI / 2, 0], scale: [1, 2, 1] }
  const boxes = [{ min: { x: 1, y: 1, z: -0.5 }, max: { x: 2, y: 3, z: 0.5 } }]
  const site = createRootSite(treeSite(t, e, { radius: 0.5 }, boxes).rootSite)
  assert.ok(Math.abs(site.floor(0, 2) - 0.5) < 0.001)
  assert.ok(Math.abs(site.height(0, 1.5) - 1.5) < 0.001)
  site.dispose()
})
test('Raised and tilted trunks keep their origin even with a prop directly below', () => {
  const e = { position: [0, 2, 0], rotation: [0, 0, 0], scale: [1, 2, 1] }
  const boxes = [{ min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 1, z: 1 } }]
  const site = createRootSite(treeSite(terrain(), e, { radius: 0.5 }, boxes).rootSite)
  assert.equal(site.floor(0, 0), -1)
  assert.equal(site.height(0, 0), -0.5)
  site.dispose()
  e.rotation[2] = Math.PI / 6
  const tilted = createRootSite(treeSite(terrain(), e, { radius: 0.5 }).rootSite)
  assert.ok(Math.abs(tilted.floor(1.2, 0) + 2.6 / Math.sqrt(3)) < 0.005)
  tilted.dispose()
})
test('Rotated nonuniform roots find and scale distant props in local coordinates', () => {
  const e = { position: [0, 0, 0], rotation: [0, Math.PI / 2, 0], scale: [4, 1, 1] }
  const boxes = [{ min: { x: -1, y: 0, z: -18 }, max: { x: 1, y: 1, z: -14 } }]
  const [prop] = treeSite(terrain(), e, { radius: 0.5 }, boxes).rootSite.props
  assert.equal(prop.x, 4)
  assert.equal(prop.width, 1)
  assert.ok(Math.abs(prop.depth - 2) < 1e-6)
})
test('A yawed prop proxy does not cover the empty corners of its local bounds', () => {
  const e = { position: [0, 0, 0], rotation: [0, Math.PI / 4, 0], scale: [1, 1, 1] }
  const box = { min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 1, z: 1 } }
  const site = createRootSite(treeSite(terrain(), e, { radius: 0.5 }, [box]).rootSite)
  assert.equal(site.height(1, 1), 0)
  assert.equal(site.height(1, 0), 1)
  site.dispose()
})
test('Large sheared prop proxies fit the site limits even with a full imported mesh budget', () => {
  const e = { position: [0, 0, 0], rotation: [0, Math.PI / 4, 0], scale: [0.01, 1, 1] }
  const box = { min: { x: -50000, y: 0, z: -1 }, max: { x: 50000, y: 1, z: 1 } }
  const fit = (props) => rootSiteSettings(treeSite(terrain(), e, { radius: 1, rootSite: { props } }, [box]).rootSite)
  assert.equal(fit([]).props[0].width, 200)
  const vertices = new Float32Array(siteLimits.vertices * 3)
  vertices[3] = vertices[7] = 1
  const imported = rootMesh(vertices, [0, 1, 2])
  assert.equal(fit([imported]).props[1].kind, 'box')
})
test('Tilted ground columns intersect ridges even when the first samples are parallel', () => {
  const t = terrain()
  t.heights = t.heights.map((_, i) => i % 33 === 16 ? 1 : i % 33 === 15 ? 2 : i % 33 < 14 ? 100 : 0)
  const e = { position: [0, 0, 0], rotation: [0, 0, Math.PI / 4], scale: [1, 1, 1] }
  const { ground } = treeSite(t, e, { radius: 0.5 }, [], true).rootSite
  assert.ok(Math.abs(ground.heights[60] - 4 * Math.SQRT2 / 3) < 0.005)
})
