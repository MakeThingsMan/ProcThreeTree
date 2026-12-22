import assert from 'node:assert/strict'
import test from 'node:test'
import { createTree, createMeshLOD, findSpecies } from '../src/index.js'
import { specimenDetail } from '../editor/detail.js'
import { objSnapshot } from '../editor/model-export.js'
import { cover } from '../src/plants/catalog.js'
import { leafyShoots, seedHeads, tussocks } from '../src/plants/seed-heads.js'

test('OBJ grass tint baking does not flatten crop patterns', () => {
  const tree = createTree({ species: 'Watermelon', detail: 'closeup', resolution: 128 })
  assert.equal(objSnapshot(tree), tree)
  tree.dispose()
})

test('close-up grass bakes its vertex tints into the OBJ atlas without changing the source', () => {
  const tree = createTree({ species: 'Wood Millet', detail: 'closeup', resolution: 256 })
  const snapshot = objSnapshot(tree)
  const mesh = snapshot.children[1].geometry
  assert.ok(mesh.attributes.color.array.every((x) => x === 1))
  assert.ok(tree.children[1].geometry.attributes.color.array.some((x) => x !== 1))
  assert.notDeepEqual(snapshot.maps.leaf.albedo.image.data, tree.maps.leaf.albedo.image.data)
  tree.dispose()
})

test('OBJ grass remaps opacity and packed height with the tinted surface', () => {
  const tree = createTree({ species: 'Wood Millet', detail: 'closeup', resolution: 256 })
  const { albedo, orm } = tree.maps.leaf
  for (let i = 0; i < 256 * 256; i++) {
    albedo.image.data[i * 4 + 3] = i % 256
    orm.image.data[i * 4 + 3] = i >> 8
  }
  const { leaf } = objSnapshot(tree).maps
  const corner = (128 * 256 + 128) * 4 + 3
  assert.equal(leaf.albedo.image.data[corner], 130)
  assert.equal(leaf.orm.image.data[corner], 130)
  tree.dispose()
})

test('every full grass specimen has rooted 3D foliage and a populated reduced atlas', () => {
  for (const { name: species } of findSpecies({ kind: 'grass' })) {
    const tree = createTree({ species, detail: specimenDetail(species), resolution: 128 })
    const mesh = tree.children[1].geometry
    assert.ok(tree.stats.triangles > 1000 && tree.stats.triangles < 100000, species)
    assert.ok(mesh.attributes.position.array.every(Number.isFinite), species)
    assert.ok(tree.bounds.min.y < 0.01 && tree.bounds.max.y > tree.recipe.height * 0.6, species)
    const { data, width } = tree.maps.leaf.albedo.image
    for (let panel = 0; panel < 3; panel++) {
      let opaque = 0
      const half = width / 2
      for (let j = 0; j < half; j++)
        for (let i = 0; i < half; i++) {
          const k = (j + (panel >> 1) * half) * width + i + (panel % 2) * half
          if (data[4 * k + 3] > 128) opaque++
        }
      assert.ok(opaque > 30, species)
    }
    const lod = createMeshLOD(tree, 0.028)
    assert.equal(lod.stats.triangles, 4, species)
    lod.dispose()
    tree.dispose()
  }
})

test('seed head and habit tables name catalogued grasses and stay deterministic', () => {
  for (const table of [seedHeads, leafyShoots, tussocks])
    for (const species of Object.keys(table)) assert.ok(cover[species], species)
  for (const species of ['Pampas Grass', 'Beach Spinifex', 'Alpine Timothy']) {
    const grow = (seed) => {
      const tree = createTree({ species, seed, detail: 'closeup', resolution: 128 })
      const { array } = tree.children[1].geometry.attributes.position
      tree.dispose()
      return array
    }
    assert.deepEqual(grow(5), grow(5), species)
    assert.notDeepEqual(grow(5), grow(6), species)
  }
})

test('creeping grasses root along runners and canes from one crown', () => {
  const reach = (species) => {
    const tree = createTree({ species, detail: 'closeup', resolution: 128 })
    const { array } = tree.children[1].geometry.attributes.position
    const height = tree.recipe.height
    let far = 0
    // Rooted vertices only: leaves arch down to the soil further out.
    for (let i = 0; i < array.length; i += 3)
      if (Math.abs(array[i + 1]) < height * 0.004) far = Math.max(far, Math.hypot(array[i], array[i + 2]) / height)
    tree.dispose()
    return far
  }
  assert.ok(reach('Seashore Dropseed') > 0.25)
  assert.ok(reach('Common Reed') < 0.2)
})

test('Japanese Blood Grass reddens with height and keeps a green foot', () => {
  const tree = createTree({ species: 'Japanese Blood Grass', detail: 'closeup', resolution: 128 })
  const { position, color } = tree.children[1].geometry.attributes
  const red = [0, 0]
  const all = [0, 0]
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) / tree.recipe.height
    const zone = y < 0.12 ? 0 : y > 0.5 ? 1 : -1
    if (zone < 0) continue
    all[zone]++
    if (color.getX(i) > color.getY(i) * 3) red[zone]++
  }
  tree.dispose()
  assert.ok(red[0] / all[0] < 0.05, `${red[0]} of ${all[0]} low vertices are red`)
  assert.ok(red[1] / all[1] > 0.7, `${red[1]} of ${all[1]} high vertices are red`)
})
