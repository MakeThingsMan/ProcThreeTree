import assert from 'node:assert/strict'
import test from 'node:test'
import { createTree, createMeshLOD, grow } from '../src/index.js'
import { bakeCollars } from '../editor/bark-bake.js'

const edge = (a, i, j, n) => {
  let sum = 0
  for (let k = 0; k < n; k++) sum += (a.getComponent(i, k) - a.getComponent(j, k)) ** 2
  return Math.sqrt(sum)
}

test('bark keeps its scale around a buttressed foot', () => {
  for (const species of ['Kapok', 'Bigleaf Mahogany', 'Tualang']) {
    const { wood, foliage } = grow({ species })
    const { position, uv, joint } = wood.attributes
    const sides = wood.lodGrids[1]
    // Metres of trunk per tile across the grain, on the chart that is drawn.
    const spacing = (row) => {
      let length = 0,
        tiles = 0
      for (let s = 0; s < sides; s++) {
        const i = row * (sides + 1) + s
        const chart = joint.getZ(i) > 0.5 ? joint : uv
        length += edge(position, i, i + 1, 3)
        tiles += Math.abs(chart.getX(i + 1) - chart.getX(i))
      }
      return length / tiles
    }
    const bole = spacing(Math.round(wood.lodGrids[0] * 0.4))
    assert.equal(joint.getZ(0), 1)
    for (let row = 0; row < wood.lodGrids[0] * 0.3; row++)
      assert.ok(spacing(row) < bole * 2.8, `${species} smears at ring ${row}`)
    wood.dispose()
    foliage.dispose()
  }
  const plain = grow({ species: 'English Oak' })
  assert.equal(plain.wood.attributes.joint.getZ(0), 0, 'a modest flare keeps a single chart')
  plain.wood.dispose()
  plain.foliage.dispose()
})

test('palms and cycads rise from the ground without woody spurs', () => {
  for (const species of ['Coconut Palm', 'Jelly Palm', 'Madagascar Cycad', 'Canary Island Date Palm']) {
    const { wood, foliage } = grow({ species })
    const { position } = wood.attributes
    const first = (wood.lodGrids[0] + 1) * (wood.lodGrids[1] + 1)
    let rim = 0,
      reach = 0
    for (let i = 0; i <= wood.lodGrids[1]; i++)
      rim = Math.max(rim, Math.hypot(position.getX(i), position.getZ(i)))
    for (let i = first; i < position.count; i++)
      if (position.getY(i) < 0.05 * rim)
        reach = Math.max(reach, Math.hypot(position.getX(i), position.getZ(i)))
    assert.ok(reach <= rim, species)
    wood.dispose()
    foliage.dispose()
  }
})

test('exported bark repeats on the foot and leaves the tree untouched', () => {
  const tree = createTree({ species: 'Kapok', resolution: 128 })
  const lod = createMeshLOD(tree, 0.12)
  for (const model of [tree, lod]) {
    const { geometry, material } = model.children[0]
    const uv = geometry.attributes.uv.array.slice(),
      joint = geometry.attributes.joint.array.slice()
    const copy = geometry.clone()
    for (const key of Object.keys(geometry.attributes)) copy.setAttribute(key, geometry.attributes[key])
    assert.ok(bakeCollars(copy, material))
    assert.deepEqual(geometry.attributes.uv.array, uv)
    assert.deepEqual(geometry.attributes.joint.array, joint)
    assert.equal(copy.index.count, geometry.index.count)
    // The lowest ring now carries the second chart and needs no baked texels.
    assert.equal(copy.attributes.uv.getX(3), joint[9])
    assert.equal(copy.attributes.joint.getZ(3), 0)
    copy.dispose()
  }
  lod.dispose()
  tree.dispose()
})

test('roots end in a blunt, low toe close to the flare', () => {
  // Rows and sides of the first root follow the trunk grid.
  const toes = (species) => {
    const { wood, foliage } = grow({ species })
    const { position } = wood.attributes
    const [rows, sides, , segments, around] = wood.lodGrids
    let rim = 0
    for (let i = 0; i <= sides; i++) rim = Math.max(rim, Math.hypot(position.getX(i), position.getZ(i)))
    const list = []
    for (let k = 0, base = (rows + 1) * (sides + 1); k < 9; k++, base += (segments + 1) * (around + 1)) {
      const ring = (row) => base + row * (around + 1)
      const width = (row) =>
        edge(position, ring(row) + (around >> 2), ring(row) + around - (around >> 2), 3)
      const last = segments - 1
      list.push({
        reach: Math.hypot(position.getX(ring(segments)), position.getZ(ring(segments))) / rim,
        blunt: width(last) / edge(position, ring(last), ring(segments), 3),
      })
    }
    wood.dispose()
    foliage.dispose()
    return list
  }
  for (const species of ['English Oak', 'Service Tree', 'Scots Pine', 'Silver Birch'])
    for (const { reach, blunt } of toes(species)) {
      assert.ok(reach < (species === 'Silver Birch' ? 1.06 : 1.35), `${species} reaches ${reach}`)
      assert.ok(blunt > 2, `${species} ends in a point: ${blunt}`)
    }
})
