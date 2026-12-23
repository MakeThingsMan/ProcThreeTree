import assert from 'node:assert/strict'
import test from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { grow, presets, rules } from '../src/index.js'
import { plantKind } from '../src/plants/catalog.js'
import { partKey } from '../editor/parts.js'

// Heights of all leaves, cards and flowers as a share of the plant's. A card is
// judged by its middle, everything else by its foot.
function heights({ foliage: { leafFrames } }, { height }) {
  const list = { leaf: [], shoot: [], organ: [] }
  const up = new Vector3()
  for (let i = 0; i < leafFrames.length; i += 11) {
    const kind = ['leaf', 'shoot', 'organ'][leafFrames[i + 10]]
    up.set(0, 1, 0).applyQuaternion(new Quaternion().fromArray(leafFrames, i + 4))
    const middle = kind === 'shoot' ? 0.5 * leafFrames[i + 9] * up.y : 0
    list[kind].push((leafFrames[i + 2] + middle) / height)
  }
  return list
}
const between = (list, low, high) => list.every((y) => y > low - 0.03 && y < high + 0.03)

for (const [species, look, kind] of [
  ['English Oak', {}, 'leaf'],
  // Needled twigs of a conifer are shoots, like branch cards.
  ['Norway Spruce', {}, 'shoot'],
  ['Coconut Palm', {}, 'leaf'],
  ['Weeping Willow', {}, 'leaf'],
  ['Common Lilac', {}, 'leaf'],
  ['English Oak', { branchCards: 'crossed' }, 'shoot'],
  ['Common Lilac', { branchCards: 'crossed' }, 'shoot'],
])
  test(`leaves of ${species}${look.branchCards ? ' on cards' : ''} can be limited from below and above`, () => {
    const p = rules({ species, ...look })
    const at = (change) => {
      const plant = grow({ species, ...look, ...change })
      return { ...heights(plant, p), triangles: plant.wood.index.count / 3 }
    }
    const full = at({})
    const count = full[kind].length
    assert.ok(count > 100)
    const low = at({ leafLow: 0.5 }), high = at({ leafHigh: 0.6 }), band = at({ leafLow: 0.45, leafHigh: 0.7 })
    for (const [{ [kind]: list, organ }, from, to] of [[low, 0.5, 9], [high, -9, 0.6], [band, 0.45, 0.7]]) {
      assert.ok(list.length > 0 && list.length < count)
      // Cards near a limit may lean out of it a little.
      const inside = list.filter((y) => between([y], from, to))
      assert.ok(inside.length > 0.98 * list.length, `${inside.length} of ${list.length}`)
      assert.ok(between(organ, from, to), 'flowers and fruit go with the leaves')
    }
    const wanted = full[kind].filter((y) => y > 0.52).length
    assert.ok(low[kind].length > 0.85 * wanted, 'and none are lost inside')
    const none = at({ leafLow: 0.5, leafHigh: 0.5 })
    assert.equal(none.leaf.length + none.shoot.length + none.organ.length, 0)
    // The branches stay. Twigs that were drawn on a card are built as wood.
    if (look.branchCards) assert.ok(none.triangles > full.triangles)
    else assert.equal(none.triangles, full.triangles)
  })

test('the limits belong to trees and shrubs with leaves, and only change the mesh', () => {
  for (const species of ['English Oak', 'Norway Spruce', 'Common Lilac']) {
    const p = rules({ species })
    assert.deepEqual([p.leafLow, p.leafHigh], [0, 1])
    const next = rules({ species, leafLow: 0.3 })
    assert.notEqual(partKey('geometry', p), partKey('geometry', next))
    for (const part of ['bark', 'leaf']) assert.equal(partKey(part, p), partKey(part, next))
    // They never cross.
    assert.equal(rules({ species, leafLow: 0.7, leafHigh: 0.3 }).leafHigh, 0.7)
  }
  for (const species of Object.keys(presets).filter((name) => ['grass', 'flower', 'crop', 'fern'].includes(plantKind[name])))
    assert.equal(rules({ species }).leafLow, undefined, species)
})
