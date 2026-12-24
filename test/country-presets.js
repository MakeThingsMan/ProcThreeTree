import assert from 'node:assert/strict'
import test from 'node:test'
import { createMeshLOD, createTree } from '../src/index.js'
import { countryPlants } from '../src/plants/countries/index.js'
import { specimenDetail } from '../editor/detail.js'

// Builds every country preset at two levels of detail. As with species.js, each of
// country-presets-1 to country-presets-3 takes a share so that they run side by side.
export const shards = 3

export function checkCountryPresets(shard) {
  test(`country presets ${shard}/${shards} retain finite geometry, materials and occupied textures in each detail path`, () => {
    const plants = countryPlants.filter((_, i) => i % shards === shard - 1)
    assert.ok(plants.length)
    for (const { name, natureKind } of plants) {
      for (const detail of new Set([specimenDetail(name), 'balanced'])) {
        const t = createTree({ species: name, resolution: 128, detail })
        assert.ok(t.stats.triangles > 0, name)
        const data = t.maps.leaf.albedo.image.data
        assert.ok(
          data.some((x, i) => i % 4 === 3 && x > 126),
          name,
        )
        const lod = createMeshLOD(t, 0.028)
        for (const m of [t, lod]) {
          const mesh = m.children[1]
          assert.ok(mesh.geometry.index.count > 0, name)
          assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite), name)
          assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite), name)
          const weights = mesh.geometry.attributes.wind.array
          assert.equal(
            // A whole plant with one phase sways without leaf flutter.
            weights.some((w, i) => i % 4 === 0 && w > 0 && (t.recipe.planes ? weights[i + 3] === 0 : weights[i + 3] > 0)),
            !['cactus', 'succulent'].includes(natureKind),
            name + ' wind',
          )
          assert.ok(mesh.material.map, name)
        }
        lod.dispose()
        t.dispose()
      }
    }
  })
}
