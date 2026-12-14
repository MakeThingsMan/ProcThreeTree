import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 as V } from 'three'
import {
  branchSketch,
  rules,
  grow,
  createTree,
  createMeshLOD,
  createTreeRig,
  planTreeLODs,
  getLeafTransforms,
} from '../src/index.js'
import { branchLimit, withoutBranch } from '../src/branch-sketch.js'
import { scaffold, along, simplify, bend, whorl } from '../editor/branches/space.js'
import { partKey, prepare, hydrate } from '../editor/parts.js'
import { plantProject, readProject, maxProjectFileSize } from '../editor/projects.js'

const oak = { species: 'English Oak', seed: 42, resolution: 128, branches: 6, forks: 3 }
const trunk = {
  points: [
    [0.02, 0.3, 0],
    [-0.08, 0.56, 0.035],
    [0.03, 0.9, 0.11],
  ],
}
const left = {
  id: 1,
  t: 0.51,
  points: [
    [-0.22, 0.05, 0.03],
    [-0.37, 0.26, 0.17],
  ],
  shoots: 3,
}
const right = { id: 2, t: 0.37, points: [[0.29, 0.1, -0.03]], shoots: 0, foliage: 0 }
const twig = { id: 3, parent: 1, t: 0.61, points: [[0.015, 0.24, 0.02]], shoots: 0 }
const sketch = { trunk, branches: [left, right, twig] }
const recipe = rules({ ...oak, branchSketch: sketch })
const finite = (g) => {
  for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite))
  assert.ok(g.index.array.every((n) => n < g.attributes.position.count))
}
test('validate strokes and project file limits before generation', () => {
  assert.deepEqual(rules({ ...oak, branchSketch: { branches: [] } }), rules(oak))
  assert.deepEqual(branchSketch(recipe.branchSketch), recipe.branchSketch)
  for (const branches of [
    [left, left],
    [twig],
    [left, { ...twig, parent: 3 }],
    [{ ...left, path: [-1] }],
    [{ ...left, t: 1.01 }],
    [{ ...left, shoots: 17 }],
    [{ ...left, width: Infinity }],
    [{ ...left, points: [[1, NaN, 1]] }],
    [{ ...left, points: [[0, 0, 0]] }],
    [{ ...left, points: Array(33).fill([0, 1, 0]) }],
    Array(branchLimit + 1).fill(left),
  ])
    assert.throws(() => branchSketch({ branches }), /Invalid branch sketch/)
  assert.throws(() => branchSketch({ trunk: { points: [[0, -1, 0]] } }), /upwards/)
  const project = plantProject(recipe)
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(project))).branchSketch, recipe.branchSketch)
  const points = Array.from({ length: 32 }, (_, i) => [-0.12345, 0.01967 * (i + 1), -0.32109])
  const largest = plantProject(
    rules({
      ...oak,
      branchSketch: {
        trunk,
        branches: Array.from({ length: branchLimit }, (_, i) => ({ ...left, points, id: i + 1 })),
      },
    }),
  )
  assert.ok(JSON.stringify(largest, null, 2).length < maxProjectFileSize)
  for (const key of ['leaf', 'bark']) assert.equal(partKey(key, recipe), partKey(key, rules(oak)))
  assert.notEqual(partKey('geometry', recipe), partKey('geometry', rules(oak)))
})

test('a bare stroke replaces the entire generated crown, preserving the ground and bark', () => {
  const tree = createTree({ ...oak, branchSketch: { trunk } })
  assert.equal(tree.stats.leaves, 0)
  const wood = tree.children[0].geometry
  const { limbs } = scaffold(wood)
  assert.equal(limbs.length, 1)
  assert.ok(limbs[0].line[0].length() < 0.04)
  const tip = new V(...trunk.points.at(-1)).multiplyScalar(wood.branchLayout.height)
  assert.ok(limbs[0].line.at(-1).distanceTo(tip) < 0.01)
  finite(wood)
  const rig = createTreeRig(tree, { profile: 'mobile' })
  finite(rig.getObjectByName('bark').geometry)
  rig.dispose()
  tree.dispose()
})
test('worker roundtrip preserves authored joints and branch descendants across edits', () => {
  const { data, buffers } = prepare('geometry', recipe)
  const { wood, foliage, leaves } = hydrate(
    'geometry',
    recipe,
    structuredClone(data, { transfer: buffers }),
  )
  const { handles } = scaffold(wood)
  assert.ok(leaves > 0)
  finite(wood)
  finite(foliage)
  assert.equal(handles.size, 4)
  const a = handles.get(1),
    b = handles.get(2),
    c = handles.get(3)
  assert.equal(c.parent, a)
  assert.ok(c.line[0].distanceTo(along(a.line, twig.t)) < 0.0001)
  assert.equal(wood.rigLinks[c.grid * 3], a.grid)
  const changed = grow({
    ...recipe,
    branchSketch: { trunk, branches: [{ ...left, variation: 8, shoots: 5 }, right, twig] },
  })
  const after = scaffold(changed.wood).handles
  assert.deepEqual(after.get(2).line, b.line)
  assert.ok(after.get(3).line.every((p, i) => p.distanceTo(c.line[i]) < 1e-6))
  const altered = grow({
    ...recipe,
    branchSketch: { trunk, branches: [{ ...left, points: [[-0.42, 0.31, 0.2]] }, right, twig] },
  })
  const moved = scaffold(altered.wood).handles.get(3)
  assert.ok(moved.line[0].distanceTo(c.line[0]) > 0.15)
  assert.ok(moved.line[0].distanceTo(along(moved.parent.line, twig.t)) < 0.0001)
  assert.deepEqual(grow(recipe).foliage.attributes.position.array, foliage.attributes.position.array)
})
test('brushes work on native forks and a drawn crown across species', () => {
  for (const species of [
    'Silver Birch',
    'Scots Pine',
    'Japanese Maple',
    'Sydney Red Gum',
    'California Fan Palm',
  ]) {
    const input = { ...oak, species }
    const { wood } = grow(input)
    const path = scaffold(wood).limbs.find((n) => n.path.length)?.path ?? []
    const graft = grow({ ...input, branchSketch: { branches: [{ ...left, path }] } })
    const axes = scaffold(graft.wood)
    assert.deepEqual(axes.handles.get(1).parent.path, path)
    const grown = grow({
      ...input,
      branchSketch: { trunk: { ...trunk, shoots: 4, foliage: 0.8 }, branches: [left] },
    })
    finite(grown.wood)
    finite(grown.foliage)
    assert.ok(grown.leaves > 0, species)
    assert.ok(grown.wood.branchLayout.end > 4)
  }
})
test('editing helpers resample, bend, duplicate and cut entire subtrees', () => {
  const points = simplify(
    Array.from({ length: 501 }, (_, i) => new V(i * 0.02, Math.sin(i * 0.012), 0)),
    10,
  )
  assert.ok(points.length <= 32)
  const bowed = bend({ points }, 0.5, new V(0, 0.5, 0))
  assert.deepEqual(bowed.points.at(-1), points.at(-1))
  assert.notDeepEqual(bowed.points[14], points[14])
  const fork = whorl(recipe.branchSketch, 1, new V(0, 1, 0))
  assert.equal(fork.branches.length, 7)
  const copies = fork.branches.slice(3)
  assert.equal(copies[1].parent, copies[0].id)
  assert.notEqual(copies[0].points[0][2], left.points[0][2])
  assert.deepEqual(
    withoutBranch(fork, 1).branches.map((b) => b.id),
    [2, 4, 5, 6, 7],
  )
  assert.equal(recipe.branchSketch.branches.length, 3)
})
test('a fine twig supporting a drawn branch survives distant LODs, rigging and wind', () => {
  const tree = createTree({
    ...recipe,
    branchSketch: { trunk, branches: [left, { ...twig, path: [0, 0] }] },
  })
  const wood = tree.children[0].geometry
  const parent = scaffold(wood).handles.get(3).parent
  assert.equal(wood.lodGrids[parent.grid * 3 + 2], 3)
  const lod = createMeshLOD(tree, 0.01)
  for (const child of lod.children) finite(child.geometry)
  const pos = wood.attributes.position
  let offset = 0
  for (let i = 0; i < parent.grid * 3; i += 3)
    offset += (wood.lodGrids[i] + 1) * (wood.lodGrids[i + 1] + 1)
  const target = new V().fromBufferAttribute(pos, offset)
  const reduced = lod.children[0].geometry.attributes.position
  const v = new V()
  assert.ok(
    reduced.array.some((_, i) => i % 3 === 0 && v.fromBufferAttribute(reduced, i / 3).equals(target)),
  )
  assert.ok(lod.stats.triangles < tree.stats.triangles)
  const plan = planTreeLODs(tree, { profile: 'mobile', count: 3, system: 'none' })
  for (const level of plan.levels) {
    const model = createMeshLOD(tree, level.factor)
    assert.equal(model.stats.triangles, level.triangles)
    model.dispose()
  }
  assert.ok(getLeafTransforms(tree).length > 0)
  tree.updateWind(3, 0.5)
  const rig = createTreeRig(tree, { profile: 'game' })
  for (const child of rig.children.filter((m) => m.isSkinnedMesh)) {
    finite(child.geometry)
    assert.equal(child.geometry.attributes.skinWeight.count, child.geometry.attributes.position.count)
  }
  rig.dispose()
  lod.dispose()
  tree.dispose()
})
