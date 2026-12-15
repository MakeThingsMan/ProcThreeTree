import assert from 'node:assert/strict'
import test from 'node:test'
import { createTree, presets } from '../src/index.js'

// Builds every preset, which takes minutes on one core. Node runs test files in parallel,
// so species-1 to species-4 each take every fourth preset.
export const shards = 4

// Plain loops. Array callbacks over these buffers cost more than growing the plant.
function inRange(values, limit) {
  for (let i = 0; i < values.length; i++) if (!(values[i] < limit)) return false
  return true
}
function finite(values) {
  for (let i = 0; i < values.length; i++) if (!Number.isFinite(values[i])) return false
  return true
}

export function checkSpecies(shard) {
  const names = Object.keys(presets).filter((_, i) => i % shards === shard - 1)
  test(`species ${shard}/${shards} produce finite indexed meshes and valid materials`, () => {
    assert.ok(names.length > 300)
    for (const species of names) {
      const tree = createTree({ species, resolution: 128 })
      assert.ok(tree.stats.leaves > 0 && tree.stats.triangles > 0, species)
      for (const { geometry: g } of tree.children) {
        assert.ok(inRange(g.index.array, g.attributes.position.count), species)
        for (const attr of Object.values(g.attributes)) assert.ok(finite(attr.array), species)
      }
      assert.equal(
        tree.maps.bark.albedo.image.width,
        tree.recipe.planes || tree.recipe.asset === 'nature' ? 1 : 128,
        species,
      )
      tree.dispose()
    }
  })
}
