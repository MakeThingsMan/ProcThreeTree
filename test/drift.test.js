import test from 'node:test'
import assert from 'node:assert/strict'
import { community, communityGround, drift } from '../src/forest/michigan.js'
import { rules } from '../src/rules.js'

test('Michigan beds mix every layer with deterministic, distinct sibling seeds', () => {
  for (const [site, count] of [['prairie', 13], ['wet', 8], ['wood', 12]]) {
    const bed = community(site)
    assert.deepEqual(bed, community(site))
    assert.equal(new Set(bed.map(p => p.recipe.species)).size, count)
    assert.equal(new Set(bed.map(p => p.recipe.seed)).size, bed.length)
    for (const { x, z, recipe } of bed) {
      assert.ok(Number.isFinite(x + z))
      assert.equal(rules(recipe).seed, recipe.seed)
    }
  }
  const [{ recipe }] = drift([1007], 5, 219, .5)
  assert.equal(rules(recipe).arching, true)
  assert.equal(rules({ species: recipe.species }).arching, undefined)
})


test('colony centres are occupied and wet matrix excludes plumes', () => {
  const bed = drift([1483], 32, 614, .29)
  assert.equal(Math.hypot(bed[0].x, bed[0].z), 0)
  assert.ok(bed.some(p => p.recipe.sterile) && bed.some(p => !p.recipe.sterile))
  assert.ok(communityGround('prairie').dryness > .6)
  assert.ok(!community('wet').some(p => p.recipe.species === 'Tufted Hairgrass'))
})
