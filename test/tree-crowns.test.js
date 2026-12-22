import test from 'node:test'
import assert from 'node:assert/strict'
import { grow } from '../src/grow.js'
import { rules } from '../src/rules.js'
import { generateMaps } from '../src/maps.js'
import { foliageProfile } from '../src/foliage.js'
import { crownDome, woodlandCrowns } from '../src/plants/woodlands.js'

const extent = ({ foliage }, height) => {
  const { array } = foliage.attributes.position
  let wide = 0,
    skirt = 0
  for (let i = 0; i < array.length; i += 3) {
    const reach = Math.hypot(array[i], array[i + 2])
    if (array[i + 1] > height * 0.85) wide = Math.max(wide, reach)
    else skirt = Math.max(skirt, reach)
  }
  return { wide, skirt }
}

test('broadleaf crowns round over at the top instead of flaring into a vase', () => {
  for (const species of ['Holm Oak', 'Coast Live Oak', 'White Beam', 'Horse Chestnut', 'Cape Mahogany']) {
    const p = rules({ species, detail: 'balanced' })
    const { wide, skirt } = extent(grow(p), p.height)
    assert.ok(wide < skirt * 0.9, `${species} ${wide} ${skirt}`)
    assert.deepEqual(grow(p).foliage.attributes.position.array, grow(p).foliage.attributes.position.array)
  }
  for (const species of ['Norway Spruce', 'American Holly', 'Baobab'])
    assert.equal(crownDome(woodlandCrowns[species], rules({ species: 'English Oak' })), 0, species)
})

test('shrubs rise on several slender stems', () => {
  for (const [species, stems] of [['Natal Plum', 9], ['Donkey Berry', 9], ['Kermes Oak', 7], ['Almond Willow', 7]]) {
    assert.equal(woodlandCrowns[species].stems, stems)
    const p = rules({ species, detail: 'balanced' })
    assert.ok(p.radius < p.height * 0.02, species)
    const { lodGrids, attributes } = grow(p).wood
    let offset = 0,
      feet = 0
    for (let i = 0; i < lodGrids.length; i += 3) {
      const count = (lodGrids[i] + 1) * (lodGrids[i + 1] + 1)
      const top = attributes.position.getY(offset + count - 1)
      if (lodGrids[i + 2] < 2 && attributes.position.getY(offset) < 0.03 * p.height && top > 0.3 * p.height) feet++
      offset += count
    }
    assert.ok(feet >= stems, `${species} ${feet}`)
  }
})

test('small leaves share the atlas with a leafy twig of the same blades', () => {
  for (const species of ['Kermes Oak', 'Silver Birch', 'Coihue', 'Monkey Thorn']) {
    const p = rules({ species, resolution: 128 })
    assert.ok(foliageProfile(p).twigs > 1, species)
    const { image } = generateMaps(p, 'leaf').albedo
    const cover = [0, 0]
    for (let y = 0; y < image.height / 2; y++)
      for (let x = 0; x < image.width; x++)
        if (image.data[4 * (y * image.width + x) + 3] > 127) cover[Math.floor((2 * x) / image.width)]++
    assert.ok(cover[1] > 200 && cover[1] !== cover[0], `${species} ${cover}`)
    // A graft takes the single blade and leaves the twigs on the donor tree.
    assert.equal(foliageProfile(rules({ species: 'English Oak', leafSource: species })).twigs, undefined)
  }
})

test('every stem of a shrub carries a bough at its tip', () => {
  for (const species of ['Candle Thorn', 'Natal Plum', 'Kermes Oak', 'Swamp Paperbark']) {
    const { rigLinks, lodGrids } = grow(rules({ species, detail: 'balanced' })).wood
    // Stems leave the collar of the first grid and are the only limbs that do.
    const stems = new Map([[0, 0]])
    for (let i = 3; i < lodGrids.length; i += 3) {
      if (lodGrids[i + 2] !== 1) continue
      const [parent, t] = [rigLinks[i], rigLinks[i + 1]]
      if (parent === 0 && t < 0.01) stems.set(i / 3, 0)
      else if (stems.has(parent)) stems.set(parent, Math.max(t, stems.get(parent)))
    }
    assert.equal(stems.size, woodlandCrowns[species].stems, species)
    for (const t of stems.values()) assert.ok(t > 0.97, `${species} ${t}`)
  }
})
