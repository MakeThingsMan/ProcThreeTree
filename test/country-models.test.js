import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import {
  assetCatalog,
  createTree,
  createMeshLOD,
  findAssets,
  grow,
  nativeCountries,
  planForest,
  rules,
  studyReference,
} from '../src/index.js'
import { countryPlants } from '../src/plants/countries/index.js'
import { specimenDetail } from '../editor/detail.js'
import { collections, countryPalettes } from '../editor/catalog.js'

test('Bohemian winter preserves evergreen needles, not catkins or spring flowers', () => {
  const model = (id, day, density) =>
    grow({ species: assetCatalog[id].name, detail: 'closeup', phenology: { day }, density })
  for (const id of [1745, 1746]) assert.ok(model(id, 10).foliage.index.count)
  for (const id of [1741, 1742]) {
    assert.equal(model(id, 10).foliage.index.count, 0)
    assert.ok(model(id, 108).foliage.userData.seasonalClusters.mounts.length)
    assert.equal(model(id, 108, 0).foliage.index.count, 0)
  }
  const height = (day) => {
    const { foliage } = model(1798, day)
    foliage.computeBoundingBox()
    return foliage.boundingBox.max.y
  }
  assert.ok(height(195) < height(77) * .1)
})

test('leaves only suppresses seasonal catkins, flowers and fruit without losing leaves', () => {
  for (const [species, day] of [['Basket Willow', 92], ['Bohemian Whitebeam', 134], ['Bohemian Whitebeam', 270]]) {
    const options = { species, phenology: { day } }
    const native = grow(options).foliage
    const leaves = grow({ ...options, organ: 'none' }).foliage
    assert.ok(native.userData.seasonalClusters.mounts.length)
    assert.equal(leaves.userData.seasonalClusters, undefined)
    assert.ok(leaves.index.count > 0 && leaves.index.count < native.index.count)
  }
})

test('mezereon blossoms on bare stems before the spring leaves emerge', () => {
  const { foliage } = grow({ species: 'Mezereon', phenology: { day: 64 } })
  const { uv } = foliage.attributes
  assert.ok(uv.count)
  for (let i = 0; i < uv.count; i++) assert.ok(uv.getY(i) > .5)
})

test('farm searches preserve recipe names when taxonomic names change', () => {
  for (const search of ['Scorzonera', 'Scorzonera hispanica', 'Pseudopodospermum hispanicum']) {
    assert.ok(findAssets({ search }).includes(assetCatalog[1690]), search)
  }
  assert.equal(assetCatalog[1690].name, 'Scorzonera')
})

test('quince adds distinct blossom and fruit geometry to its summer canopy', () => {
  const [winter, bloom, summer, harvest] = [10, 136, 190, 262].map((day) => {
    const { foliage } = grow({ species: "Quince 'Vranja'", phenology: { day } })
    return foliage.index.count
  })
  assert.equal(winter, 0)
  assert.ok(summer > 0 && bloom > summer && harvest > summer)
  assert.notEqual(bloom, harvest)
})

test('orchard LODs preserve both the leaf grid and the seasonal clusters', () => {
  for (const detail of ['balanced', 'closeup']) {
    for (const day of [136, 262]) {
      const tree = createTree({ species: "Quince 'Vranja'", detail, resolution: 128, phenology: { day } })
      const lod = createMeshLOD(tree, .028)
      const { uv, position } = lod.children[1].geometry.attributes
      assert.ok(position.array.every(Number.isFinite))
      assert.ok(uv.count > 4 * lod.stats.leaves)
      assert.equal(uv.getX(uv.count - 1), .25)
      assert.equal(uv.getY(uv.count - 1), .25)
      const { mounts } = tree.children[1].geometry.userData.seasonalClusters
      const { lodGrids } = tree.children[0].geometry
      const retained = mounts.filter(({ branch }) => lodGrids[branch * 3 + 2] < 3)
      assert.ok(retained.length > 0 && retained.length < mounts.length)
      // Each retained stalk starts at the original tip; no other stalks survive.
      const source = tree.children[1].geometry.attributes.position
      const starts = new Set(position.array.subarray(12 * lod.stats.leaves))
      for (const mount of mounts)
        assert.equal(starts.has(source.getX(mount.start)), retained.includes(mount))
      lod.dispose()
      tree.dispose()
    }
  }
})

test('ripe skirret replaces open florets in both geometry and cutouts', () => {
  const [flower, seed] = ['natural', 'ripe'].map((variant) =>
    createTree({ species: 'Skirret', variant, detail: 'closeup', resolution: 128 }),
  )
  assert.ok(seed.stats.triangles < flower.stats.triangles)
  assert.notDeepEqual(seed.maps.leaf.albedo.image.data, flower.maps.leaf.albedo.image.data)
  flower.dispose()
  seed.dispose()
})

test('sparse marjoram keeps its stem count from buds through flowering', () => {
  const patch = (day, variant) =>
    grow({ species: 'Wild Marjoram', detail: 'closeup', variant, phenology: { day } }).leaves
  assert.equal(patch(155, 'sparse'), patch(200, 'sparse'))
  assert.ok(patch(155, 'sparse') < patch(155, 'natural'))
})

test('deciduous climbers retain bare stems over winter, unlike annual sweet peas', () => {
  for (const species of ['Wild Honeysuckle', "Hardy Kiwi 'Issai'", "Old Man's Beard", "Sweet Pea 'Cathy'"]) {
    const [winter, summer] = [12, 190].map((day) =>
      grow({ species, detail: 'closeup', phenology: { day } }).foliage)
    winter.computeBoundingBox()
    summer.computeBoundingBox()
    const ratio = winter.boundingBox.max.y / summer.boundingBox.max.y
    if (species.startsWith('Sweet Pea')) assert.ok(ratio < .1)
    else {
      assert.ok(ratio > .75, species)
      assert.ok(winter.index.count < summer.index.count, species)
      const bare = winter.attributes.position.array
      let matched = 0
      for (const value of summer.attributes.position.array)
        if (value === bare[matched]) matched++
      assert.equal(matched, bare.length, species)
    }
  }
})

test('Goji uses both its purple flower and red berry tiles during their overlap', () => {
  for (const day of [190, 232, 280]) {
    const tree = createTree({ species: 'Goji', phenology: { day }, resolution: 128 })
    const { uv } = tree.children[1].geometry.attributes
    const { data, width } = tree.maps.leaf.albedo.image
    const sampled = new Set()
    for (let i = 0; i < uv.count; i++) {
      if (uv.getY(i) > .5) sampled.add(Math.floor(uv.getX(i) * 2))
    }
    // Flowers and berries only share the atlas while both are on the plant.
    assert.equal(sampled.size, day === 232 ? 2 : 1)
    for (const tile of sampled) {
      let redMinusBlue = 0
      for (let y = width / 2; y < width; y++)
        for (let x = tile * width / 2; x < (tile + 1) * width / 2; x++) {
          const k = 4 * (y * width + x)
          if (data[k + 3]) redMinusBlue += data[k] - data[k + 2]
        }
      assert.equal(Math.sign(redMinusBlue), day === 190 || (day === 232 && tile === 1) ? -1 : 1)
    }
    tree.dispose()
  }
})

test('sea buckthorn carries small spring blooms, then leaves alone, then fruit clusters', () => {
  const [spring, summer, autumn] = [105, 160, 270].map((day) => {
    const { foliage, leaves } = grow({ species: 'Sea Buckthorn', phenology: { day } })
    assert.ok(foliage.attributes.position.array.every(Number.isFinite))
    return leaves
  })
  assert.ok(summer < spring && spring < autumn)
})

test('a dormant crocus stays below ground cover height when reduced to cutouts', () => {
  const tree = createTree({ species: 'Early Crocus', detail: 'closeup', phenology: { day: 180 }, resolution: 128 })
  const lod = createMeshLOD(tree, 0.025)
  for (const model of [tree, lod]) {
    const { geometry } = model.children[1]
    geometry.computeBoundingBox()
    assert.ok(geometry.boundingBox.max.y < tree.recipe.height * 0.03)
  }
  lod.dispose()
  tree.dispose()
})

test('new country collections append unique presets and retain the original 993 thumbnail and recipe keys', () => {
  const historic = assetCatalog.slice(0, 993).map((s) => [s.id, s.name, s.botanicalName])
  assert.equal(
    createHash('sha256').update(JSON.stringify(historic)).digest('hex'),
    '5cc032c2e566970ccc41b0059392dca777f311efeae8339aa7d711803d112351',
  )
  const names = new Set(assetCatalog.slice(0, 993).map((s) => s.botanicalName))
  for (const [i, p] of countryPlants.entries()) {
    // The 92 Michigan plants and garden beds retain IDs 1444–1535.
    assert.equal(p.id, 993 + i + (i >= 451 ? 92 : 0))
    assert.ok(!names.has(p.latin), p.latin)
    names.add(p.latin)
    const s = assetCatalog[p.id]
    assert.equal(s.id, p.id)
    assert.equal(s.name, p.name)
    assert.equal(s.botanicalName, p.latin)
    const native = nativeCountries(p.latin).includes(p.country)
    if (p.region !== 'Wildlife farm') assert.ok(native, p.latin)
    assert.equal(Object.hasOwn(collections[p.country + '-native'], p.name), native)
    assert.ok(Object.hasOwn(collections[p.country], p.name))
    const reference = studyReference(p.name)
    assert.ok(reference.sources['photo-' + p.name][1].startsWith('https://'))
    assert.equal(reference.note, p.note)
    assert.deepEqual(
      rules(JSON.parse(JSON.stringify(rules({ species: p.name })))),
      rules({ species: p.name }),
    )
  }
  const seen = []
  for (const [key, group] of Object.entries(countryPalettes)) {
    const species = Object.keys(collections[key])
    assert.deepEqual(species, group.names)
    const plan = planForest({}, { species, speciesLimit: species.length, count: Math.max(36, species.length), seed: 273 })
    assert.deepEqual(new Set(plan.models.map((m) => m.species)), new Set(species))
    seen.push(...species)
  }
  assert.deepEqual(
    seen,
    countryPlants.map((p) => p.name),
  )
})
test('country presets retain finite geometry, materials and occupied textures in each detail path', () => {
  for (const { name, natureKind } of countryPlants) {
    for (const detail of new Set([specimenDetail(name), 'balanced'])) {
      const t = createTree({ species: name, resolution: 128, detail })
      assert.ok(t.stats.triangles > 0, name)
      const data = t.maps.leaf.albedo.image.data
      assert.ok(
        data.some((x, i) => i % 4 === 3 && x > 126),
        name,
      )
      const lod = createMeshLOD(t, 0.028)
      for (const m of [t, lod]) {
        const mesh = m.children[1]
        assert.ok(mesh.geometry.index.count > 0, name)
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite), name)
        assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite), name)
        const weights = mesh.geometry.attributes.wind.array
        assert.equal(
          weights.some((w, i) => i % 4 === 0 && w > 0 && weights[i + 3] > 0),
          !['cactus', 'succulent'].includes(natureKind),
          name + ' wind',
        )
        assert.ok(mesh.material.map, name)
      }
      lod.dispose()
      t.dispose()
    }
  }
})
