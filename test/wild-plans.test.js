import assert from 'node:assert/strict'
import test from 'node:test'
import { createMeshLOD, createTree, findSpecies, grow } from '../src/index.js'
import { cover } from '../src/plants/catalog.js'
import { cutoutReach, wildPlans } from '../src/plants/wild-plans.js'

const flowers = new Set(findSpecies({ kind: 'flower' }).map((a) => a.name))
const extent = ({ foliage }) => {
  foliage.computeBoundingBox()
  return foliage.boundingBox
}

test('species plans name catalogue flowers and stay inside their distant cutouts', () => {
  for (const species of Object.keys(wildPlans)) {
    assert.ok(flowers.has(species), species)
    const { height, spread } = cover[species]
    const { min, max } = extent(grow({ species, detail: 'closeup' }))
    const reach = Math.max(max.x, -min.x, max.z, -min.z) / height
    assert.ok(reach < spread * cutoutReach(species) * 1.1, `${species} reaches ${reach}`)
    assert.ok(max.y > height * 0.5 && max.y < height * 1.1, `${species} is ${max.y} m tall`)
    assert.ok(min.y > -0.02 * height, species + ' sinks into the ground')
  }
})

test('planned flowers repeat for a seed, vary between seeds and vanish at zero density', () => {
  for (const species of ['Cretan Sowbread', 'Cow Parsley', 'Michigan Lily', 'Primrose']) {
    const positions = (options) => grow({ species, detail: 'closeup', ...options }).foliage.attributes.position.array
    assert.deepEqual(positions({ seed: 7 }), positions({ seed: 7 }))
    assert.notDeepEqual(positions({ seed: 7 }), positions({ seed: 8 }))
    assert.equal(positions({ density: 0 }).length, 0)
    assert.ok(positions({ variant: 'peak' }).length > positions({ variant: 'sparse' }).length)
  }
})

test('cutouts of low, wide herbs cover the whole detailed plant', () => {
  for (const species of ['Fragrant White Water Lily', 'Sharp-lobed Hepatica', 'Spring Beauty']) {
    const tree = createTree({ species, detail: 'closeup', resolution: 128 })
    const lod = createMeshLOD(tree, 0.01)
    const width = (t) => t.bounds.max.x - t.bounds.min.x
    lod.children[1].geometry.computeBoundingBox()
    const { min, max } = lod.children[1].geometry.boundingBox
    assert.ok(max.x - min.x > 0.8 * width(tree), species)
    lod.dispose()
    tree.dispose()
  }
})
