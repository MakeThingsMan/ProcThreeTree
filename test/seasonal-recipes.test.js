import { seasonalRecipe, seasonWeather } from '../src/phenology.js'
import { rules } from '../src/rules.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createForestModel } from '../src/index.js'

test('July dogwood fruit keeps complete triangles in the close-up atlas', () => {
  const tree = createForestModel({
    species: 'Pagoda Dogwood', seed: 636310, detail: 'closeup', phenology: { day: 196 },
  })
  try {
    const crown = tree.children[1].geometry
    assert.equal(crown.index.count % 3, 0)
    assert.ok(crown.meshlets)
  } finally {
    tree.dispose()
  }
})

test('snow builds gradually and standing heads survive seed loss until maintenance', () => {
  for (let day = 335; day <= 344; day++) {
    const change = seasonWeather(day).snow - seasonWeather(day - 1).snow
    assert.ok(change > 0 && change < .16)
  }
  for (const species of ['Wild Bergamot', 'Gray-headed Coneflower', "Culver's Root", 'Rattlesnake Master']) {
    const recipe = phenology => seasonalRecipe(rules({ species, phenology }))
    assert.equal(recipe({ day: 84 }).season.seedFrac, 1)
    assert.equal(recipe({ day: 84, cutback: 79 }).season.seedFrac, 0)
    assert.ok(recipe({ day: 84, cutback: 79 }).height <= .1)
  }
})

test('winter heads lose their flowers and collect snow', () => {
  const recipe = day => seasonalRecipe(rules({ species: 'Gray-headed Coneflower', phenology: { day } }))
  assert.ok(recipe(227).season.flowerOpen > 0)
  assert.equal(recipe(324).season.snow, 0)
  assert.ok(recipe(15).season.snow > .7)
})

test('snow peaks in January and cut grasses grow back slowly', () => {
  assert.ok(seasonWeather(345).snow < seasonWeather(365).snow)
  assert.ok(seasonWeather(365).snow < seasonWeather(20).snow)
  assert.ok(seasonWeather(74).snow < seasonWeather(56).snow)
  for (const species of ['Big Bluestem', 'Indian Grass', 'Little Bluestem', 'Prairie Dropseed']) {
    const at = day => seasonalRecipe(rules({ species, phenology: { day, cutback: 79 } }))
    assert.ok(at(129).height < at(160).height * .3, species)
  }
})
