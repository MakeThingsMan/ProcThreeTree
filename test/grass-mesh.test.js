import assert from 'node:assert/strict'
import test from 'node:test'
import { createTree, createMeshLOD, findSpecies } from '../src/index.js'
import { specimenDetail } from '../editor/detail.js'
import { objSnapshot } from '../editor/model-export.js'

test('OBJ grass tint baking does not flatten crop patterns', () => {
  const tree = createTree({ species: 'Watermelon', detail: 'closeup', resolution: 128 })
  assert.equal(objSnapshot(tree), tree)
  tree.dispose()
})

test('close-up grass bakes its vertex tints into the OBJ atlas without changing the source', () => {
  const tree = createTree({ species: 'Wood Millet', detail: 'closeup', resolution: 256 })
  const snapshot = objSnapshot(tree)
  const mesh = snapshot.children[1].geometry
  assert.ok(mesh.attributes.color.array.every((x) => x === 1))
  assert.ok(tree.children[1].geometry.attributes.color.array.some((x) => x !== 1))
  assert.notDeepEqual(snapshot.maps.leaf.albedo.image.data, tree.maps.leaf.albedo.image.data)
  tree.dispose()
})

test('OBJ grass remaps opacity and packed height with the tinted surface', () => {
  const tree = createTree({ species: 'Wood Millet', detail: 'closeup', resolution: 256 })
  const { albedo, orm } = tree.maps.leaf
  for (let i = 0; i < 256 * 256; i++) {
    albedo.image.data[i * 4 + 3] = i % 256
    orm.image.data[i * 4 + 3] = i >> 8
  }
  const { leaf } = objSnapshot(tree).maps
  const corner = (128 * 256 + 128) * 4 + 3
  assert.equal(leaf.albedo.image.data[corner], 130)
  assert.equal(leaf.orm.image.data[corner], 130)
  tree.dispose()
})

test('every full grass specimen has rooted 3D foliage and a populated reduced atlas', () => {
  for (const { name: species } of findSpecies({ kind: 'grass' })) {
    const tree = createTree({ species, detail: specimenDetail(species), resolution: 128 })
    const mesh = tree.children[1].geometry
    assert.ok(tree.stats.triangles > 1000 && tree.stats.triangles < 100000, species)
    assert.ok(mesh.attributes.position.array.every(Number.isFinite), species)
    assert.ok(tree.bounds.min.y < 0.01 && tree.bounds.max.y > tree.recipe.height * 0.6, species)
    const { data, width } = tree.maps.leaf.albedo.image
    for (let panel = 0; panel < 3; panel++) {
      let opaque = 0
      const half = width / 2
      for (let j = 0; j < half; j++)
        for (let i = 0; i < half; i++) {
          const k = (j + (panel >> 1) * half) * width + i + (panel % 2) * half
          if (data[4 * k + 3] > 128) opaque++
        }
      assert.ok(opaque > 30, species)
    }
    const lod = createMeshLOD(tree, 0.028)
    assert.equal(lod.stats.triangles, 4, species)
    lod.dispose()
    tree.dispose()
  }
})
