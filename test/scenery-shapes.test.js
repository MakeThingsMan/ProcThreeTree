import test from 'node:test'
import assert from 'node:assert/strict'
import { createTree, createRock, grow, rules } from '../src/index.js'
import { morelPits } from '../src/nature/turned.js'

const position = (geometry) => geometry.attributes.position

test('bracket fungi are carried by wood that reaches the ground', () => {
  for (const species of ['Oyster Mushroom', 'Turkey Tail', 'Sulphur Shelf']) {
    const { wood, foliage } = grow(rules({ species }))
    // The host is drawn first: its bark and both ends.
    const grids = foliage.lodGrids,
      pos = position(foliage)
    const count = (grids[0] + 1) * (grids[1] + 1)
    let low = Infinity,
      high = -Infinity
    for (let i = 0; i < count; i++) {
      low = Math.min(low, pos.getY(i))
      high = Math.max(high, pos.getY(i))
    }
    foliage.computeBoundingBox()
    const { max } = foliage.boundingBox
    assert.ok(low < 0.05 * max.y, species)
    assert.ok(high > 0.6 * max.y, species)
    wood.dispose()
    foliage.dispose()
  }
})

test('morel pits wrap without a seam, so relief and texture stay aligned', () => {
  const pits = morelPits(1234)
  for (let t = 0.05; t < 1; t += 0.1) assert.ok(Math.abs(pits(0, t) - pits(1, t)) < 1e-9)
})

test('every scree block and drip column joins the body that carries it', () => {
  for (const species of ['Alpine Scree', 'Calcite Stalagmites', 'Limestone Stalactites']) {
    const rock = createRock({ species, resolution: 128 })
    const geometry = rock.children[0].geometry,
      pos = position(geometry),
      grids = geometry.lodGrids
    const { max } = rock.bounds
    const hanging = species.endsWith('Stalactites')
    let start = 0
    for (let i = 0; i < grids.length; i += 18) {
      const count = 6 * (grids[i] + 1) ** 2
      let low = Infinity,
        high = -Infinity
      for (let k = start; k < start + count; k++) {
        low = Math.min(low, pos.getY(k))
        high = Math.max(high, pos.getY(k))
      }
      start += count
      assert.ok(hanging ? high > max.y * 0.85 : low < max.y * 0.62, species + ' piece ' + i / 18)
    }
    assert.equal(start, pos.count)
    rock.dispose()
  }
})

test('rapeseed carries its flowers on side shoots above spaced stem leaves', () => {
  const model = createTree({ species: 'Rapeseed', detail: 'closeup', resolution: 128 })
  const pos = position(model.children[1].geometry),
    top = model.bounds.max.y
  let low = 0,
    wide = 0
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i))
    if (pos.getY(i) < top * 0.3) low = Math.max(low, r)
    if (pos.getY(i) > top * 0.85) wide = Math.max(wide, r)
  }
  assert.ok(low > 0.1 * top && wide > 0.08 * top)
  model.dispose()
})
