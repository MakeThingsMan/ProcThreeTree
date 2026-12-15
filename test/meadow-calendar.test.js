import test from 'node:test'
import assert from 'node:assert/strict'
import calendar from '../docs/phenology/michigan-phenology.json' with { type: 'json' }
import { seasonalRecipe } from '../src/phenology.js'
import { rules } from '../src/rules.js'

test('meadow heads outlast seed release, but not maintenance', () => {
  for (const { name: species, bloom_peak } of Object.values(calendar)) {
    const adult = rules({ species })
    assert.equal(seasonalRecipe(adult), adult)
    const at = (day, cutback) => seasonalRecipe({ ...adult, phenology: { day, cutback } })
    const march = at(74).season
    if (!march.meadow) continue
    assert.ok(at(bloom_peak).season.flowerOpen > 0, species)
    if (!march.winter.startsWith('standing')) continue
    assert.equal(at(15).season.seedFrac, 1, species)
    assert.equal(march.seedFrac, 1, species)
    assert.equal(at(79, true).season.seedFrac, 0, species)
  }
})
