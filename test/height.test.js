import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { createTree, grow, getLeafTransforms, rules, assetCatalog, createMeshLOD } from '../src/index.js'
import { heightResponse } from '../src/height.js'
import { partKey } from '../editor/parts.js'
import { plantProject, readProject } from '../editor/projects.js'

const oak = { species: 'English Oak', seed: 42, resolution: 128 }
const compact = { seed: 42, branches: 7, forks: 4, resolution: 128 }
function size(g) {
  const box = new Box3()
  for (const mesh of [g.wood, g.foliage]) {
    mesh.computeBoundingBox()
    box.union(mesh.boundingBox)
  }
  return box.getSize(new Vector3())
}
function blades(g, kind = 'leaf') {
  const frames = getLeafTransforms(g, { includeOrgans: true }).filter((f) => f.kind === kind)
  assert.ok(frames.length)
  const mean = (i) => frames.reduce((sum, f) => sum + f.size[i], 0) / frames.length
  return [mean(0), mean(1)]
}
function similar(a, b, tolerance = 0.025) {
  for (const i of [0, 1]) assert.ok(Math.abs(a[i] / b[i] - 1) < tolerance, a + ' vs ' + b)
}
function sameShape(a, b) {
  for (const k of ['wood', 'foliage']) {
    assert.deepEqual(a[k].attributes.position.array, b[k].attributes.position.array)
    assert.deepEqual(a[k].index.array, b[k].index.array)
  }
  assert.deepEqual(a.foliage.leafFrames, b.foliage.leafFrames)
}

test('Height grows the leader and new shoots without enlarging individual oak leaves', () => {
  const normal = grow(oak)
  const large = grow({ ...oak, height: 20 })
  const small = grow({ ...oak, height: 5 })
  const a = size(normal),
    b = size(large)
  assert.ok(b.y > a.y * 1.7)
  assert.ok(b.x > a.x && b.x / a.x < b.y / a.y)
  assert.ok(large.wood.lodGrids.length > normal.wood.lodGrids.length)
  assert.ok(large.leaves > normal.leaves && small.leaves < normal.leaves)
  assert.ok(large.leaves < normal.leaves * 3)
  similar(blades(small), blades(normal))
  similar(blades(large), blades(normal))
  const legacy = grow({ ...oak, height: 20, heightMode: 'legacy' })
  assert.equal(legacy.leaves, normal.leaves)
  similar(
    blades(legacy),
    blades(normal).map((x) => 2 * x),
    1e-6,
  )
  sameShape(normal, grow({ ...oak, heightMode: 'legacy' }))
})

test('Species presets keep their authored size and custom leaf scales across height edits', () => {
  for (const [species, kind] of [
    ['Silver Birch', 'leaf'],
    ['Coconut Palm', 'leaf'],
    ['River Red Gum', 'leaf'],
    ['Scots Pine', 'shoot'],
    ['Blue Spruce', 'shoot'],
    ['Apple Tree', 'organ'],
    ['Bearberry', 'leaf'],
  ]) {
    const p = rules({ ...compact, species })
    const a = grow(p),
      b = grow({ ...p, height: p.height * 2 })
    similar(blades(a, kind), blades(b, kind), kind === 'organ' ? 0.09 : 0.055)
    assert.ok(size(b).y > size(a).y * 1.5, species)
  }
  const donor = {
    ...compact,
    species: 'English Oak',
    height: 20,
    leafSource: 'Red Maple',
    leafSize: 0.16,
  }
  const a = grow(donor),
    b = grow({ ...donor, leafSize: 0.24 })
  similar(
    blades(b),
    blades(a).map((x) => 1.5 * x),
    1e-5,
  )
  assert.deepEqual(a.wood.attributes.position.array, b.wood.attributes.position.array)
})

test('Height response is neutral at every woody preset and bounded at slider extremes', () => {
  for (const row of assetCatalog) {
    const p = rules({ species: row.name })
    if (!row.isTree && row.kind !== 'shrub') {
      assert.equal(p.heightMode, undefined, row.name)
      continue
    }
    assert.equal(p.heightMode, 'natural', row.name)
    const shape = { palm: row.shape === 'frond', bush: row.kind === 'shrub', shoots: 6 }
    assert.deepEqual(heightResponse(p, shape), { lateral: 1, blade: 1, spacing: 1, buds: 0 }, row.name)
    for (const height of [0.15, 100]) {
      const { lateral, blade, spacing, buds } = heightResponse(rules({ ...p, height }), shape)
      assert.ok(
        lateral > 0 &&
          lateral <= 1.65 &&
          blade > 0 &&
          blade <= 5 &&
          spacing > 0 &&
          spacing <= 1.8 &&
          buds >= 0 &&
          buds <= 1,
        row.name,
      )
    }
  }
})

test('Height preserves edited foliage controls, growth, drawings, root anchors and mesh LODs', () => {
  const p = rules({
    ...compact,
    species: 'English Oak',
    height: 20,
    leafSize: 0.185,
    radius: 0.45,
    growth: { age: 28 },
    rootSite: { slope: 16 },
    branchSketch: {
      branches: [
        {
          id: 1,
          parent: 0,
          path: [],
          t: 0.4,
          points: [
            [0.1, 0.09, 0],
            [0.15, 0.16, 0],
          ],
        },
      ],
    },
  })
  const t = createTree(p)
  try {
    const wood = t.children[0].geometry
    const positions = wood.attributes.position.array.slice()
    assert.ok(wood.attributes.rootPin.array.some((v) => v === 1))
    assert.ok(t.stats.leaves > 0)
    const low = createMeshLOD(t, 0.15)
    try {
      assert.ok(low.children[0].geometry.attributes.rootPin.array.some((v) => v === 1))
      assert.ok(getLeafTransforms(low).length)
    } finally {
      low.dispose()
    }
    t.rebuildGeometry({ height: 12 })
    t.rebuildGeometry({ height: 20 })
    assert.deepEqual(t.recipe, p)
    assert.deepEqual(t.children[0].geometry.attributes.position.array, positions)
  } finally {
    t.dispose()
  }
  const spec = { ...oak, height: 25, branches: 25, forks: 10 }
  const grown = grow(spec),
    bare = grow({ ...spec, density: 0, leafSpacing: 1.7 })
  assert.equal(bare.leaves, 0)
  assert.deepEqual(grown.wood.attributes.position.array, bare.wood.attributes.position.array)
})

test('Custom-height projects retain their previous appearance and only invalidate geometry', () => {
  const p = rules({ ...oak, height: 16 })
  const project = plantProject(p)
  assert.equal(readProject(project).heightMode, 'natural')
  delete project.heightMode
  const migrated = readProject(project)
  assert.equal(migrated.heightMode, 'legacy')
  assert.equal(readProject({ ...project, height: 10 }).heightMode, 'natural')
  assert.equal(readProject({ species: p.species, height: 16 }).heightMode, 'natural')
  assert.equal(readProject(plantProject(migrated)).heightMode, 'legacy')
  assert.notEqual(partKey('geometry', migrated), partKey('geometry', p))
  for (const key of ['leaf', 'bark']) assert.equal(partKey(key, migrated), partKey(key, p))
  assert.throws(() => rules({ ...p, heightMode: 'bad' }), /heightMode/)
})
