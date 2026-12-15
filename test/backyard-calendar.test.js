import { seasonalRecipe, seasonWeather } from '../src/phenology.js'
import { rules } from '../src/rules.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readProject } from '../editor/projects.js'
import { createForestModel, grow, planForest } from '../src/index.js'

test('July dogwood fruit keeps complete triangles in the backyard close-up atlas', () => {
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

const project = JSON.parse(readFileSync(new URL('../docs/beds/oudolf-backyard.json', import.meta.url)))
test('backyard calendar keeps the survey and dates every active model', () => {
  const { config, species } = readProject(project)
  for (const day of [15, 79, 95, 121, 152, 191, 227, 263, 293, 319]) {
    const { models, instances } = planForest({}, { ...config, species, phenology: { day, cutback: 79 } })
    const active = new Set(instances.map(i => i.model))
    assert.equal(new Set([...active].map(i => models[i].species)).size, 25)
    assert.equal(instances.length, 911)
    for (const [i, item] of instances.entries()) {
      const m = models[item.model]
      assert.equal(m.phenology.siteDay, day)
      assert.equal(m.phenology.cutback, 79)
      assert.equal(item.x, config.placements[i].x - 10)
      assert.equal(item.z, config.placements[i].z - 7)
    }
  }
})
test('bergamot keeps its upstream default; dated heads have a separate winter form', () => {
  const species = 'Wild Bergamot'
  const positions = phenology => grow({species, phenology}).foliage.attributes.position.array
  assert.deepEqual(positions(undefined), positions(false))
  assert.ok(positions({day: 206}).length > positions({day: 15}).length)
})

test('summer drupes are geometry and winter clumps narrow without moving roots', () => {
  const fruit = day => grow({ species: 'Pagoda Dogwood', phenology: { day } }).foliage
  const july = fruit(191), june = fruit(153)
  assert.ok(july.userData.fruitClusters > 0)
  assert.ok(july.attributes.position.count > june.attributes.position.count)
  assert.equal(fruit(293).userData.fruitClusters, undefined)
  const spread = day => seasonalRecipe(rules({ species: 'Prairie Dropseed', phenology: { day } })).spread
  assert.ok(spread(15) < spread(227))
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

test('dated winter blades vary within the summer footprint and survive New Year without a scale jump', () => {
  const { config, species } = readProject(project)
  const clumps = day => {
    const { instances, models } = planForest({}, { ...config, species, phenology: { day, cutback: 79 } })
    return instances.filter(item => models[item.model].species === 'Prairie Dropseed')
  }
  const summer = clumps(227), winter = clumps(365)
  assert.deepEqual(winter, clumps(1))
  assert.ok(new Set(winter.map(item => item.lean)).size > 100)
  for (const [i, item] of winter.entries()) {
    assert.ok(item.height >= .82 && item.height <= 1.18)
    assert.ok(item.width < summer[i].width && item.depth < summer[i].depth)
  }
  const recipe = day => seasonalRecipe(rules({ species: 'Gray-headed Coneflower', phenology: { day } }))
  assert.ok(recipe(227).season.flowerOpen > 0)
  assert.equal(recipe(324).season.snow, 0)
  assert.ok(recipe(15).season.snow > .7)
})

test('late drift spread needs both the dated survey and the afternoon look', () => {
  const { config, species } = readProject(project)
  const plan = (look, phenology) => planForest({}, { ...config, species, look, phenology }).instances
  assert.deepEqual(plan('afternoon'), plan(undefined))
  const date = { day: 258, cutback: 79 }
  const original = plan(undefined, date)
  plan('afternoon', date).forEach(({ x, z, width }, i) => {
    assert.equal(x, original[i].x)
    assert.equal(z, original[i].z)
    const drift = [1469, 1471, 1508].includes(config.placements[i].id)
    assert.equal(width, original[i].width * (drift ? 1.66 : 1))
  })
})

test('afternoon survey preserves the three late repeats and the January maximum', () => {
  const { config } = readProject(project)
  assert.equal(config.look, 'afternoon')
  for (const id of [1469, 1471, 1508]) assert.equal(config.placements.filter(p => p.id === id).length, 28)
  assert.ok(seasonWeather(345).snow < seasonWeather(365).snow)
  assert.ok(seasonWeather(365).snow < seasonWeather(20).snow)
  assert.ok(seasonWeather(74).snow < seasonWeather(56).snow)
  for (const species of ['Big Bluestem', 'Indian Grass', 'Little Bluestem (Michigan)', 'Prairie Dropseed']) {
    const at = day => seasonalRecipe(rules({ species, phenology: { day, cutback: 79 } }))
    assert.ok(at(129).height < at(160).height * .3, species)
  }
})
