import assert from 'node:assert/strict'
import test from 'node:test'
import { createTree, createMeshLOD, findSpecies } from '../src/index.js'
import { specimenDetail } from '../editor/detail.js'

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
