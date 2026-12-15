import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { grow, createTree, createTreeRig, createMeshLOD, planTreeLODs, rules } from '../src/index.js'
import { stemDiameter } from '../src/studies/measure.js'
import { scaffold } from '../editor/branches/space.js'
import { partKey, prepare, hydrate } from '../editor/parts.js'
import { plantProject, readProject } from '../editor/projects.js'

const oak = { species: 'English Oak', seed: 42, branches: 6, forks: 3, resolution: 128 }

test('weather deposits keep planar dead-stub faces attached to their side rims', () => {
  for (const habit of ['snow', 'moss']) {
    const { wood } = grow({ ...oak, habit, deadStubs: true })
    const p = wood.attributes.position
    const start = p.count - wood.tipSources.length
    wood.tipSources.forEach((src, i) => {
      assert.deepEqual(new Vector3().fromBufferAttribute(p, start + i), new Vector3().fromBufferAttribute(p, src))
    })
  }
})

test('wider shaping ranges preserve the existing limits on crown growth', () => {
  const sparse = rules({ branches: 1, forks: 1 })
  assert.equal(sparse.branches, 1)
  assert.equal(sparse.forks, 1)
  assert.ok(grow(sparse).wood.attributes.position.array.every(Number.isFinite))
  const dense = rules({ branches: 120, forks: 24, density: 3, curveRes: 2, ringRes: 2 })
  assert.deepEqual([dense.branches, dense.forks, dense.density], [56, 10, 1.8])
  assert.equal(dense.curveRes * dense.ringRes, 4)
})

test('tessellation and broken stubs preserve the seeded crown and the original limb IDs', () => {
  const source = grow(oak)
  for (const edit of [{ curveRes: 0.25 }, { curveRes: 2 }, { ringRes: 1.02 }, { deadStubs: true }]) {
    const { wood, foliage } = grow({ ...oak, ...edit })
    assert.deepEqual(foliage.attributes.position.array, source.foliage.attributes.position.array)
    assert.deepEqual(foliage.rigLinks, source.foliage.rigLinks)
    assert.deepEqual(wood.branchLayout, source.wood.branchLayout)
    assert.notEqual(wood.attributes.position.count, source.wood.attributes.position.count)
    assert.ok(Math.abs(stemDiameter(wood) - stemDiameter(source.wood)) < 0.015)
    if (edit.deadStubs) {
      assert.ok(wood.rigLinks.length > source.wood.rigLinks.length)
      assert.deepEqual(wood.rigLinks.slice(0, source.wood.rigLinks.length), source.wood.rigLinks)
    }
  }
})

test('drawn branches reach the same tip across curve and ring resolutions', () => {
  const trunk = {
    points: [
      [0.03, 0.35, 0],
      [-0.04, 0.7, 0.05],
      [0, 0.93, 0],
    ],
  }
  const branch = {
    id: 1,
    t: 0.5,
    points: [
      [0.12, 0.09, -0.02],
      [0.38, 0.13, 0.03],
    ],
    shoots: 0,
  }
  const branchSketch = { trunk, branches: [branch] }
  let tip
  for (const curveRes of [1, 0.25, 0.5, 1.25, 2]) {
    const { wood } = grow({ ...oak, branchSketch, curveRes, ringRes: 1.02 })
    const { handles } = scaffold(wood)
    const end = handles.get(1).line.at(-1)
    tip ??= end
    assert.ok(end.distanceTo(tip) < 0.001)
    const expected = new Vector3(...trunk.points.at(-1)).multiplyScalar(wood.branchLayout.height)
    assert.ok(handles.get(0).line.at(-1).distanceTo(expected) < 0.01)
    assert.ok(wood.attributes.position.array.every(Number.isFinite))
  }
})

test('tip caps stay in their grids through worker transfer, mesh reduction and skinning', () => {
  const recipe = rules({ ...oak, tipRadius: 0.2, deadStubs: true, ringRes: 1.02 })
  const tree = createTree(recipe)
  const { data, buffers } = prepare('geometry', recipe)
  const { wood } = hydrate('geometry', recipe, structuredClone(data, { transfer: buffers }))
  assert.deepEqual(wood.tipCaps, tree.children[0].geometry.tipCaps)
  assert.ok(wood.tipCaps.some(Boolean))
  const grids = wood.lodGrids
  let vertices = 0,
    triangles = 0,
    tipVerts = 0
  for (let i = 0; i < grids.length; i += 3) {
    const rows = grids[i],
      sides = grids[i + 1]
    vertices += (rows + 1) * (sides + 1)
    if (wood.tipCaps[i / 3]) {
      tipVerts += sides + 1
      triangles += 2 * rows * sides + (sides - 2)
    } else triangles += 2 * rows * sides
  }
  assert.equal(vertices + tipVerts, wood.attributes.position.count)
  assert.equal(triangles * 3, wood.index.count)
  // Broken-wood tips: duplicated rim after grids gets planar UVs / flat normals.
  const tipSources = wood.tipSources
  assert.ok(tipSources?.length)
  assert.equal(tipSources.length, tipVerts)
  const tipStart = wood.attributes.position.count - tipSources.length
  let cappedTips = 0
  let tipCursor = tipStart
  let cursor = 0
  for (let i = 0; i < grids.length; i += 3) {
    const rows = grids[i],
      sides = grids[i + 1]
    const ring = sides + 1
    const start = cursor
    cursor += (rows + 1) * ring
    if (!wood.tipCaps[i / 3]) continue
    cappedTips++
    const rim = start + rows * ring
    const tipN = new Vector3().fromBufferAttribute(wood.attributes.normal, tipCursor)
    assert.ok(tipN.length() > 0.9)
    let uMin = Infinity,
      uMax = -Infinity,
      vMin = Infinity,
      vMax = -Infinity
    for (let s = 0; s <= sides; s++) {
      assert.equal(tipSources[tipCursor - tipStart + s], rim + s)
      const n = new Vector3().fromBufferAttribute(wood.attributes.normal, tipCursor + s)
      assert.ok(tipN.dot(n) > 0.98, 'tip normals stay flat across the duplicated rim')
      const u = wood.attributes.uv.getX(tipCursor + s)
      const v = wood.attributes.uv.getY(tipCursor + s)
      uMin = Math.min(uMin, u)
      uMax = Math.max(uMax, u)
      vMin = Math.min(vMin, v)
      vMax = Math.max(vMax, v)
      const color = new Vector3().fromBufferAttribute(wood.attributes.color, tipCursor + s)
      assert.ok(color.x > color.z, 'tip tint stays warmer than cool bark')
      assert.ok(color.x > 0.7, 'tip tint stays light like broken heartwood')
    }
    // Side ring keeps radial normals / cylindrical UVs — no stretch band.
    const sideN = new Vector3().fromBufferAttribute(wood.attributes.normal, rim)
    assert.ok(Math.abs(tipN.dot(sideN)) < 0.9, 'side rim stays separate from the tip face')
    assert.ok(uMax - uMin < 2.5, 'tip U stays planar, not a cylindrical unwrap sweep')
    assert.ok(vMax - vMin < 2.5, 'tip V stays planar, not a cylindrical unwrap sweep')
    tipCursor += ring
  }
  assert.ok(cappedTips > 0)
  const game = createMeshLOD(tree, 0.12)
  const bark = game.children[0].geometry
  const index = bark.index.array
  const a = new Vector3(),
    b = new Vector3()
  for (let i = 0; i < index.length; i++) {
    const next = i % 3 === 2 ? i - 2 : i + 1
    a.fromBufferAttribute(bark.attributes.position, index[i])
    b.fromBufferAttribute(bark.attributes.position, index[next])
    assert.ok(a.distanceTo(b) < 2)
  }
  assert.equal(game.stats.triangles * 3, index.length + game.children[1].geometry.index.count)
  // Reduced LODs must keep planar tip normals (not fan from the radial side rim).
  {
    const n = bark.attributes.normal
    let planarCaps = 0
    for (let i = 0; i < index.length; i += 3) {
      const n0 = new Vector3().fromBufferAttribute(n, index[i])
      const n1 = new Vector3().fromBufferAttribute(n, index[i + 1])
      const n2 = new Vector3().fromBufferAttribute(n, index[i + 2])
      const spread = Math.acos(Math.min(1, Math.max(-1, n0.dot(n1)))) +
        Math.acos(Math.min(1, Math.max(-1, n1.dot(n2)))) +
        Math.acos(Math.min(1, Math.max(-1, n2.dot(n0))))
      if (spread < 0.05) planarCaps++
    }
    assert.ok(planarCaps > 0, 'LOD bark keeps at least one near-planar tip-cap triangle')
  }
  for (const profile of ['full', 'game', 'mobile']) {
    const rig = createTreeRig(tree, { profile })
    const w = rig.getObjectByName('bark').geometry.attributes.skinWeight
    for (let i = 0; i < w.count; i++) {
      const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)
      assert.ok(Math.abs(sum - 1) < 1e-6)
    }
    rig.dispose()
  }
  game.dispose()
  tree.dispose()
})

test('root caps and planar tips coexist through worker transfer and distant LODs', () => {
  const recipe = rules({
    ...oak, seed: 137, deadStubs: true, tipRadius: 0.2,
    rootSite: { slope: 19, heading: 175, reach: 1.04, exposure: 0.84, branching: 0.62 },
  })
  const { data, buffers } = prepare('geometry', recipe)
  const { wood, foliage } = hydrate('geometry', recipe, structuredClone(data, { transfer: buffers }))
  assert.ok(wood.rootBuds.some(Boolean) && wood.tipSources.length)
  const tree = createTree(recipe)
  for (const [i, g] of [wood, foliage].entries()) {
    tree.children[i].geometry.dispose()
    tree.children[i].geometry = g
  }
  for (const factor of [0.25, 0.07, 0.003]) {
    const lod = createMeshLOD(tree, factor)
    const bark = lod.children[0].geometry
    for (const a of Object.values(bark.attributes)) assert.ok(a.array.every(Number.isFinite))
    assert.ok(bark.index.array.every((i) => i < bark.attributes.position.count))
    assert.equal(lod.stats.triangles * 3, bark.index.count + lod.children[1].geometry.index.count)
    lod.dispose()
  }
  for (const profile of ['game', 'mobile']) {
    const { factor } = planTreeLODs(tree, { profile, count: 1, system: 'none' }).levels[0]
    const lod = createMeshLOD(tree, factor)
    const rig = createTreeRig(tree, { profile })
    const bark = rig.getObjectByName('bark').geometry
    assert.deepEqual(bark.attributes.position.array, lod.children[0].geometry.attributes.position.array)
    assert.ok(bark.attributes.skinWeight.array.every(Number.isFinite))
    rig.dispose()
    lod.dispose()
  }
  tree.dispose()
})

test('trunk settings round-trip in Studio and invalidate the geometry cache', () => {
  const recipe = rules({
    ...oak,
    trunkNoise: 0.3,
    trunkNoiseScale: 2,
    trunkSmooth: 0.5,
    deadStubs: { low: 0.68, high: 0.15, scale: 5 },
  })
  assert.deepEqual(recipe.deadStubs, {
    amount: 0.5,
    low: 0.15,
    high: 0.68,
    length: 1,
    thickness: 0.25,
    taper: 0.5,
    variation: 0.5,
  })
  assert.throws(() => rules({ ...oak, deadStubs: { scale: NaN } }))
  assert.throws(() => rules({ ...oak, deadStubs: { length: NaN } }))
  const loaded = readProject(JSON.parse(JSON.stringify(plantProject(recipe))))
  for (const key of ['trunkNoise', 'trunkSmooth', 'trunkNoiseScale', 'deadStubs']) {
    assert.deepEqual(loaded[key], recipe[key])
    const original = rules(oak)
    const edit = { ...original, [key]: recipe[key] }
    assert.notEqual(partKey('geometry', original), partKey('geometry', edit))
    for (const part of ['bark', 'leaf']) assert.equal(partKey(part, original), partKey(part, edit))
  }
  assert.notDeepEqual(
    grow(recipe).wood.attributes.position.array,
    grow(oak).wood.attributes.position.array,
  )
})
