import test from 'node:test'
import assert from 'node:assert/strict'
import { createTree, createMeshLOD, planTreeLODs } from '../src/index.js'
import { ThreeJSTreeGen } from '../src/tree.js'
import { prepare, hydrate } from '../editor/parts.js'

const bank = { slope: 19, heading: 175, reach: 1.04, exposure: 0.84, branching: 0.62 }
const small = { seed: 137, branches: 8, forks: 5, resolution: 128 }
const config = (species, rootSite = bank) => ({ ...small, species, rootSite })

function key(g, i) {
  const p = g.attributes.position
  return [p.getX(i), p.getY(i), p.getZ(i)].join(',')
}
function supports(g) {
  const keys = new Set()
  const pin = g.attributes.rootPin
  for (let i = 0; i < pin.count; i++) if (pin.getX(i) === 1) keys.add(key(g, i))
  return keys
}

// Both sides of the ring under each bud have to survive. A fork that only
// keeps its own start can still separate from the simplified parent.
function required(g, all) {
  const keys = new Set()
  let offset = 0,
    children = 0
  for (let k = 0; k < g.lodGrids.length; k += 3) {
    const rows = g.lodGrids[k],
      cols = g.lodGrids[k + 1]
    if (g.rigLinks[k] < 0) {
      const locked = all ? Array.from({ length: rows + 1 }, (_, i) => i) : g.rootBuds[k / 3]
      children += locked.length - 2
      for (const row of locked)
        for (const col of [0, cols / 2]) keys.add(key(g, offset + row * (cols + 1) + col))
    }
    offset += (rows + 1) * (cols + 1)
  }
  if (!all) assert.equal(children, g.userData.rootSite.forks + g.userData.rootSite.anchors)
  return keys
}

test('reduced site roots keep both ends and every lateral junction on an unobstructed slope', () => {
  for (const species of ['Weeping Willow', 'English Oak', 'Norway Spruce', 'Moreton Bay Fig']) {
    const tree = createTree(config(species))
    try {
      const wood = tree.children[0].geometry
      const points = required(wood, false)
      const total = supports(wood).size
      for (const profile of ['game', 'mobile']) {
        const { levels } = planTreeLODs(tree, { profile, count: 3, system: 'none' })
        for (const level of levels) {
          const lod = createMeshLOD(tree, level.factor)
          const bark = lod.children[0].geometry
          const actual = supports(bark)
          assert.equal(
            lod.children.reduce((sum, m) => sum + m.geometry.index.count / 3, 0),
            level.triangles,
          )
          assert.equal(lod.stats.triangles, level.triangles)
          if (level.level === 2) assert.ok(actual.size < total * 0.35)
          for (const k of points) assert.ok(actual.has(k), 'Missing pinned support ' + k)
          lod.dispose()
        }
      }
    } finally {
      tree.dispose()
    }
  }
})

test('cypress knee faces stay pinned with their rims while branches remain free', () => {
  const tree = createTree({ ...config('Bald Cypress'), deadStubs: true })
  try {
    const { tipSources, attributes: { rootPin } } = tree.children[0].geometry
    assert.ok(tipSources.some((src) => rootPin.getX(src) === 1))
    assert.ok(tipSources.some((src) => rootPin.getX(src) === 0))
    tipSources.forEach((src, i) => {
      assert.equal(rootPin.getX(rootPin.count - tipSources.length + i), rootPin.getX(src))
    })
  } finally {
    tree.dispose()
  }
})

test('root isolation includes stilt caps but not the crown faces', () => {
  const tree = createTree({ ...config('Red Mangrove'), tipRadius: 0.15 })
  try {
    const g = tree.children[0].geometry
    const start = g.attributes.position.count - g.tipSources.length
    const isolated = new Set(g.index.array.slice(0, g.userData.rootSite.indexCount))
    const faces = new Set(g.index.array.filter((i) => i >= start))
    assert.ok(faces.size > 0)
    for (const i of faces)
      assert.equal(isolated.has(i), !!g.attributes.rootPin.getX(g.tipSources[i - start]))
  } finally {
    tree.dispose()
  }
})

test('Studio worker transfer preserves the lowest mobile root LOD', () => {
  const input = config('Weeping Willow')
  const direct = createTree(input)
  const { recipe } = direct
  const { data, buffers } = prepare('geometry', recipe)
  const geometry = hydrate('geometry', recipe, structuredClone(data, { transfer: buffers }))
  const studio = new ThreeJSTreeGen(input, { geometry })
  const options = { profile: 'mobile', count: 3, system: 'none' }
  const lowest = (tree) => createMeshLOD(tree, planTreeLODs(tree, options).levels.at(-1).factor)
  const expected = lowest(direct)
  const actual = lowest(studio)
  try {
    assert.equal(actual.stats.triangles, expected.stats.triangles)
    assert.deepEqual(actual.children[0].geometry.index.array, expected.children[0].geometry.index.array)
    assert.deepEqual(geometry.wood.rootBuds, direct.children[0].geometry.rootBuds)
  } finally {
    actual.dispose()
    expected.dispose()
    studio.dispose()
    direct.dispose()
  }
})

test('sculpted ground, props and higher detail keep every station along the root path', () => {
  const ground = { reach: 4, heights: Array.from({ length: 121 }, (_, i) => i % 11 === 6 ? 0.65 : 0) }
  const rock = {
    kind: 'rock',
    width: 1.34,
    height: 0.75,
    depth: 0.87,
    x: 1.23,
    z: 0.4,
    lift: -0.16,
    seed: 246,
  }
  for (const [rootSite, factor] of [
    [{ ...bank, props: [rock] }, 0.003],
    [{ ...bank, ground }, 0.003],
    [bank, 0.25],
  ]) {
    const tree = createTree(config('Weeping Willow', rootSite))
    try {
      const wood = tree.children[0].geometry
      const lod = createMeshLOD(tree, factor)
      const actual = supports(lod.children[0].geometry)
      for (const k of required(wood, true)) assert.ok(actual.has(k))
      lod.dispose()
    } finally {
      tree.dispose()
    }
  }
})
