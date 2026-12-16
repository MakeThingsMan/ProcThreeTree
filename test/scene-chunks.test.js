import assert from 'node:assert/strict'
import test from 'node:test'
import { BoxGeometry, Mesh, Raycaster, Vector3 } from 'three'
import { chunkDimensions, containsGround, joinTerrain } from '../editor/scene-chunks.js'
import { newScene, packScene, readScene } from '../editor/scene-document.js'
import { grassRows, grassStroke } from '../editor/grass-cover.js'
import { landscape } from '../editor/scene-landscape.js'
import { rockPlacements } from '../editor/scene-rocks.js'
import {
  applySamples,
  brushSamples,
  followTerrain,
  plantStroke,
  resizeTerrain,
  sculpt,
  terrainSample,
} from '../editor/scene-terrain.js'

const source = () => resizeTerrain(newScene().terrain, 32, 33)
const cells = [
  [0, 0],
  [1, 0],
  [1, -1],
]
test('preview and drop rays hit edited terrain, not grass or gaps between chunks', () => {
  const terrain = joinTerrain(source(), cells)
  const land = landscape(terrain)
  const cover = new Mesh(new BoxGeometry(4, 2, 4))
  cover.position.set(32, 9, -32)
  land.group.add(cover)
  land.group.updateMatrixWorld()
  const at = (x, z) => land.hit(new Raycaster(new Vector3(x, 20, z), new Vector3(0, -1, 0)))
  assert.equal(at(0, -32), undefined)
  assert.deepEqual(at(32, -32).toArray(), [32, 0, -32])
  const patch = sculpt(terrain, brushSamples(terrain, 32, -32, 3, 1), { tool: 'raise', strength: 4 })
  applySamples(terrain, patch)
  land.update(terrain, patch.keys())
  const point = at(32.25, -32.25)
  assert.ok(point.y > 0)
  assert.ok(Math.abs(point.y - terrainSample(terrain, point.x, point.z)) < 1e-6)
  land.dispose()
  cover.geometry.dispose()
  cover.material.dispose()
})
test('raised flat ground keeps its slope at a missing neighbour for plants and rocks', () => {
  const terrain = joinTerrain(source(), cells)
  terrain.heights.set(terrain.mask.map((v) => v * 8))
  const point = { x: 0, z: -15.9 }
  const brush = {
    palette: [{ prefab: 'oak', weight: 1 }],
    radius: 0.05,
    spacing: 1,
    density: 1,
    layer: -1,
    minScale: 1,
    maxScale: 1,
    minHeight: 7,
    maxHeight: 9,
    minSlope: 0,
    maxSlope: 1,
    yaw: 0,
  }
  assert.equal(plantStroke(terrain, [], brush, [point], 42, () => 'tree').length, 1)
  const [rock] = rockPlacements(
    { terrain, entities: [] },
    point,
    { x: 2, y: 1, z: 4 },
    { scale: 1, yaw: 0 },
  )
  assert.ok(rock.rotation.every((angle) => Math.abs(angle) < 1e-6))
  assert.equal(containsGround(terrain, 0, -17), false)
})
test('joined edges share heights, normals and material paint; no mesh or dabs in holes', () => {
  const t = joinTerrain(source(), cells)
  const land = landscape(t)
  assert.equal(land.group.children.length, 3)
  assert.equal(brushSamples(t, 0, -32, 3, 1).length, 0)
  const samples = brushSamples(t, 16, 0, 4, 1)
  const raised = sculpt(t, samples, { tool: 'raise', strength: 3 })
  const next = structuredClone(t)
  applySamples(next, raised)
  applySamples(next, sculpt(next, samples, { tool: 'paint', layer: 2, strength: 1 }))
  land.update(next, raised.keys())
  assert.equal(terrainSample(next, 16, 0), 3)
  assert.equal(terrainSample(next, 16, 0, 2), 1)
  const seams = land.group.children.slice(0, 2).map((chunk) => {
    const vertices = []
    for (const mesh of chunk.children) {
      const { position, normal, color } = mesh.geometry.attributes
      for (let i = 0; i < position.count; i++)
        if (position.getX(i) === 16)
          vertices.push([
            position.getZ(i),
            position.getY(i),
            normal.getX(i),
            normal.getY(i),
            normal.getZ(i),
            color.getX(i),
          ])
    }
    return vertices
  })
  assert.equal(seams[0].length, 34)
  assert.deepEqual(seams[0], seams[1])
  const entities = [15, 17].map((x) => ({ position: [x, 0, 0] }))
  const changes = followTerrain({ terrain: t, entities }, next)
  assert.equal(changes.length, 2)
  assert.equal(changes[0][1].position[1], changes[1][1].position[1])
  land.dispose()
})
test('joins preserve the origin, resample as a set and round trip grass across a seam', () => {
  const t = source()
  t.heights[16 * 33 + 16] = 7
  const scene = { ...newScene(), terrain: joinTerrain(t, cells) }
  assert.equal(terrainSample(scene.terrain, 0, 0), 7)
  scene.grass = grassStroke(
    scene,
    [
      { x: 16, z: 0 },
      { x: 0, z: -32 },
    ],
    { asset: 'meadow', seed: 4, radius: 3, density: 5, falloff: 1, scale: 1 },
  )
  for (const side of [-1, 1]) assert.ok([...grassRows(scene.grass)].some(([x]) => (x - 16) * side > 0))
  assert.ok([...grassRows(scene.grass)].every(([x, z]) => containsGround(scene.terrain, x, z)))
  const file = packScene(scene)
  const reopened = readScene(file)
  assert.deepEqual(readScene(structuredClone(reopened)).terrain, scene.terrain)
  assert.deepEqual(reopened.terrain, scene.terrain)
  assert.deepEqual(reopened.grass, scene.grass)
  const enlarged = resizeTerrain(reopened.terrain, 64, 65)
  assert.deepEqual(chunkDimensions(enlarged), { size: 64, resolution: 65 })
  assert.equal(terrainSample(enlarged, 0, 0), 7)
  const single = joinTerrain(enlarged, [[0, 0]])
  assert.equal(terrainSample(single, 0, 0), 7)
  assert.equal(terrainSample(readScene({ ...scene, terrain: single }).terrain, 0, 0), 7)
  assert.equal(readScene({ ...file, grass: [[0, -32, 'meadow', 1, 1]] }).grass.count, 0)
  for (const chunks of [
    [
      [0, 0],
      [1, 1],
    ],
    [
      [0, 0],
      [0, 0],
    ],
    [[1, 0]],
    [
      [0, 0],
      [0.5, 0],
    ],
  ])
    assert.throws(() => readScene({ ...file, terrain: { ...file.terrain, chunks } }), /chunk/i)
})
