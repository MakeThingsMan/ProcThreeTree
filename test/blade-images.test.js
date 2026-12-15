import test from 'node:test'
import assert from 'node:assert/strict'
import { generateMaps } from '../src/maps.js'
import { rules } from '../src/rules.js'
import { blades } from '../src/assets/michigan/blades.js'
import { grow } from '../src/grow.js'

test('sassafras interleaves all three image tiles and focuses a lobed shoot', () => {
  const { foliage } = grow({ species: 'Sassafras (Michigan)', detail: 'closeup', leafImages: true })
  const { uv } = foliage.attributes
  const tile = i => Math.floor(2 * uv.getX(i)) + 2 * Math.floor(2 * uv.getY(i))
  const { bladeStride, leafRange } = foliage.userData
  const first = Array.from({ length: 10 }, (_, i) => tile(i * bladeStride + 1))
  assert.deepEqual(first, [0, 2, 1, 0, 2, 1, 0, 2, 1, 0])
  assert.equal(tile(foliage.index.getX(leafRange[0])), 2)
})

test('image blades are opt-in and confined to Michigan hero atlases', () => {
  assert.equal(rules({ species: 'English Oak', detail: 'closeup', leafImages: true }).leafImages, undefined)
  for (const [species, images] of Object.entries(blades)) {
    assert.ok(JSON.stringify(images).length < 512000)
    assert.equal(rules({ species, leafImages: true }).leafImages, undefined)
    const input = { species, detail: 'closeup', resolution: 256 }
    const maps = generateMaps({ ...input, leafImages: true }, 'leaf')
    const old = generateMaps(input, 'leaf')
    assert.notDeepEqual(maps.albedo.image.data, old.albedo.image.data)
    assert.notDeepEqual(maps.normal.image.data, old.normal.image.data)
    assert.ok(maps.orm.image.data.some((v, i) => i % 4 === 3 && v < 200 && v > 0))
  }
})
