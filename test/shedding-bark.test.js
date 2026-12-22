import test from 'node:test'
import assert from 'node:assert/strict'
import { barkField, barkSettings } from '../src/bark.js'
import { noiseSource } from '../src/noise.js'
import { grow, rules } from '../src/index.js'

function field(species) {
  const p = barkSettings(rules({ species }))
  return barkField(p.barkType, noiseSource(p.seed), 0, p)
}

test('shedding, flaking and ringed bark repeats across the texture seam', () => {
  for (const species of ['Yellow Birch', 'Broad-leaved Paperbark', 'Gumbo Limbo', 'Lacebark Pine',
    'American Sycamore', 'Shagbark Hickory', 'Tamboti', 'Tibetan Cherry', 'Açaí Palm', 'Licuri Palm',
    'Cavanillesia platanifolia', 'Operculicarya pachypus', 'Hackberry', 'Kauri', 'Ant Tree', 'Dahurian Birch',
    'Sandbox Tree', 'Sweet Birch', 'European Aspen', 'Madagascar Cycad']) {
    const sample = field(species)
    let low = Infinity, high = -Infinity
    for (let i = 0; i < 1024; i++) {
      const u = ((i % 32) + 0.3) / 32, v = (Math.floor(i / 32) + 0.7) / 32
      const { relief, stain } = sample(u, v)
      const wrapped = sample(u + 1, v - 2)
      assert.ok(Math.abs(relief - wrapped.relief) < 1e-7, species)
      assert.ok(Math.abs(stain - wrapped.stain) < 1e-7, species)
      low = Math.min(low, relief)
      high = Math.max(high, relief)
    }
    assert.ok(high - low > 0.08, species)
  }
})

test('knobs and spines are repeatable geometry on armed trunks only', () => {
  const small = (species) => {
    const { wood } = grow({ species })
    const grids = wood.lodGrids
    let armed = 0
    for (let i = 0; i < grids.length; i += 3)
      if (grids[i + 2] === 4 && ((grids[i] === 2 && grids[i + 1] === 6) || (grids[i] === 1 && grids[i + 1] === 2)))
        armed++
    return { armed, wood }
  }
  const first = small('Knob Thorn')
  const again = small('Knob Thorn')
  assert.ok(first.armed > 30)
  assert.deepEqual(first.wood.attributes.position.array, again.wood.attributes.position.array)
  assert.ok(small('Peach Palm').armed > 200)
  assert.equal(small('Monkey Thorn').armed, 0)
})

test('stems of clumping palms rise from separate points on the ground', () => {
  for (const species of ['Açaí Palm', 'Golden Cane Palm']) {
    const { wood } = grow({ species })
    const { array } = wood.attributes.position
    const feet = []
    let start = 0
    for (let i = 0; i < wood.lodGrids.length; i += 3) {
      const [rows, sides] = wood.lodGrids.slice(i, i + 2)
      const n = sides + 1
      let x = 0, y = 0, z = 0
      for (let k = 0; k < n; k++) {
        x += array[3 * (start + k)] / n
        y += array[3 * (start + k) + 1] / n
        z += array[3 * (start + k) + 2] / n
      }
      let top = 0
      for (let k = start; k < start + (rows + 1) * n; k++) top = Math.max(top, array[3 * k + 1])
      if (y < 0.03 && top > 2) feet.push([x, z])
      start += (rows + 1) * n
    }
    assert.ok(feet.length >= 3, species)
    const { radius } = rules({ species })
    for (const [x, z] of feet.slice(1)) assert.ok(Math.hypot(x - feet[0][0], z - feet[0][1]) > radius, species)
  }
})
