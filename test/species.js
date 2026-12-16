import assert from 'node:assert/strict'
import test from 'node:test'
import { createTree, presets } from '../src/index.js'
import { cover } from '../src/plants/catalog.js'
import { foliageProfiles } from '../src/foliage.js'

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

function checkAtlas(name, { data, width }) {
  assert.ok(foliageProfiles[name] || cover[name], name)
  const cell = width / 2
  const area = [0, 0, 0, 0]
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      if (!data[(y * width + x) * 4 + 3]) continue
      assert.ok(
        x % cell > 0 && x % cell < cell - 1 && y % cell > 0 && y % cell < cell - 1,
        name + ' atlas padding',
      )
      area[Number(x >= cell) + 2 * Number(y >= cell)]++
    }
  assert.ok(
    area.every((a) => a > 170 && a < cell * cell * 0.93),
    name + ': ' + area,
  )
}

export function checkSpecies(shard) {
  const names = Object.keys(presets).filter((_, i) => i % shards === shard - 1)
  test(`species ${shard}/${shards} produce finite indexed meshes and valid materials`, () => {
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
      if (tree.recipe.asset !== 'nature') checkAtlas(species, tree.maps.leaf.albedo.image)
      tree.dispose()
    }
  })
}
