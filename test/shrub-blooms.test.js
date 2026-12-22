import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createTree } from '../src/index.js'
import { generateMaps } from '../src/maps.js'
import { shrubs } from '../src/plants/catalog.js'
import { grow } from '../src/grow.js'
import { shrubStyles, shrubLeaves, shrubHabits } from '../src/plants/shrub-styles.js'

const cards = (foliage) => {
  const { uv } = foliage.attributes
  let flowers = 0
  for (let i = 0; i < uv.count; i++) if (uv.getY(i) > 0.5) flowers++
  return flowers
}

test('every shrub flower style belongs to a catalogued shrub', () => {
  for (const table of [shrubStyles, shrubLeaves, shrubHabits])
    for (const name of Object.keys(table)) assert.ok(shrubs[name], name)
})

test('each flower form paints an opaque tile with a clear margin and repeats exactly', () => {
  const seen = new Set()
  for (const [species, style] of Object.entries(shrubStyles)) {
    for (const s of [style, style.fruit]) {
      const key = s?.form && s.form + (s.kind ?? '')
      if (!key || seen.has(key) || (s === style && style.fruit)) continue
      seen.add(key)
      const [a, b] = [0, 1].map(() => generateMaps({ species, resolution: 256 }, 'leaf').albedo.image)
      assert.deepEqual(a.data, b.data, species)
      let opaque = 0
      for (let y = 128; y < 256; y++)
        for (let x = 0; x < 128; x++) if (a.data[4 * (y * 256 + x) + 3] > 127) opaque++
      assert.ok(opaque > 0.08 * 128 * 128, `${species} ${key}: ${opaque}`)
      for (let x = 0; x < 128; x++) assert.equal(a.data[4 * (128 * 256 + x) + 3], 0, species)
    }
  }
  assert.ok(seen.size > 10)
})

test('shrub flowers respond to density, stay finite and never move wood', () => {
  for (const species of ['Bigleaf Hydrangea', 'Common Lilac', 'King Protea', 'Red Flowering Currant']) {
    const [full, sparse, none] = [1.15, 0.4, 0].map((density) => grow({ species, density }))
    assert.ok(full.foliage.attributes.position.array.every(Number.isFinite), species)
    assert.ok(cards(full.foliage) > cards(sparse.foliage), species)
    assert.equal(cards(none.foliage), 0)
    assert.deepEqual(full.wood.attributes.position.array, none.wood.attributes.position.array)
  }
})

test('close-up shrubs keep their painted flower heads', () => {
  const tree = createTree({ species: 'American Cranberrybush', detail: 'closeup', resolution: 256 })
  assert.equal(tree.children.length, 2)
  assert.ok(cards(tree.children[1].geometry) > 100)
  tree.dispose()
})

test('flower cards face the way they are lit', () => {
  // A front turned away from its normal is shaded as if lit from behind.
  for (const species of ['Bigleaf Hydrangea', 'Hairpin Banksia', 'Guelder Rose', 'King Protea', 'Rosemary']) {
    const { position, normal, uv } = grow({ species }).foliage.attributes
    const { index } = grow({ species }).foliage
    const at = (attribute, i) => new Vector3().fromBufferAttribute(attribute, i)
    let front = 0, back = 0
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k))
      if (uv.getY(a) <= 0.5) continue
      const face = at(position, b).sub(at(position, a)).cross(at(position, c).sub(at(position, a)))
      if (face.dot(at(normal, a)) > 0) front++
      else back++
    }
    assert.ok(front > 0 && back < 0.02 * front, `${species}: ${back} of ${front + back} turned away`)
  }
})
