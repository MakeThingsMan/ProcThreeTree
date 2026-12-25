import test from 'node:test'
import assert from 'node:assert/strict'
import { createTree, createMeshLOD, generateMaps, getLeafTransforms, grow, rules } from '../src/index.js'
import { hasPatchCards } from '../src/plants/catalog.js'
import { hasBoughs } from '../src/plants/shrub-shoot.js'
import { createTreeColliders } from '../src/colliders.js'
import { defaults } from '../editor/projects.js'
import { partKey } from '../editor/parts.js'

const make = (species, extra) => createTree({ species, seed: 4, resolution: 128, ...extra })
const triangles = (tree) => tree.children.reduce((sum, mesh) => sum + mesh.geometry.index.count / 3, 0)
const top = (tree) => tree.bounds.max.y
const finite = (tree) => tree.children.every((mesh) =>
  ['position', 'normal', 'uv'].every((key) => mesh.geometry.attributes[key].array.every(Number.isFinite)))
// Share of the leaf atlas in one tile that is filled, and how often it changes
// between leaf and gap along a row. Small blades give many short runs.
function runs(recipe, tile) {
  const { data, width: n } = generateMaps(rules({ seed: 4, resolution: 256, ...recipe }), 'leaf').albedo.image
  let edges = 0, filled = 0
  for (let y = 0; y < n / 2; y++)
    for (let x = 1; x < n / 2; x++) {
      const at = 4 * ((y + (tile >> 1) * n / 2) * n + x + (tile % 2) * n / 2) + 3
      filled += data[at] > 110
      edges += data[at] > 110 !== data[at - 4] > 110
    }
  return { edges, filled: filled / (n * n / 4) }
}

test('cards of small-leaved trees show whole sprays of small leaves', () => {
  for (const species of ['Hard Beech', 'Black Beech', 'Silver Birch', 'Holm Oak']) {
    const { edges, filled } = runs({ species, branchCards: 'single' }, 1)
    assert.ok(filled > 0.15 && filled < 0.85, species + ' coverage ' + filled)
    assert.ok(edges > 700, species + ' has only ' + edges + ' edges')
  }
})

test('palms and tree ferns carry one bent card per frond', () => {
  for (const [species, share] of [['Coconut Palm', 0.5], ['Date Palm', 0.4], ['Silver Tree Fern', 0.6], ['California Fan Palm', 0.55]]) {
    const full = make(species), cards = make(species, { branchCards: 'single' })
    assert.ok(finite(cards))
    assert.ok(triangles(cards) < share * triangles(full), species + ' ' + triangles(cards) / triangles(full))
    assert.ok(Math.abs(top(cards) / top(full) - 1) < 0.15, species + ' height')
    const low = createMeshLOD(cards, 0.3)
    assert.ok(low.children[1].geometry.index.count > 0)
    assert.equal(rules({ species }).cardSplits, undefined)
    for (const tree of [full, cards, low]) tree.dispose()
  }
})

test('close-up flowers and ferns can become a few crossed cards', () => {
  for (const [species, limit] of [['Lady Fern', 600], ['Oxeye Daisy', 578], ['Common Poppy', 578], ['Large-leaved Lupine', 578]]) {
    const recipe = { species, detail: 'closeup' }
    const full = make(species, recipe), cards = make(species, { ...recipe, patchCards: 'on' })
    assert.ok(finite(cards) && triangles(cards) > 10 && triangles(cards) <= limit, species + ' ' + triangles(cards))
    assert.ok(Math.abs(top(cards) / top(full) - 1) < 0.25, species + ' height')
    for (const part of ['geometry', 'leaf'])
      assert.notEqual(partKey(part, rules(recipe)), partKey(part, rules({ ...recipe, patchCards: 'on' })))
    full.dispose()
    cards.dispose()
  }
  assert.equal(rules({ species: 'Oxeye Daisy' }).patchCards, undefined)
  assert.equal(rules({ species: 'English Oak', patchCards: 'on' }).patchCards, undefined)
  assert.throws(() => rules({ species: 'Oxeye Daisy', patchCards: 'maybe' }), /patchCards/)
  assert.ok(!hasPatchCards('English Oak'))
})

test('a bush card can hold a whole side branch', () => {
  for (const species of ['Creosote Bush', 'Common Hazel', 'Bigleaf Hydrangea']) {
    const shoots = make(species, { branchCards: 'single' })
    const boughs = make(species, { branchCards: 'single', cardSpan: 'branch' })
    assert.ok(finite(boughs))
    assert.ok(triangles(boughs) < 0.65 * triangles(shoots), species + ' ' + triangles(boughs) / triangles(shoots))
    assert.ok(boughs.children[0].geometry.index.count < 0.4 * shoots.children[0].geometry.index.count)
    assert.ok(Math.abs(top(boughs) / top(shoots) - 1) < 0.2)
    // Every card still knows the stem that carries it.
    const stems = boughs.children[0].geometry.lodGrids.length / 3
    assert.ok(getLeafTransforms(boughs).length > 20)
    assert.ok(boughs.children[1].geometry.rigLinks.every((v, i) => i % 2 || (v >= 0 && v < stems)))
    shoots.dispose()
    boughs.dispose()
  }
  assert.equal(rules({ species: 'Common Box', branchCards: 'single' }).cardSpan, undefined)
  assert.equal(rules({ species: 'English Oak', cardSpan: 'branch' }).cardSpan, undefined)
  assert.throws(() => rules({ species: 'Common Box', cardSpan: 'tree' }), /cardSpan/)
  assert.ok(!hasBoughs('Mezereon') && !hasBoughs('English Oak'))
})

test('rounded shading turns leaf normals outwards on both faces and leaves the shape alone', () => {
  const recipe = { species: 'English Oak', seed: 4, resolution: 128, branchCards: 'single' }
  const usual = grow(recipe).foliage, round = grow({ ...recipe, leafRounding: 1 }).foliage
  assert.deepEqual(round.attributes.position.array, usual.attributes.position.array)
  assert.deepEqual(round.index.array, usual.index.array)
  // Turn each normal as a renderer does for a viewer outside the crown.
  const outward = ({ index, attributes: { position, normal } }) => {
    index = index.array
    const p = position.array, n = normal.array
    let sum = 0
    const box = [0, 1, 2].map((k) => {
      let lo = Infinity, hi = -Infinity
      for (let i = k; i < p.length; i += 3) (lo = Math.min(lo, p[i])), (hi = Math.max(hi, p[i]))
      return (lo + hi) / 2
    })
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => 3 * index[t + k])
      const u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k])
      const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      const way = [0, 1, 2].map((k) => p[a + k] - box[k]), size = Math.hypot(...way)
      const side = Math.sign(face.reduce((s, f, k) => s + f * way[k], 0))
      sum += (side * way.reduce((s, w, k) => s + w * n[a + k], 0)) / size
    }
    return (3 * sum) / index.length
  }
  assert.ok(outward(round) > 0.55 && outward(usual) < 0.25, outward(round) + ' ' + outward(usual))
  for (let i = 0; i < 300; i += 3)
    assert.ok(Math.abs(Math.hypot(...round.attributes.normal.array.slice(i, i + 3)) - 1) < 1e-4)
  const light = (crownShade) => grow({ ...recipe, crownShade }).foliage.attributes.color.array.reduce((a, b) => a + b, 0)
  assert.ok(light(0) > light(1) && light(1) > light(2))
  const plain = rules({ species: 'English Oak', leafRounding: 0, crownShade: 1 })
  assert.ok(!('leafRounding' in plain) && !('crownShade' in plain))
  assert.throws(() => rules({ species: 'English Oak', leafRounding: 'much' }), /leafRounding/)
  assert.notEqual(partKey('geometry', rules(recipe)), partKey('geometry', rules({ ...recipe, leafRounding: 0.4 })))
})

test('cut wood takes the images of the user', () => {
  const recipe = { species: 'English Oak', cutHeight: 1, seed: 4, resolution: 128 }
  const image = { size: 1, data: Buffer.from([10, 200, 30, 255]).toString('base64') }
  const { image: { data } } = generateMaps(rules({ ...recipe, images: { cut: { albedo: image } } }), 'cut').albedo
  assert.deepEqual([...data.slice(0, 3)], [10, 200, 30])
  assert.notDeepEqual([...generateMaps(rules(recipe), 'cut').albedo.image.data.slice(0, 3)], [10, 200, 30])
  assert.notEqual(partKey('cut', rules(recipe)), partKey('cut', rules({ ...recipe, images: { cut: { albedo: image } } })))
})

test('a trunk can go without its roots', () => {
  for (const species of ['English Oak', 'Moreton Bay Fig']) {
    const usual = grow({ species, seed: 4 }), bare = grow({ species, seed: 4, baseRoots: 'off' })
    assert.ok(usual.wood.index.count / 3 - bare.wood.index.count / 3 >= 1440)
    assert.deepEqual(bare.foliage.attributes.position.array, usual.foliage.attributes.position.array)
    assert.equal(bare.wood.boundingSphere.radius > 0, true)
  }
  assert.equal(rules({ species: 'English Oak' }).baseRoots, undefined)
  assert.equal(rules({ species: 'Coconut Palm', baseRoots: 'off' }).baseRoots, undefined)
  assert.throws(() => rules({ species: 'English Oak', baseRoots: 'few' }), /baseRoots/)
})

test('a new project gives its tree a trunk collider', () => {
  const tree = make('English Oak')
  assert.equal(defaults.collision, 'trunk')
  assert.ok(createTreeColliders(tree, defaults.collision).capsules.length > 0)
  tree.dispose()
})
