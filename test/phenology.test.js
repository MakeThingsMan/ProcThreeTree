import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { assetCatalog, rules } from '../src/index.js'
import { seasonalRecipe } from '../src/phenology.js'
import { michiganRows } from '../src/plants/michigan.js'

test('dated shoots, crowns and overwintered fruit follow their own clocks', () => {
  const at = (species, day) => seasonalRecipe(rules({ species, phenology: { day } }))
  const shoot = at('Common Milkweed', 121)
  assert.ok(!shoot.season.resting && shoot.height > .1 && shoot.height < .25)
  const gold = at('American Witch-hazel', 293)
  assert.equal(gold.leaf, '#ffce29')
  assert.ok(gold.season.leafFrac > .5)
  const bloom = at('American Witch-hazel', 310).season
  assert.equal(bloom.leafFrac, 0)
  assert.equal(bloom.flowerOpen, 1)
  assert.ok(Math.abs(at('Common Milkweed', 152).height - .5) < .06)
  assert.equal(at('Lanceleaf Coreopsis', 121).season.rosette, true)
  assert.equal(at('Lanceleaf Coreopsis', 227).leaf, at('Lanceleaf Coreopsis', 191).leaf)
  assert.ok(at('Wild Blue Phlox', 141).season.flowerOpen)
  for (const day of [191, 293, 15]) assert.ok(at('Wild Blue Phlox', day).season.runnersOnly)
  assert.ok(at('Staghorn Sumac', 151).season.seedFrac)
  assert.ok(at('American Cranberrybush', 84).season.seedFrac)
})

const calendar = JSON.parse(readFileSync(new URL('../docs/phenology/michigan-phenology.json', import.meta.url)))
const ids = [188, 299, 307, 653, 654, 954, 958, 1004, 1006, 1007, 1008, ...michiganRows.map((_, i) => i + 1444)]
const habits = ['standing-tan', 'standing-dark-seedheads', 'collapses', 'evergreen', 'semi-evergreen',
  'woody-bare', 'woody-persistent-fruit', 'woody-evergreen']
const hex = /^#[0-9a-f]{6}$/i

test('Michigan calendar covers every local recipe and the three garden additions', () => {
  assert.equal(ids.length, 103)
  assert.deepEqual(Object.keys(calendar), ids.map(String))
  for (const id of ids) {
    const r = calendar[id]
    const fern = [1488, 1489, 1490].includes(id)
    const ordered = (...keys) => {
      let prev = 0
      for (const key of keys) {
        const day = r[key]
        assert.ok(Number.isInteger(day) && day > prev && day <= 365, `${id}: ${key}`)
        prev = day
      }
    }
    assert.equal(r.name, assetCatalog[id].name)
    assert.equal(r.taxon, assetCatalog[id].botanicalName)
    for (const key of ['guild', 'month_notes', 'fall_colour_note']) assert.ok(r[key]?.trim(), `${id}: ${key}`)
    assert.equal(r.guild === 'ferns', fern)
    assert.ok(['low', 'med', 'high'].includes(r.confidence))
    assert.ok(Array.isArray(r.sources) && r.sources.length > 0)
    for (const url of r.sources) assert.equal(new URL(url).protocol, 'https:')
    assert.ok(habits.includes(r.winter_habit))
    assert.match(r.fall_colour_hex, hex)
    assert.match(r.winter_colour_hex, hex)
    ordered('emerge', 'leafout_full', 'fall_colour_start', 'fall_colour_peak')
    if (r.winter_habit.endsWith('evergreen')) assert.equal(r.senesce, null)
    else ordered('fall_colour_peak', 'senesce')
    ordered('emerge', 'seed_start')
    if (r.seed_persist_until <= 59) ordered('seed_persist_until', 'emerge')
    else ordered('seed_start', 'seed_persist_until')
    const bloom = ['bud_start', 'bloom_start', 'bloom_peak', 'bloom_end']
    if (fern) {
      for (const key of [...bloom, 'flower_colour_hex']) assert.equal(r[key], null)
      assert.equal(r.height_progression.bloom_start, null)
    } else {
      ordered('emerge', ...bloom)
      if (id !== 1522) ordered('bloom_start', 'seed_start') // witch hazel ripens last year's crop
      assert.match(r.flower_colour_hex, hex)
    }
    for (const key of ['emerge_plus_14', 'emerge_plus_30', ...(fern ? [] : ['bloom_start'])]) {
      const h = r.height_progression[key]
      assert.ok(Number.isFinite(h) && h > 0 && h <= 1, `${id}: ${key}`)
    }
  }
})
