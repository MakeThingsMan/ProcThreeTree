import test from 'node:test'
import assert from 'node:assert/strict'
import { rules, grow, createTree, createMeshLOD, generateMaps } from '../src/index.js'
import { partKey } from '../editor/parts.js'
import { readProject } from '../editor/projects.js'

const oak = { species: 'English Oak', branches: 7, forks: 4, resolution: 128, seed: 42 }
const card = { ...oak, branchCards: 'crossed', cardSplits: 3 }
const pixels = (recipe, key = 'albedo') => generateMaps(recipe, 'leaf')[key].image.data

test('card atlas and mesh respond independently and preserve crossed pairs', () => {
  const base = grow(card)
  for (const key of ['cardAlignment', 'cardDistribution', 'cardDroop', 'cardVariation']) {
    const next = { ...card, [key]: 0.75 }
    const mesh = grow(next)
    assert.notDeepEqual(mesh.foliage.attributes.position.array, base.foliage.attributes.position.array)
    assert.equal(mesh.leaves, base.leaves)
    assert.equal(partKey('leaf', rules(card)), partKey('leaf', rules(next)))
    assert.notEqual(partKey('geometry', rules(card)), partKey('geometry', rules(next)))
  }
  const map = pixels(card)
  for (const change of [{ cardFan: 0 }, { cardThickness: 4 }, { cardSplits: 0 }, { bark: '#abcdef' }])
    assert.notDeepEqual(pixels({ ...card, ...change }), map)
  const flat = pixels({ ...card, cardRelief: 0 }, 'normal')
  for (let y = 0; y < 64; y++)
    for (let x = 64; x < 128; x++) assert.equal(flat[(128 * y + x) * 4 + 2], 255)
  assert.notDeepEqual(pixels(card, 'normal'), flat)
  assert.equal(rules({ ...card, cardDroop: -1 }).cardDroop, -1)
})

test('bamboo presets keep metre-scale culms and support both stem and card grids', () => {
  for (const [species, diameter] of [
    ['Black Bamboo', 0.047],
    ['Moso Bamboo', 0.135],
    ['Golden Bamboo', 0.036],
    ['Giant Bamboo', 0.24],
  ]) {
    const p = rules({ species, resolution: 128, stemCount: 2, branchCount: 8 })
    assert.equal(p.stemThickness, diameter)
    const g = grow(p).foliage
    const pos = g.attributes.position
    const d = Math.hypot(...['getX', 'getY', 'getZ'].map((k) => pos[k](0) - pos[k](4)))
    assert.ok(d > diameter * 0.75 && d < diameter * 1.2)
    for (const key of ['stemCount', 'branchCount', 'subBranches', 'bladeCount'])
      assert.ok(grow({ ...p, [key]: p[key] + 1 }).foliage.index.count > g.index.count)
    const tree = createTree({ ...p, branchCards: 'crossed', cardSplits: 2 })
    const { attributes, lodGrids } = tree.children[1].geometry
    let cursor = 0,
      pairs = 0
    for (let i = 0; i < lodGrids.length; i += 3) {
      const count = (lodGrids[i] + 1) * (lodGrids[i + 1] + 1)
      if (attributes.uv.getY(cursor) > 0.5 && attributes.uv.getX(cursor) > 0.5) {
        assert.equal(attributes.wind.getY(cursor), attributes.wind.getY(cursor - count))
        pairs++
      }
      cursor += count
    }
    assert.ok(pairs > 0)
    const lod = createMeshLOD(tree, 0.04)
    assert.ok(lod.stats.triangles > 0 && lod.stats.triangles < tree.stats.triangles)
    assert.ok(tree.maps.leaf.albedo.image.data.some((x, i) => i % 4 === 3 && x === 0))
    assert.ok(
      tree.maps.leaf.albedo.image.data.slice(0, 128 * 64 * 4).every((x, i) => i % 4 !== 3 || x === 255),
    )
    lod.dispose()
    tree.dispose()
  }
})

test('cut stools grow upright shoots, pruning adds lateral buds and rootstock scales the crown', () => {
  const height = (g) => {
    g.computeBoundingBox()
    return g.boundingBox.max.y
  }
  for (const [species, cutHeight] of [
    ['Common Hazel', 0.19],
    ['English Oak', 2],
  ]) {
    const p = { ...oak, species, cutHeight, cutBranches: 'clear' }
    assert.equal(grow({ ...p, regrowthYears: 0 }).leaves, 0)
    const young = grow({ ...p, regrowthYears: 1 })
    const mature = grow({ ...p, regrowthYears: 6 })
    assert.ok(height(mature.foliage) > height(young.foliage))
    assert.ok(mature.leaves > young.leaves)
    const cut = grow({ ...oak, species, heightCap: 2, depthCap: 1, widthCap: 3 })
    assert.ok(cut.wood.index.count > grow({ ...oak, species }).wood.index.count)
    for (const mesh of [cut.wood, cut.foliage]) {
      const { min, max } = mesh.boundingBox
      assert.ok(max.y <= 2 && min.x >= -1.5 && max.x <= 1.5 && min.z >= -0.5 && max.z <= 0.5)
    }
  }
  const apple = { ...oak, species: 'Apple Tree' }
  assert.ok(height(grow({ ...apple, vigour: 0.5 }).wood) < height(grow(apple).wood) * 0.6)
})

test('imported maps survive JSON, flip vertically and preserve neighbouring atlas channels', () => {
  const image = (...rgba) => ({
    size: Math.sqrt(rgba.length / 4),
    data: Buffer.from(rgba).toString('base64'),
  })
  const images = {
    bark: { albedo: image(4, 5, 6, 255) },
    leaf: { albedo: image(80, 110, 44, 255) },
    card: {
      albedo: image(9, 8, 7, 255, 1, 2, 3, 255, 6, 5, 4, 0, 0, 0, 0, 255),
      normal: image(140, 131, 250, 255),
      orm: image(11, 22, 33, 255),
      roughness: image(50, 50, 50, 255),
      height: image(60, 60, 60, 255),
    },
  }
  const p = readProject(JSON.parse(JSON.stringify({ ...card, images })))
  const tree = createTree(p)
  const pixel = (map, x, y) => [...map.image.data.slice((128 * y + x) * 4, (128 * y + x) * 4 + 4)]
  const { bark, leaf } = tree.maps
  assert.deepEqual(pixel(bark.albedo, 0, 0), [4, 5, 6, 255])
  assert.deepEqual(pixel(leaf.albedo, 0, 0), [80, 110, 44, 255])
  assert.deepEqual(pixel(leaf.albedo, 64, 0), [6, 5, 4, 0])
  assert.deepEqual(pixel(leaf.albedo, 64, 63), [9, 8, 7, 255])
  assert.deepEqual(pixel(leaf.normal, 64, 0), [140, 131, 250, 255])
  assert.deepEqual(pixel(leaf.orm, 64, 0), [11, 50, 33, 60])
  assert.throws(() => tree.rebuildGeometry({ images: {} }), /Material/)
  assert.throws(() => rules({ ...card, images: { leaf: { normal: { data: 'bad', size: 1 } } } }))
  tree.dispose()
})
