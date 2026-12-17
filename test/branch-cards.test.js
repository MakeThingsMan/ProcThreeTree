import assert from 'node:assert/strict'
import test from 'node:test'
import { createMeshLOD, createTree, generateMaps, getLeafTransforms, grow, rules } from '../src/index.js'
import { partKey } from '../editor/parts.js'

const oak = { species: 'English Oak', seed: 21, branches: 6, forks: 3, resolution: 128 }

test('shallow Araucaria crowns replace second-order terminal forks, not the main arms', () => {
  for (const species of ['Monkey Puzzle', 'Norfolk Island Pine']) {
    const full = grow({ ...oak, species })
    const cards = grow({ ...oak, species, branchCards: 'single' })
    assert.ok(cards.wood.index.count < full.wood.index.count, species)
    assert.ok(cards.leaves >= oak.branches, species)
  }
})

test('summer branch cards include ripe fruit after flowering', () => {
  for (const [species, day] of [['Pagoda Dogwood', 200], ['Serviceberry', 183]]) {
    const { data, width } = generateMaps({
      species, resolution: 256, branchCards: 'single', phenology: { day },
    }, 'leaf').albedo.image
    let fruit = 0
    for (let y = 0; y < width / 2; y++)
      for (let x = width / 2; x < width; x++) {
        const i = 4 * (y * width + x)
        if (data[i + 3] > 128 && data[i + 2] > data[i + 1] * 1.4) fruit++
      }
    assert.ok(fruit > 10, species)
  }
})

test('branch cards replace wood and foliage, retaining the cutout on recipe reload', () => {
  const original = createTree(oak)
  const tree = createTree({ ...oak, branchCards: 'single' })
  const copy = createTree(JSON.parse(JSON.stringify(tree.recipe)))
  assert.ok(tree.children[0].geometry.index.count < original.children[0].geometry.index.count)
  assert.ok(tree.stats.triangles < original.stats.triangles / 2)
  assert.deepEqual(getLeafTransforms(tree), getLeafTransforms(copy))
  const image = tree.maps.leaf.albedo.image
  assert.deepEqual(image.data, copy.maps.leaf.albedo.image.data)
  const alpha = (x, y) => image.data[4 * (y * image.width + x) + 3]
  assert.ok(alpha(96, 0) > 109)
  assert.equal(alpha(65, 0), 0)
  const edit = rules({ ...tree.recipe, cardLeaves: 9 })
  assert.notEqual(partKey('leaf', edit), partKey('leaf', tree.recipe))
  assert.throws(() => tree.rebuildGeometry(edit), /Material/)
  for (const t of [original, tree, copy]) t.dispose()
})

test('crossed shoots stay paired at the wind pivot and survive LOD thinning', () => {
  for (const species of ['River Red Gum', 'Blue Spruce', 'Staghorn Sumac']) {
    const tree = createTree({ ...oak, species, branchCards: 'crossed', detail: 'closeup' })
    const crown = tree.children[1].geometry
    const { leafFocus, leafRange } = crown.userData
    assert.ok(leafFocus.every(Number.isFinite) && leafFocus[3] > 0)
    assert.equal(leafRange[1], 2 * crown.index.count / tree.stats.leaves)
    assert.ok(leafRange[0] + leafRange[1] <= crown.index.count)
    const lod = createMeshLOD(tree, 0.035)
    for (const model of [tree, lod]) {
      const frames = getLeafTransforms(model)
      const { position, wind } = model.children[1].geometry.attributes
      const stride = position.count / frames.length
      assert.ok(frames.length > 0, species)
      for (let i = 0; i < frames.length; i += 2) {
        const base = stride * i
        assert.equal(frames[i].kind, 'shoot')
        assert.deepEqual(frames[i].position, frames[i + 1].position)
        assert.equal(wind.getX(base), 0)
        assert.equal(wind.getY(base), wind.getY(base + stride))
        for (const [axis, x] of frames[i].position.entries()) {
          const a = position.getComponent(base, axis)
          const b = position.getComponent(base + (model === tree ? 2 : 1), axis)
          assert.ok(Math.abs((a + b) / 2 - x) < 1e-5, species)
        }
      }
    }
    lod.dispose()
    tree.dispose()
  }
})
