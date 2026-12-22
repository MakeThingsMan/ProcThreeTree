import test from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import {
  assetCatalog,
  findAssets,
  foliageProfile,
  getLeafTransforms,
  grow,
  nativeCountries,
  rules,
} from '../src/index.js'
import { hasFruit } from '../editor/detail.js'
import { plantProject, readProject } from '../editor/projects.js'

test('Japanese mountain woodland adds two distinct species without duplicating native oaks', () => {
  for (const [id, name, latin, range] of [
    [1536, 'Fuji Cherry', 'Prunus incisa', ['japan']],
    [1537, 'Longstalk Holly', 'Ilex pedunculosa', ['japan', 'china']],
  ]) {
    const entry = assetCatalog[id]
    assert.equal(entry.name, name)
    assert.equal(entry.botanicalName, latin)
    assert.deepEqual(nativeCountries(latin), range)
    for (const search of [name, latin]) assert.deepEqual(findAssets({ search }), [entry])
    const recipe = rules({ species: name })
    assert.deepEqual(rules(readProject(JSON.parse(JSON.stringify(plantProject(recipe))))), recipe)
  }
  const oaks = findAssets({ search: 'Japanese oak' })
  assert.deepEqual(oaks.map((oak) => oak.botanicalName).sort(), [
    'Quercus acutissima',
    'Quercus dentata',
    'Quercus glauca',
    'Quercus mongolica',
    'Quercus myrsinifolia',
    'Quercus serrata',
  ])
  for (const oak of oaks) assert.deepEqual(findAssets({ search: oak.botanicalName }), [oak])
})

function slots(species, edits) {
  const tree = grow(rules({ species, branches: 5, forks: 3, resolution: 128, ...edits }))
  const rows = getLeafTransforms(tree, { includeOrgans: true })
  tree.wood.dispose()
  tree.foliage.dispose()
  return rows
}

test('swapping bloom leaves keeps fruit and blossoms on their host species', () => {
  for (const cherry of ['Japanese Cherry', 'Fuji Cherry']) {
    const holly = 'Longstalk Holly'
    for (const [species, leafSource] of [[cherry, holly], [holly, cherry]]) {
      const recipe = rules({ species, leafSource })
      const swapped = foliageProfile(recipe)
      const host = foliageProfile(rules({ species }))
      assert.equal(swapped.form, foliageProfile(rules({ species: leafSource })).form)
      assert.equal(hasFruit(recipe), species === holly)
      for (const key of ['axillary', 'bloom', 'bloomScale']) assert.equal(swapped[key], host[key])
      const organs = slots(species, { leafSource }).filter((s) => s.kind === 'organ')
      assert.ok(organs.length)
      const hanging = organs.every((s) =>
        new Vector3(0, 1, 0).applyQuaternion(new Quaternion().fromArray(s.quaternion)).y < -0.95)
      assert.equal(hanging, species === holly)
    }
  }
})

test('Fuji Cherry blooms on nearly bare shoots and can be viewed out of bloom', () => {
  const species = 'Fuji Cherry'
  const p = rules({ species })
  assert.ok(p.height >= 4 && p.height <= 8 && p.spread > 0.4)
  assert.equal(p.margin, 'double')
  assert.equal(p.barkType, 'lenticel')
  assert.equal(hasFruit(p), false)
  const spring = slots(species)
  const bare = slots(species, { organ: 'none' })
  assert.ok(bare.every((s) => s.kind === 'leaf'))
  const leaves = spring.filter((s) => s.kind === 'leaf')
  assert.ok(leaves.length && leaves.length < bare.length * 0.2)
  assert.ok(spring.length - leaves.length > 100)
  // Flower clusters and held-back leaves never move the leaves that remain.
  const sites = new Set(bare.map((s) => String([...s.position])))
  for (const s of leaves) assert.ok(sites.has(String([...s.position])))
})

test('Fuji Cherry saplings use blade dimensions at every future blossom site', () => {
  const species = 'Fuji Cherry'
  const growth = { age: 1 }
  const young = slots(species, { growth })
  assert.ok(young.length && young.every((s) => s.kind === 'leaf'))
  assert.deepEqual(young, slots(species, { growth, organ: 'none' }))
})

test('Longstalk Holly suspends solitary fruit at leaf axils without moving leaves', () => {
  const species = 'Longstalk Holly'
  const p = rules({ species })
  assert.ok(p.height >= 6 && p.height <= 9 && p.spread < 0.33)
  assert.ok(p.leafRoughness < 0.4)
  assert.equal(p.margin, 'wavy')
  assert.equal(hasFruit(p), true)
  assert.equal(hasFruit(rules({ species, organ: 'none' })), false)
  for (const detail of ['balanced', 'closeup']) {
    const rows = slots(species, { detail })
    const leaves = rows.filter((s) => s.kind === 'leaf').map((s) => s.position)
    assert.deepEqual(
      slots(species, { detail, organDensity: 0 }).map((s) => s.position),
      leaves,
    )
    const sockets = new Set(leaves.map((pos) => pos.join()))
    const berries = rows.filter((s) => s.kind === 'organ')
    assert.ok(berries.length > 0)
    for (const berry of berries) {
      assert.ok(sockets.delete(berry.position.join()))
      const rotation = new Quaternion().fromArray(berry.quaternion)
      assert.ok(new Vector3(0, 1, 0).applyQuaternion(rotation).y < -0.95)
    }
  }
})
