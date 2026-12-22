import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { grow, rules, assetCatalog } from '../src/index.js'

const model = (species, detail = 'balanced') => {
  const { wood, foliage } = grow(rules({ species, detail }))
  wood.dispose()
  return foliage
}
const hash = (g) => createHash('sha256').update(g.attributes.position.array).digest('hex')

test('barrel and column cacti wear a coat of spines on their ribs', () => {
  // A spine is a one by one grid. The coat must stay dense at normal detail.
  for (const [species, least] of [
    ['Golden Barrel Cactus', 2500],
    ['Fishhook Barrel', 1200],
    ['Saguaro', 1500],
    ['Silver Torch', 6000],
    ['Mandacaru', 2000],
  ]) {
    const g = model(species)
    let spines = 0
    for (let i = 0; i < g.lodGrids.length; i += 3)
      if (g.lodGrids[i] === 1 && g.lodGrids[i + 1] === 1) spines++
    assert.ok(spines >= least, `${species}: ${spines}`)
    g.dispose()
  }
})

test('reworked arid and tropical plants stay deterministic, finite and light', () => {
  const names = [
    ['Old Man Cactus', 40000],
    ['Jade Plant', 33000],
    ['Banana', 14000],
    ['Monstera', 13500],
    ['Torch Ginger', 15000],
    ['White Moth Orchid', 10500],
    ['Spanish Moss', 18000],
    ['Hanging Lobster Claw', 8500],
    ['Grass Tree', 13500],
    ['Chinese Peony', 20000],
    ['Japanese Wisteria', 45000],
  ]
  for (const [species, limit] of names) {
    assert.ok(assetCatalog.some((a) => a.name === species), species)
    const a = model(species),
      b = model(species)
    assert.equal(hash(a), hash(b), species)
    for (const attr of Object.values(a.attributes)) assert.ok(attr.array.every(Number.isFinite), species)
    assert.ok(a.index.count / 3 <= limit, `${species}: ${a.index.count / 3}`)
    a.dispose()
    b.dispose()
  }
})
