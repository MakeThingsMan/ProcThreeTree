import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createTree,
  createMeshLOD,
  findSpecies,
  rules,
  grow,
  generateMaps,
  planTreeLODs,
} from '../src/index.js'
import { partKey, prepare, hydrate } from '../editor/parts.js'
import { foliageMips } from '../src/foliage-mips.js'

test('all flower meshes have dimensional blooms and return to cutouts without a material swap', () => {
  for (const { name: species } of findSpecies({ kind: 'flower' })) {
    const tree = createTree({ species, resolution: 128, detail: 'closeup', planes: 'hash' })
    const mesh = tree.children[1]
    const { geometry: g } = mesh
    assert.ok(tree.stats.triangles > 1000, species)
    assert.ok(g.userData.bloomFocus.every(Number.isFinite))
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    assert.ok(g.index.array.every((i) => i < g.attributes.position.count))
    assert.ok(g.attributes.uv.array.every((t) => t > 0.5 && t < 1))
    assert.ok(tree.bounds.max.z - tree.bounds.min.z > tree.recipe.height * 0.1)
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
    const plan = planTreeLODs(tree, { system: 'none', count: 3 })
    for (const level of plan.levels.slice(1)) {
      const reduced = createMeshLOD(tree, level.factor)
      assert.equal(reduced.stats.triangles, level.triangles)
      assert.equal(reduced.children[1].material, mesh.material)
      assert.ok(level.triangles <= 8)
      const { uv } = reduced.children[1].geometry.attributes
      for (let i = 0; i < uv.count; i++) assert.ok(uv.getX(i) < 0.5 || uv.getY(i) < 0.5)
      reduced.dispose()
    }
    tree.dispose()
  }
})

test('worker geometry retains bloom framing and the leaf cache distinguishes card and petal surfaces', () => {
  const recipe = rules({ species: 'Fireweed', resolution: 128, detail: 'closeup' })
  const direct = grow(recipe)
  const { data, buffers } = prepare('geometry', recipe)
  const worker = hydrate('geometry', recipe, structuredClone(data, { transfer: buffers }))
  assert.deepEqual(worker.foliage.attributes.position.array, direct.foliage.attributes.position.array)
  assert.deepEqual(worker.foliage.userData.bloomFocus, direct.foliage.userData.bloomFocus)
  assert.notEqual(partKey('leaf', recipe), partKey('leaf', { ...recipe, detail: 'balanced' }))
  assert.equal(grow({ ...recipe, density: 0 }).foliage.index.count, 0)
  for (const g of [worker, direct]) {
    g.wood.dispose()
    g.foliage.dispose()
  }
})

test('mip filtering ignores transparent colour, including across quadrant borders', () => {
  const data = new Uint8Array(8 * 8 * 4)
  data.set([255, 0, 0, 255])
  data.set([0, 0, 255, 255], 4 * 4)
  const levels = foliageMips(data, 8)
  assert.deepEqual(
    levels.map((d) => d.length),
    [64, 16, 4],
  )
  assert.deepEqual([...levels[0].slice(0, 3)], [255, 0, 0])
  assert.deepEqual([...levels[0].slice(8, 11)], [0, 0, 255])
  assert.equal(levels[0][15], 0)
})

test('sparse tree crowns stay visible through every mip level', () => {
  for (const species of ['White Karee', 'Rimu', 'Kahikatea']) {
    const maps = generateMaps({ species, detail: 'balanced', resolution: 256 }, 'leaf')
    for (const { data, width } of maps.albedo.mipmaps)
      assert.ok(data.some((v, i) => i % 4 === 3 && v >= 110), species + ' at ' + width)
    for (const texture of Object.values(maps)) texture.dispose()
  }
})

test('fine tree crowns survive the last mip without changing close leaf detail', () => {
  for (const species of ['European Beech', 'Silver Birch', 'Ginkgo', 'Red Maple', 'Coast Redwood', 'Australian Boab']) {
    const recipe = rules({ species, resolution: 256 })
    const { data, buffers } = prepare('leaf', recipe)
    const worker = hydrate('leaf', recipe, structuredClone(data, { transfer: buffers }))
    const direct = generateMaps(recipe, 'leaf')
    const { image, mipmaps } = direct.albedo
    assert.deepEqual(worker.albedo.mipmaps, mipmaps)
    const original = foliageMips(image.data, image.width)
    if (species === 'European Beech') {
      assert.ok(original.at(-1)[3] >= 110)
      assert.deepEqual(
        mipmaps.slice(1).map((m) => m.data),
        original,
      )
    } else assert.ok(original.at(-1)[3] < 110, species)
    assert.deepEqual(
      mipmaps.slice(1, -3).map((m) => m.data),
      original.slice(0, -3),
    )
    assert.ok(mipmaps.at(-1).data[3] >= 110, species)
    for (const maps of [worker, direct]) for (const texture of Object.values(maps)) texture.dispose()
  }
})

test('fine cutout coverage survives minification through the worker and direct APIs', () => {
  const recipe = rules({ species: 'Fireweed', resolution: 512 })
  const { data, buffers } = prepare('leaf', recipe)
  const worker = hydrate('leaf', recipe, structuredClone(data, { transfer: buffers }))
  const direct = generateMaps(recipe, 'leaf')
  assert.deepEqual(worker.albedo.mipmaps, direct.albedo.mipmaps)
  assert.equal(worker.albedo.mipmaps.length, 10)
  assert.deepEqual(
    direct.albedo.mipmaps.slice(1).map((m) => m.data),
    foliageMips(direct.albedo.image.data, direct.albedo.image.width),
  )
  const area = ({ data }) => (data.filter((x, i) => i % 4 === 3 && x >= 110).length * 4) / data.length
  const target = area(worker.albedo.image)
  for (const level of worker.albedo.mipmaps.slice(1, 7))
    assert.ok(Math.abs(area(level) - target) < 0.04, level.width)
  for (const maps of [worker, direct]) for (const texture of Object.values(maps)) texture.dispose()
})
