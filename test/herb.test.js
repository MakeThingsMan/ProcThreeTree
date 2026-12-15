import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grow, assetCatalog } from '../src/index.js'
import { specimenDetail } from '../editor/detail.js'

// Mature bounds in metres, not recipe.height: heads and panicles extend above stems.
test('Michigan specimens fit their mature height ranges and reproduce from seed', () => {
  const ranges = [
    [1, 0.3, 0.61],
    [2, 0.91, 1.53],
    [5, 0.91, 1.83],
    [7, 0.3, 0.61],
    [8, 0.3, 0.77],
    [9, 0.35, 0.46],
    [11, 0.45, 1.22],
    [12, 0.61, 1.22],
    [14, 0.15, 0.205],
    [0, 0.91, 1.53],
    [3, 0.91, 1.83],
    [4, 0.91, 1.53],
    [6, 1.21, 2.14],
    [10, 0.6, 0.92],
    [13, 0.6, 0.92],
  ]
  for (const [offset, min, max] of ranges) {
    const species = assetCatalog[[1444, 1445, 1446, 1004, 1447, 1448, 1449, 1450, 1451, 1452, 1453, 1454, 1007, 1455, 1456][offset]].name
    const recipe = { species, detail: specimenDetail(species) }
    assert.equal(recipe.detail, 'closeup')
    const { foliage } = grow(recipe)
    foliage.computeBoundingBox()
    const height = foliage.boundingBox.max.y
    assert.ok(height >= min && height <= max, `${species}: ${height}`)
    assert.deepEqual(foliage.attributes.position.array, grow(recipe).foliage.attributes.position.array)
    assert.equal(grow({ ...recipe, density: 0 }).leaves, 0)
  }
})

test('prairie plants fit mature flowering heights', () => {
  const ranges = [
    ["Showy Goldenrod", 0.6096, 2.1336],
    ["Canada Goldenrod", 0.6096, 1.8288],
    ["Smooth Aster", 0.6096, 1.2192],
    ["Rough Blazing Star", 0.9144, 1.5240],
    ["Gray-headed Coneflower", 0.9144, 1.5240],
    ["Missouri Ironweed", 0.9144, 1.5240],
    ["Boneset", 1.2192, 1.8288],
    ["Lanceleaf Coreopsis", 0.3048, 0.9144],
    ["Ohio Spiderwort", 0.6096, 0.9144],
    ["Culver's Root", 1.2192, 2.1336],
    ["Foxglove Beardtongue", 0.6096, 1.2192],
    ["Rattlesnake Master", 1.2192, 1.8288],
    ["Compass Plant", 1.5240, 2.7432],
    ["Prairie Smoke", 0.1524, 0.4572],
    ["Sweet Black-eyed Susan", 0.9144, 1.5240],
  ]
  ranges.forEach(([species, low, high], i) => {
    assert.equal(assetCatalog[[1463, 1464, 1465, 1466, 1467, 1468, 1469, 1006, 1470, 1471, 1472, 1473, 1474, 1008, 1475][i]].name, species)
    const { foliage } = grow({ species, detail: specimenDetail(species) })
    foliage.computeBoundingBox()
    const h = foliage.boundingBox.max.y
    assert.ok(h >= low && h <= high, `${species}: ${h}`)
    foliage.dispose()
  })
})

test('Michigan wetland and woodland specimens retain their taxon, order and mature height', () => {
  const ranges = [
    ['Blue Flag Iris', 'Iris versicolor', 0.6096, 0.9144],
    ['Blue Vervain', 'Verbena hastata', 0.6096, 1.5240],
    ['Wild Blue Phlox', 'Phlox divaricata', 0.1524, 0.3048],
    ['Obedient Plant', 'Physostegia virginiana', 0.9144, 1.2192],
    ['Indian Grass', 'Sorghastrum nutans', 1.5240, 2.1336],
    ['Virginia Bluebells', 'Mertensia virginica', 0.4572, 0.6096],
    ['Bloodroot', 'Sanguinaria canadensis', 0.1524, 0.2286],
    ['Mayapple', 'Podophyllum peltatum', 0.3048, 0.4572],
    ['Jack-in-the-pulpit', 'Arisaema triphyllum', 0.3048, 0.7620],
    ['Wild Ginger', 'Asarum canadense', 0.1524, 0.3048],
    ['Virginia Wild Strawberry', 'Fragaria virginiana', 0.1015, 0.2286],
    ['Canada Anemone', 'Anemone canadensis', 0.3048, 0.6096],
    ['Sensitive Fern', 'Onoclea sensibilis', 0.3048, 0.6096],
    ['Cinnamon Fern', 'Osmundastrum cinnamomeum', 0.6096, 1.8288],
    ['Christmas Fern', 'Polystichum acrostichoides', 0.3048, 0.9144],
  ]
  ranges.forEach(([species, latin, low, high], i) => {
    const entry = assetCatalog[1476 + i]
    assert.equal(entry.name, species)
    assert.equal(entry.botanicalName, latin)
    assert.ok(entry.regions.includes('michigan'))
    const { foliage } = grow({ species, detail: specimenDetail(species) })
    foliage.computeBoundingBox()
    const h = foliage.boundingBox.max.y
    assert.ok(h >= low && h <= high, `${species}: ${h}`)
    foliage.dispose()
  })
})
