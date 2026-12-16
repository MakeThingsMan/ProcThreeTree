import assert from 'node:assert/strict'
import test from 'node:test'
import { generateMaps, rules } from '../src/index.js'
import { foliageProfile, leaflet } from '../src/foliage.js'
import { partKey } from '../editor/parts.js'

test('Kōwhai keeps both lateral leaflets with one pair and honours the terminal control', () => {
  for (const terminalLeaf of ['present', 'absent']) {
    const profile = foliageProfile(rules({ species: 'Kōwhai', leafPairs: 1, terminalLeaf }))
    const sample = {}
    for (const side of [-1, 1]) {
      leaflet(profile, 0.4, 0.45, side, 0, sample)
      assert.ok(sample.alpha && Number.isFinite(sample.vein))
    }
    leaflet(profile, 0.07, 0.949, 1, 0, sample)
    assert.equal(sample.alpha, terminalLeaf === 'present')
  }
})
test('flowering canopies keep independently coloured foliage and blossoms', () => {
  for (const species of ['Cherry Bloom', 'Jacaranda', 'Golden Trumpet Tree']) {
    const { data } = generateMaps({ species, resolution: 128, leaf: '#00ff00', tips: '#ff0000' }, 'leaf')
      .albedo.image
    const sums = [0, 0, 0, 0]
    for (let i = 0; i < 128 * 128; i++)
      if (data[4 * i + 3]) {
        const tile = Number(i % 128 >= 64) + 2 * Number(i >= 8192)
        sums[tile] += data[4 * i] - data[4 * i + 1]
      }
    assert.deepEqual(sums.map(Math.sign), [-1, -1, 1, 1], species)
  }
})
test('native profiles invalidate shared shape textures and respect user overrides', () => {
  const red = rules({ species: 'Red Maple' })
  const japanese = rules({ ...red, species: 'Japanese Maple' })
  assert.notEqual(partKey('leaf', red), partKey('leaf', japanese))
  assert.notEqual(foliageProfile(red).lobes, foliageProfile(japanese).lobes)
  assert.equal(foliageProfile({ ...red, shape: 'lance' }).lobes, undefined)
})
