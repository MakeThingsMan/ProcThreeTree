import assert from 'node:assert/strict'
import test from 'node:test'
import { assetCatalog, countryCatalog, countrySource, grow, rules } from '../src/index.js'
import { southAfricanTrees } from '../src/plants/countries/south-african-trees.js'
import { barkField } from '../src/bark.js'
import { noiseSource } from '../src/noise.js'
import { generateMaps } from '../src/maps.js'

test('South African trees have independent native records and illustrated accounts', () => {
  const sources = assetCatalog.map((p) => countrySource(p.botanicalName))
  const accounts = new Set()
  assert.equal(southAfricanTrees.length, 200)
  for (const [i, tree] of southAfricanTrees.entries()) {
    const item = assetCatalog[1837 + i]
    assert.equal(tree.id, item.id)
    assert.equal(tree.name, item.name)
    assert.ok(item.isTree && countryCatalog['south-africa'].native.includes(item), tree.latin)
    const source = sources[item.id]
    assert.ok(source && sources.indexOf(source) === sources.lastIndexOf(source), tree.latin)
    assert.match(tree.source, /^https:\/\/(treesa\.org|www\.zimbabweflora\.co\.zw)\//)
    accounts.add(tree.source)
  }
  assert.equal(accounts.size, 200)
})

test('leaf atlases distinguish paired blades from joined lobes of different depths', () => {
  function blade(species) {
    const { albedo, orm, normal } = generateMaps({ species, resolution: 256 }, 'leaf')
    const { data, width } = albedo.image
    for (const texture of [albedo, orm, normal]) texture.dispose()
    return (x, y) => data[4 * (Math.floor(y * 128) * width + Math.floor(x * 128)) + 3] > 127
  }
  const torch = blade('Torchwood')
  const deep = blade('Kei White Bauhinia')
  const shallow = blade("Camel's Foot")
  for (const x of [.29, .71]) assert.ok(torch(x, .58) && deep(x, .58) && shallow(x, .58))
  assert.ok(!torch(.5, .44) && deep(.5, .44))
  assert.ok(!deep(.5, .63) && shallow(.5, .63))
})

test('terminal leaf clusters survive mesh generation', () => {
  const clustered = southAfricanTrees.filter((p) => p.crown?.rosette)
  assert.equal(clustered.length, 7)
  for (const { name } of clustered) {
    const { foliage } = grow({ species: name })
    assert.ok(foliage.userData.rosettes && foliage.index.count, name)
    assert.ok(foliage.attributes.position.array.every(Number.isFinite))
  }
})

test('raised thorn bases repeat across UV seams and differ from ordinary cork', () => {
  for (const species of ['Knob Thorn', 'Small Knobwood', 'Sacred Coral Tree']) {
    const p = rules({ species })
    const noise = noiseSource(p.seed)
    const bark = barkField(p.barkType, noise, 0, p)
    const plain = barkField(p.barkType, noise, 0)
    let raised = 0
    for (let i = 0; i < 4096; i++) {
      const u = (i % 64) / 64
      const v = Math.floor(i / 64) / 64
      const { relief } = bark(u, v)
      assert.ok(Math.abs(relief - bark(u - 1, v + 2).relief) < 1e-8)
      if (relief > plain(u, v).relief + .3) raised++
    }
    assert.ok(raised > 20, species)
  }
})
