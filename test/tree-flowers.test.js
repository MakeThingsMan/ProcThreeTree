import test from 'node:test'
import assert from 'node:assert/strict'
import { createTree, generateMaps, getLeafTransforms, presets, rules } from '../src/index.js'
import { flowerColour, flowerOrgans, flowerSpecies, treeFlower } from '../src/tree-flowers.js'
import { flowerSpan } from '../src/tree-flower-geometry.js'

const native = (species) => treeFlower(rules({ species }))

test('every flower description belongs to a recipe and starts from its own values', () => {
  for (const species of flowerSpecies) {
    const p = rules({ species })
    const spec = treeFlower(p)
    assert.ok(spec, species)
    const own = flowerOrgans[species]
    if (own) assert.deepEqual([p.organDensity, p.organSize, p.organColour], own, species)
    if (spec.tips) assert.equal(presets[species].tips, spec.tips, species)
    const { unit, width, high } = flowerSpan(spec, p)
    assert.ok(unit > 0 && width > 0 && width <= 0.5 && high <= 1.001, species)
  }
})

test('organs, calendars and branch cards still decide whether a tree flowers', () => {
  const species = 'White Gardenia'
  assert.equal(treeFlower(rules({ species, organ: 'none' })), null)
  assert.equal(treeFlower(rules({ species, organ: 'cone' })), null)
  assert.equal(treeFlower(rules({ species, shape: 'oval' })), null)
  assert.equal(treeFlower(rules({ species, branchCards: 'crossed' })), null)
  assert.equal(treeFlower(rules({ species: 'English Oak' })), null)
  const edited = rules({ species: 'Jacaranda', tips: '#ffffff' })
  assert.equal(flowerColour(edited, native('Jacaranda')), '#ffffff')
  const dove = rules({ species: 'Dove Tree', organColour: '#112233' })
  assert.equal(flowerColour(dove, native('Dove Tree')), '#112233')
})

test('inflorescences are finite, repeatable and leave the foliage in place', () => {
  for (const species of ['Sacred Coral Tree', 'Dove Tree', 'Jaboticaba', 'Forest Elder', 'Coconut Palm']) {
    const [a, b] = [0, 1].map(() => createTree({ species, detail: 'closeup', resolution: 128 }))
    const g = a.children[1].geometry
    assert.ok(g.userData.organCount > 2, species)
    for (const key of ['position', 'normal', 'color', 'uv']) {
      assert.ok(g.attributes[key].array.every(Number.isFinite), species + ' ' + key)
      assert.deepEqual(g.attributes[key].array, b.children[1].geometry.attributes[key].array)
    }
    const plain = createTree({ species, organ: 'none', resolution: 128 })
    const balanced = createTree({ species, resolution: 128 })
    assert.deepEqual(balanced.children[0].geometry.attributes.position.array, plain.children[0].geometry.attributes.position.array)
    const sites = new Set(getLeafTransforms(plain).map((s) => String([...s.position])))
    for (const s of getLeafTransforms(balanced)) if (s.kind === 'leaf') assert.ok(sites.has(String([...s.position])), species)
    for (const tree of [a, b, plain, balanced]) tree.dispose()
  }
})

test('white blossoms are painted white on distant cards', () => {
  for (const species of ['White Gardenia', 'Star Magnolia', 'Common Hawthorn']) {
    const maps = generateMaps({ species, resolution: 256 }, 'leaf')
    const { data, width: n } = maps.albedo.image
    let count = 0,
      bright = 0
    for (let y = n / 2; y < n; y++)
      for (let x = 0; x < n; x++) {
        const k = 4 * (y * n + x)
        if (data[k + 3] < 128) continue
        count++
        const low = Math.min(data[k], data[k + 1], data[k + 2])
        if (low > 165 && Math.max(data[k], data[k + 1], data[k + 2]) - low < 40) bright++
      }
    assert.ok(count > n * n * 0.08, species)
    assert.ok(bright / count > 0.55, species + ' ' + bright / count)
    for (const map of Object.values(maps)) map.dispose()
  }
})
