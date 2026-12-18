import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { Color, Vector3 } from 'three'
import {
  assetCatalog,
  countrySource,
  findAssets,
  findSpecies,
  generateMaps,
  getLeafTransforms,
  grow,
  nativeCountries,
  planForest,
  rules,
  studyReference,
} from '../src/index.js'
import { treeBloom } from '../src/tree-blooms.js'
import { collections } from '../editor/catalog.js'
import { readProject } from '../editor/projects.js'

const southern = [
  ['Alerce', 'Fitzroya cupressoides', 371, '105034-2'],
  ['Coigüe', 'Nothofagus nitida', 1441, '170375-2'],
  ['Canelo', 'Drimys winteri', 373, '330748-2'],
  ['Ulmo', 'Eucryphia cordifolia', 1442, '724849-1'],
  ['Avellano chileno', 'Gevuina avellana', 929, '703659-1'],
  ['Tepa', 'Laureliopsis philippiana', 1443, '136261-2'],
]
test('southern Chile preserves the original 1441 IDs and resolves six distinct accepted taxa', () => {
  const original = assetCatalog
    .slice(0, 1441)
    .map(({ id, name, botanicalName }) => [id, name, botanicalName])
  assert.equal(
    createHash('sha256').update(JSON.stringify(original)).digest('hex'),
    '25587f987d52aee03b257a313959a1675430120081638f95fe53a1e1689cab7a',
  )
  const names = southern.map(([, , id]) => assetCatalog[id].name)
  assert.deepEqual(Object.keys(collections['southern-chile']), names)
  for (const [local, latin, id, key] of southern) {
    const item = assetCatalog[id]
    assert.equal(item.botanicalName, latin)
    assert.equal(item.alias ?? item.name, local)
    assert.equal(findAssets({ search: local })[0], item)
    for (const search of [local, latin, item.name])
      assert.deepEqual(findSpecies({ search }), search === 'Ulmo' ? [item, assetCatalog[1794]] : [item], search)
    assert.ok(nativeCountries(latin).includes('chile'))
    assert.ok(countrySource(latin).endsWith(':' + key))
    assert.equal(
      assetCatalog.filter((a) => countrySource(a.botanicalName) === countrySource(latin)).length,
      1,
    )
    assert.equal(readProject({ species: local }).species, item.name)
    assert.deepEqual(rules({ species: local }), rules({ species: item.name }))
    assert.ok(
      studyReference(local).sources['photo-' + item.name][1].includes('treesandshrubsonline.org/'),
    )
  }
  assert.deepEqual(findSpecies({ search: 'Coigue' }), [assetCatalog[1441]])
  assert.deepEqual(
    findAssets({ search: 'ulmo' }).map((a) => a.id),
    [1442, 607, 1794], // Ulmo precedes both infix matches for "pulmonaria".
  )
  assert.equal(findAssets({ search: 'ulmo', sort: 'name' })[0].name, 'Lungwort Lichen')
  assert.equal(rules({ species: 'Coigue' }).species, 'Coigüe')
  assert.equal(assetCatalog[370].botanicalName, 'Nothofagus dombeyi')
  assert.equal(assetCatalog[930].botanicalName, 'Laurelia sempervirens')
  const forest = planForest(
    {},
    { species: southern.map(([local]) => local), speciesLimit: 6, count: 36, seed: 137 },
  )
  assert.deepEqual(new Set(forest.models.map((m) => m.species)), new Set(names))
  assert.deepEqual(
    rules({ species: 'Tepa', leafSource: 'Canelo', barkSource: 'Alerce' }),
    rules({ species: 'Tepa', leafSource: 'Winter’s Bark', barkSource: 'Patagonian Cypress' }),
  )
})

function placements(species, edits = {}) {
  const model = grow(
    rules({ species, branches: 6, forks: 4, density: 0.65, seed: 42, resolution: 128, ...edits }),
  )
  const rows = getLeafTransforms(model, { includeOrgans: true })
  model.wood.dispose()
  model.foliage.dispose()
  return rows
}
test('Coigüe alternates, Tepa pairs and Ulmo keeps its paired leaves when it flowers', () => {
  const sockets = (rows) => new Set(rows.map((row) => row.position.join()))
  const beech = placements('Coigüe')
  const tepa = placements('Tepa')
  assert.equal(sockets(beech).size, beech.length)
  assert.ok(sockets(tepa).size < 0.56 * tepa.length)
  const rows = placements('Ulmo')
  const leaves = rows.filter((row) => row.kind === 'leaf')
  const flowers = rows.filter((row) => row.kind === 'organ')
  // Detail changes the sampling of curved limbs but preserves each slot.
  assert.deepEqual(
    placements('Ulmo', { detail: 'closeup' }).map((r) => r.kind),
    rows.map((r) => r.kind),
  )
  assert.ok(flowers.length > 0 && flowers.length < leaves.length / 5)
  assert.equal(sockets(flowers).size, flowers.length)
  assert.ok(sockets(leaves).size < 0.56 * leaves.length)
  const bases = sockets(leaves)
  for (const flower of flowers) assert.ok(bases.has(flower.position.join()))
  const positions = (rows) => rows.map((row) => row.position)
  for (const edits of [{ organ: 'none' }, { organDensity: 0 }])
    assert.deepEqual(positions(placements('Ulmo', edits)), positions(leaves))
})

test('Ulmo keeps four petals in both mesh templates and the cutout atlas', () => {
  for (const compact of [false, true]) {
    const rays = []
    const brush = { blade: (_base, _axis, dir) => rays.push(dir), bead() {}, tube() {} }
    treeBloom(
      brush,
      { shape: 'ulmo', tips: '#ffffff' },
      {
        base: new Vector3(),
        dir: new Vector3(0, 1, 0),
        len: 1,
        green: new Color(),
        tint: new Color(),
        phase: 0,
      },
      compact,
    )
    assert.equal(rays.length, 4)
    assert.ok(Math.abs(rays[0].dot(rays[1])) < 1e-6 && rays[0].dot(rays[2]) < -0.99)
  }
  const maps = generateMaps(rules({ species: 'Ulmo', resolution: 512 }), 'leaf')
  const { data, width } = maps.albedo.image
  const side = width / 2
  // Traverse a ring through the outer petals, beyond the stamen disc.
  for (const tile of [0, 1]) {
    const ring = Array.from({ length: 360 }, (_, i) => {
      const a = (Math.PI * i) / 180
      const x = Math.floor((tile + 0.5 + 0.297 * Math.sin(a)) * side)
      const y = Math.floor((1.541 + 0.279 * Math.cos(a)) * side)
      return data[(y * width + x) * 4 + 3] > 127
    })
    assert.equal(ring.filter((on, i) => on && !ring[(i + 359) % 360]).length, 4)
  }
  for (const map of Object.values(maps)) map.dispose()
})
