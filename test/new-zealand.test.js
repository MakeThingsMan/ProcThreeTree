import assert from 'node:assert/strict'
import test from 'node:test'
import { assetCatalog, countryCatalog, countrySource, grow } from '../src/index.js'
import { newZealand } from '../src/plants/countries/new-zealand/index.js'

test('New Zealand additions have their own native records, notes and references', () => {
  const sources = assetCatalog.map((p) => countrySource(p.botanicalName))
  const { native } = countryCatalog['new-zealand']
  assert.equal(newZealand.length, 100)
  assert.equal(new Set(newZealand.map((p) => p.note)).size, 100)
  for (const [i, plant] of newZealand.entries()) {
    const item = assetCatalog[2037 + i]
    assert.equal(plant.id, item.id)
    assert.equal(plant.name, item.name)
    assert.ok(native.includes(item), plant.latin)
    assert.equal(sources.filter((s) => s === sources[item.id]).length, 1, plant.latin)
    assert.ok(plant.note.length > 40 && !plant.note.includes('STARTER'), plant.name)
  }
})

test('every New Zealand plant grows the same finite geometry from the same seed', () => {
  const bounds = ({ wood, foliage }) =>
    [wood, foliage].filter(Boolean).map((g) => {
      const { array } = g.attributes.position
      assert.ok(array.every(Number.isFinite))
      let sum = 0
      for (let i = 0; i < array.length; i++) sum += array[i] * ((i % 97) + 1)
      return [array.length, g.index?.count, sum]
    })
  for (const { name } of newZealand)
    assert.deepEqual(bounds(grow({ species: name })), bounds(grow({ species: name })), name)
})
