import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collections } from '../editor/catalog.js'
import { assetCatalog, nativeCountries, rules, createTree, generateMaps } from '../src/index.js'
import { findSpecies } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { foliageProfile } from '../src/foliage.js'
import { partKey } from '../editor/parts.js'
import { readProject } from '../editor/projects.js'
import { phenologyId } from '../src/phenology.js'
import { createHash } from 'node:crypto'

const woodyIds = [1457, 958, 1458, 954, 1459, 1460, 1461, 653, 1462, 654]

test('draft names reopen at the original library IDs and seeds vary geometry deterministically', () => {
  function signature(species, seed) {
    const { wood, foliage } = grow({ species, seed, detail: 'closeup' })
    const hash = createHash('sha256').update(foliage.attributes.position.array).digest('hex')
    wood.dispose()
    foliage.dispose()
    return hash
  }
  for (const [alias, id] of [
    ['American Beech (Michigan)', 653], ['Sassafras (Michigan)', 654],
    ['Spicebush', 954], ['Ninebark', 958], ['New England Aster (Michigan)', 1004],
    ['Lance-leaved Coreopsis', 1006], ['Little Bluestem (Michigan)', 1007], ['Prairie Smoke (Michigan)', 1008],
  ]) {
    const { name } = assetCatalog[id]
    const project = readProject({ species: alias, seed: 137, phenology: { day: 191 } })
    assert.equal(project.species, name)
    assert.equal(project.seed, 137)
    assert.equal(phenologyId(alias), id)
    assert.equal(project.phenology.day, 191)
    const original = signature(name, 137)
    assert.equal(signature(alias, 137), original, alias)
    assert.notEqual(signature(name, 431), original, name)
  }
})

test('Michigan bark uses the audited plate and peeling fields at the correct IDs', () => {
  for (const [id, species, type] of [[958, 'Common Ninebark', 'paper'], [1462, 'Black Cherry', 'plate']]) {
    assert.equal(assetCatalog[id].name, species)
    assert.equal(rules({ species }).barkType, type)
    const { albedo } = generateMaps({ species, resolution: 128 }, 'bark')
    assert.ok(new Set(albedo.image.data.filter((_, i) => i % 4 === 0)).size > 16, species)
  }
})

test('legacy image recipes reopen with the same procedural leaves as new recipes', () => {
  for (const species of ['Sassafras', 'Common Milkweed', 'Wild Geranium', 'Staghorn Sumac', 'American Beech']) {
    const input = { species, detail: 'closeup', resolution: 128, seed: 137 }
    const legacy = { ...input, leafImages: true }
    assert.deepEqual(readProject(legacy), readProject(input), species)
    const maps = generateMaps(legacy, 'leaf')
    const expected = generateMaps(input, 'leaf')
    for (const key of ['albedo', 'normal', 'orm']) {
      assert.deepEqual(maps[key].image.data, expected[key].image.data, `${species} ${key}`)
      maps[key].dispose()
      expected[key].dispose()
    }
  }
})

test('calendar edits invalidate Studio geometry and leaf maps', () => {
  const base = rules({ species: 'Sassafras', detail: 'closeup', resolution: 128 })
  const tree = createTree(base)
  try {
    const edit = { phenology: { day: 293 } }
    const changed = rules({ ...base, ...edit })
    for (const part of ['geometry', 'leaf']) assert.notEqual(partKey(part, base), partKey(part, changed))
    assert.throws(() => tree.rebuildGeometry(edit), /Material changes/)
  } finally {
    tree.dispose()
  }
})

test('Michigan woody attachments, seasonal organs and size survive close-up generation', () => {
  const seeds = [93107, 90637, 89563, 89921, 89921, 90100, 93113, 8423, 93131, 8863]
  seeds.forEach((seed, i) => {
    const species = assetCatalog[woodyIds[i]].name
    const p = rules({ species, detail: 'closeup' })
    assert.equal(p.seed, seed, species)
    const { wood, foliage, leaves } = grow(p)
    foliage.computeBoundingBox()
    assert.ok(Math.abs(foliage.boundingBox.max.y / p.height - 1) < 0.2, species)
    assert.equal(foliage.rigLinks.length, leaves * 2, species)
    for (let k = 0; k < foliage.rigLinks.length; k += 2) {
      const parent = foliage.rigLinks[k]
      assert.ok(parent >= 0 && parent < wood.lodGrids.length / 3, species)
    }
    const { organCount = 0, organTriangles = 0 } = foliage.userData
    assert.equal(organTriangles > 0, i < 7 && species !== 'Northern Spicebush', species)
    assert.equal(organCount === leaves, species === 'Winterberry', species)
    if (i === 2 || i === 6) assert.equal(foliageProfile(p).pairs, i === 2 ? 3 : 7)
    wood.dispose()
    foliage.dispose()
  })
})

test('Michigan library matches the native region across catalog generations', () => {
  const names = findSpecies({ tags: ['michigan'] }).map((s) => s.name)
  assert.deepEqual(Object.keys(collections.michigan), names)
  assert.equal(names.length, 168)
  assert.equal(new Set(assetCatalog.filter(s => names.includes(s.name)).map(s => s.botanicalName)).size, names.length)
  for (const id of [653, 654, 954, 958, 1004, 1006, 1007, 1008])
    assert.ok(names.includes(assetCatalog[id].name))
  for (const name of ['Sugar Maple', 'Wild Bergamot', 'Northern Maidenhair', 'Broadleaf Cattail'])
    assert.ok(names.includes(name))
  assert.ok(!names.includes('English Oak'))
})

test('Michigan woody presets retain their canonical IDs and sedge seed', () => {
  assert.equal(assetCatalog[1456].name, 'Pennsylvania Sedge')
  assert.equal(rules({ species: 'Pennsylvania Sedge' }).seed, 89026)
  const names = [
    'Serviceberry',
    'Common Ninebark',
    'American Elderberry',
    'Northern Spicebush',
    'Black Chokeberry',
    'Winterberry',
    'Staghorn Sumac',
    'American Beech',
    'Black Cherry',
    'Sassafras',
  ]
  names.forEach((name, i) => {
    const entry = assetCatalog[woodyIds[i]]
    assert.equal(entry.name, name)
    assert.equal(entry.regions.includes('michigan'), true)
    assert.equal(entry.kind, i === 0 || i >= 6 ? 'tree' : 'shrub')
  })
})

test('prairie specimens append in order with native ranges and mature heights', () => {
  const bounds = [
    ['Cup Plant', 1.5, 2.5],
    ['Prairie Dock', 1.5, 3],
    ['Oxeye Sunflower', 1, 1.5],
    ['Purple Prairie Clover', .3, .9],
    ['Nodding Wild Onion', .25, .6],
    ['Tall Coreopsis', 1.5, 2.5],
    ['Cylindrical Blazing Star', .25, .65],
    ['Whorled Milkweed', .3, .9],
    ['Hairy Beardtongue', .3, .75],
    ['Sky-blue Aster', .55, 1.2],
    ['Tussock Sedge', .5, 1.2],
    ['June Grass', .25, .7],
    ['Ohio Goldenrod', .5, 1.2],
    ['Prairie Phlox', .25, .6],
    ['Maryland Senna', 1, 2],
  ]
  bounds.forEach(([species, min, max], i) => {
    const entry = assetCatalog[1491 + i]
    assert.equal(entry.name, species)
    assert.ok(entry.regions.includes('michigan'))
    assert.ok(nativeCountries(entry.botanicalName).includes('usa'))
    const { foliage } = grow({ species })
    foliage.computeBoundingBox()
    const height = foliage.boundingBox.max.y
    assert.ok(height >= min && height <= max, `${species}: ${height}`)
  })
})

test('woodland specimens have native ranges and measured heights', () => {
  const bounds = [
    ["Solomon's Seal", 0.416, 0.676],
    ["False Solomon's Seal", 0.52, 0.845],
    ["Large-flowered Bellwort", 0.344, 0.559],
    ["Trout Lily", 0.152, 0.247],
    ["Dutchman's Breeches", 0.208, 0.338],
    ["Sharp-lobed Hepatica", 0.104, 0.169],
    ["Spring Beauty", 0.12, 0.195],
    ["Foamflower", 0.256, 0.416],
    ["Golden Ragwort", 0.408, 0.663],
    ["Zigzag Goldenrod", 0.592, 0.962],
    ["Blue-stemmed Goldenrod", 0.664, 1.079],
    ["Heart-leaved Aster", 0.792, 1.287],
    ["Big-leaved Aster", 0.576, 0.936],
    ["Jacob's Ladder", 0.288, 0.468],
    ["Virginia Waterleaf", 0.376, 0.611],
  ]
  bounds.forEach(([species, min, max], i) => {
    const entry = assetCatalog[1506 + i]
    assert.equal(entry.name, species)
    assert.ok(entry.regions.includes('michigan'))
    assert.ok(nativeCountries(entry.botanicalName).includes('usa'))
    const { foliage } = grow({ species })
    foliage.computeBoundingBox()
    const height = foliage.boundingBox.max.y
    assert.ok(height >= min && height <= max, `${species}: ${height}`)
  })
})

test('woody edge and aquatic specimens have native ranges and measured heights', () => {
  const bounds = [
    ["Northern White Cedar", 9.0, 15.6],
    ["American Witch-hazel", 3.15, 5.46],
    ["Pagoda Dogwood", 4.125, 7.15],
    ["American Cranberrybush", 2.25, 3.9],
    ["Nannyberry", 3.375, 5.85],
    ["American Hazelnut", 1.875, 3.25],
    ["Pussy Willow", 2.7, 4.68],
    ["Chokecherry", 3.6, 6.24],
    ["Gray Dogwood", 1.8, 3.12],
    ["Northern Bush-honeysuckle", 0.6, 1.04],
    ["White Turtlehead", 0.637, 1.105],
    ["Southern Blue Flag", 0.562, 0.975],
    ["Michigan Lily", 0.975, 1.69],
    ["Broad-leaved Arrowhead", 0.54, 0.936],
    ["Fragrant White Water Lily", 0.068, 0.117],
  ]
  bounds.forEach(([species, min, max], i) => {
    const entry = assetCatalog[1521 + i]
    assert.equal(entry.name, species)
    assert.ok(entry.regions.includes('michigan'))
    assert.ok(nativeCountries(entry.botanicalName).includes('usa'))
    const { foliage } = grow({ species, detail: 'closeup' })
    foliage.computeBoundingBox()
    const height = foliage.boundingBox.max.y
    assert.ok(height >= min && height <= max, `${species}: ${height}`)
  })
})
