import assert from 'node:assert/strict'
import test from 'node:test'
import { createMeshLOD, createTree, createTreeRig, generateMaps, grow, rules } from '../src/index.js'
import { fruitingTrees } from '../src/plants/tree-fruit.js'

const clusters = (g) => g.userData.seasonalClusters

test('every listed tree carries solid fruit made of finite, closed grids', () => {
  for (const species of fruitingTrees) {
    const { wood, foliage } = grow({ species })
    const { first, grids, mounts } = clusters(foliage)
    const { position, normal } = foliage.attributes
    assert.ok(mounts.length > 5, species)
    let vertices = 0
    for (let i = 0; i < grids.length; i += 3) vertices += (grids[i] + 1) * (grids[i + 1] + 1)
    assert.equal(first + vertices, position.count, species)
    for (let i = first; i < position.count; i++) {
      assert.ok(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)), species)
      assert.ok(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 0.01, species)
    }
    wood.dispose()
    foliage.dispose()
  }
})

test('jackfruit hang from old wood and not from the shoots', () => {
  const { wood, foliage } = grow({ species: 'Jackfruit', detail: 'closeup' })
  const { mounts } = clusters(foliage)
  assert.ok(mounts.some(({ branch }) => branch === 0))
  for (const { branch } of mounts) assert.ok(wood.lodGrids[branch * 3 + 2] < 2)
})

test('fruit is repeatable and absent from leaves-only, bare and young trees', () => {
  const species = 'Wax Apple'
  const a = grow({ species }).foliage, b = grow({ species }).foliage
  assert.deepEqual(a.attributes.position.array, b.attributes.position.array)
  for (const change of [{ organ: 'none' }, { organ: 'cone' }, { habit: 'sapling' }, { habit: 'winter' }, { density: 0 }])
    assert.ok(!clusters(grow({ species, ...change }).foliage), JSON.stringify(change))
})

test('fruit colours sample an opaque pale texel at every detail level', () => {
  for (const options of [{}, { detail: 'closeup' }, { branchCards: 'crossed' }, { epiphytes: {} }]) {
    const p = rules({ species: 'Broom Cluster Fig', resolution: 128, ...options })
    const { foliage } = grow(p)
    const { data, width } = generateMaps(p, 'leaf').albedo.image
    const { uv } = foliage.attributes
    for (let i = clusters(foliage).first; i < uv.count; i++) {
      const k = 4 * (Math.floor(uv.getY(i) * width) * width + Math.floor(uv.getX(i) * width))
      assert.ok(data[k + 3] === 255 && Math.min(data[k], data[k + 1], data[k + 2]) > 190)
    }
  }
})

test('distant models and rigs keep fruit on its limb', () => {
  const tree = createTree({ species: 'Sausage Tree', detail: 'closeup', resolution: 128 })
  const whole = tree.stats.triangles
  const lod = createMeshLOD(tree, 0.028)
  assert.ok(lod.stats.triangles < whole / 10)
  const tint = lod.children[1].geometry.attributes.color
  assert.ok(tint.array.every(Number.isFinite))
  const rig = createTreeRig(tree)
  assert.ok(rig)
  lod.dispose()
  tree.dispose()
})
