import assert from 'node:assert/strict'
import test from 'node:test'
import { Line3, Quaternion, Vector3 } from 'three'
import {
  createForestModel,
  createMeshLOD,
  createTree,
  generateMaps,
  getLeafTransforms,
  grow,
  presets,
  rules,
} from '../src/index.js'
import { bareShoots, plantKind } from '../src/plants/catalog.js'
import { partKey } from '../editor/parts.js'

const shrubs = Object.keys(presets).filter((species) => plantKind[species] === 'shrub')
const stride = 11
const kinds = ['leaf', 'shoot', 'organ']

// Every leaf, card and flower as a line from its foot to its tip.
function parts({ foliage: { leafFrames, rigLinks } }) {
  const list = { leaf: [], shoot: [], organ: [] }
  for (let i = 0; i < leafFrames.length; i += stride) {
    const foot = new Vector3().fromArray(leafFrames, i + 1)
    const tip = new Vector3(0, leafFrames[i + 9], 0).applyQuaternion(new Quaternion().fromArray(leafFrames, i + 4)).add(foot)
    list[kinds[leafFrames[i + 10]]].push(Object.assign(new Line3(foot, tip), {
      place: i / stride, branch: rigLinks[(2 * i) / stride], length: leafFrames[i + 9],
    }))
  }
  return list
}
const tileAt = (uv, i) => Math.min(1, Math.floor(2 * uv.getX(i))) + 2 * Math.min(1, Math.floor(2 * uv.getY(i)))
const finite = (geometry) => {
  for (const [name, { array }] of Object.entries(geometry.attributes)) assert.ok(array.every(Number.isFinite), name)
}

test('every shrub in leaf offers branch cards and keeps its own leaves by default', () => {
  assert.ok(shrubs.length > 200)
  for (const species of shrubs) {
    const p = rules({ species })
    // The leafless Kerda has nothing to put on a card.
    assert.equal(p.branchCards, species === 'Kerda' ? undefined : 'off', species)
    if (p.branchCards) assert.equal(rules({ species, branchCards: 'crossed' }).branchCards, 'crossed')
  }
  // These flower or fruit on bare wood. Cards change nothing until they leaf out.
  const bare = shrubs.filter((species) => bareShoots(rules({ species })))
  assert.deepEqual(bare.sort(), ['Golden Bell', 'Pussy Willow', 'Winterberry'])
  for (const species of bare) {
    const [off, crossed] = ['off', 'crossed'].map((branchCards) => grow({ species, branchCards }))
    assert.deepEqual(crossed.foliage.attributes.position.array, off.foliage.attributes.position.array, species)
    assert.equal(parts(crossed).shoot.length, 0)
  }
  assert.ok(parts(grow({ species: 'Winterberry', branchCards: 'single', phenology: { day: 200 } })).shoot.length > 0)
})

test('cards take the place of leaves and twigs, and fill the same crown', () => {
  for (const [species, share] of [
    ['Common Lilac', 0.4],
    ['Common Box', 0.25],
    ['Common Hazel', 0.3],
    ['Rosemary', 0.45],
    ['American Elderberry', 0.5],
    ['Poinsettia', 0.65],
    ['Bigleaf Hydrangea', 0.5],
    // Thin to begin with, so there is less to save.
    ['Aak', 1],
  ]) {
    const [off, single, crossed] = ['off', 'single', 'crossed'].map((branchCards) => grow({ species, branchCards }))
    const size = ({ wood, foliage }) => (wood.index.count + foliage.index.count) / 3
    assert.ok(size(single) < size(crossed) && size(crossed) < share * size(off), `${species} ${size(crossed) / size(off)}`)
    const full = parts(off), one = parts(single), two = parts(crossed)
    assert.equal(full.shoot.length, 0)
    assert.equal(one.leaf.length + two.leaf.length, 0, 'no loose leaves are left')
    assert.equal(two.shoot.length, 2 * one.shoot.length)
    assert.ok(Math.abs(one.organ.length / Math.max(1, full.organ.length) - 1) < 0.25 || !full.organ.length, species)
    // A card stands close to every spot that had leaves.
    const { height } = rules({ species })
    const middle = new Vector3(), near = new Vector3()
    let far = 0, checked = 0
    for (let i = 0; i < full.leaf.length; i += Math.ceil(full.leaf.length / 300)) {
      full.leaf[i].getCenter(middle)
      const gap = Math.min(...one.shoot.map((card) => card.closestPointToPoint(middle, true, near).distanceTo(middle)))
      checked++
      if (gap > 0.07 * height) far++
    }
    assert.ok(far <= 0.04 * checked, `${species}: ${far} of ${checked} leaves have no card near`)
    for (const { wood, foliage } of [single, crossed]) {
      finite(wood)
      finite(foliage)
    }
  }
})

test('two crossed cards follow each other, share a foot and turn a face outward', () => {
  for (const species of ['Common Lilac', 'Rosemary', 'Common Hazel']) {
    const tree = createTree({ species, branchCards: 'crossed', resolution: 128 })
    const { position, normal, uv } = tree.children[1].geometry.attributes
    const frames = getLeafTransforms(tree, { includeOrgans: true })
    const verts = position.count / frames.length
    const { height } = tree.recipe
    let cards = 0, outside = 0
    for (let i = 0; i < frames.length; i += 2) {
      const [a, b] = [frames[i], frames[i + 1]]
      assert.equal(a.kind === 'shoot', b?.kind === 'shoot', 'flowers never split a pair')
      if (a.kind !== 'shoot') continue
      assert.deepEqual([a.position, a.size], [b.position, b.size])
      // Shrubs with flowers of their own have one picture of a shoot, others three.
      const same = tileAt(uv, verts * i) === tileAt(uv, verts * (i + 1))
      assert.equal(same, species !== 'Common Hazel')
      const [u, v] = [a, b].map(({ quaternion }) => new Vector3(0, 0, 1).applyQuaternion(new Quaternion(...quaternion)))
      assert.ok(Math.abs(u.dot(v)) < 1e-4, 'at right angles')
      // Files light a card by its front.
      const out = new Vector3(...a.position).setY(0)
      if (out.length() < 0.2 * height) continue
      for (const k of [i, i + 1]) {
        cards++
        const n = new Vector3().fromBufferAttribute(normal, verts * k)
        if (n.dot(out) > -0.2 * out.length()) outside++
      }
    }
    assert.ok(cards > 100 && outside > 0.9 * cards, `${species} ${outside} of ${cards}`)
    tree.dispose()
  }
})

// Area of the cards and the flowers, and how many triangles face their normal.
function areas(mesh, organs) {
  const { position, normal, uv } = mesh.geometry.attributes
  const ids = mesh.geometry.index.array
  const [a, b, c, n] = Array.from({ length: 4 }, () => new Vector3())
  const sum = { card: 0, flower: 0, agree: 0 }
  for (let i = 0; i < ids.length; i += 3) {
    ;[a, b, c].forEach((v, k) => v.fromBufferAttribute(position, ids[i + k]))
    b.sub(a).cross(c.sub(a))
    sum[organs.has(tileAt(uv, ids[i])) ? 'flower' : 'card'] += b.length() / 2
    sum.agree += b.dot(n.fromBufferAttribute(normal, ids[i])) > 0
  }
  sum.agree /= ids.length / 3
  return sum
}

test('lower detail thins cards in pairs, and flowers keep their colour, size and side', () => {
  for (const branchCards of ['off', 'crossed']) {
    const tree = createTree({ species: 'Bigleaf Hydrangea', branchCards, resolution: 128 })
    const frames = getLeafTransforms(tree, { includeOrgans: true })
    const { uv, position } = tree.children[1].geometry.attributes
    const step = position.count / frames.length
    const organs = new Set(frames.flatMap(({ kind }, i) => (kind === 'organ' ? [tileAt(uv, i * step)] : [])))
    assert.ok(organs.size > 0 && !organs.has(1))
    const full = areas(tree.children[1], organs)
    let last = tree.stats.triangles
    for (const factor of [0.5, 0.2, 0.05]) {
      const level = createMeshLOD(tree, factor)
      const left = getLeafTransforms(level, { includeOrgans: true })
      const count = (kind) => left.filter((frame) => frame.kind === kind).length
      assert.ok(count('organ') > 0)
      if (branchCards === 'crossed') {
        assert.ok(count('shoot') > 0 && count('shoot') % 2 === 0)
        const shoots = left.filter((frame) => frame.kind === 'shoot')
        for (let i = 0; i < shoots.length; i += 2) assert.deepEqual(shoots[i].position, shoots[i + 1].position)
      }
      const now = areas(level.children[1], organs)
      // Fewer cards and flowers grow to cover for the ones that went.
      assert.ok(now.card > 0.75 * full.card && now.card < 1.05 * full.card)
      assert.ok(now.flower > 0.75 * full.flower && now.flower < 1.05 * full.flower)
      assert.ok(now.agree > 0.95)
      assert.ok(level.stats.triangles <= last)
      last = level.stats.triangles
      level.dispose()
    }
    tree.dispose()
  }
})

test('cards grow from the branch they are tied to, and carry the flowers of their twig', () => {
  for (const species of ['Common Lilac', 'Dog Rose', 'American Elderberry']) {
    const plant = grow({ species, branchCards: 'single' })
    const { lodGrids } = plant.wood
    const { position } = plant.wood.attributes
    const { height } = rules({ species })
    const start = []
    let next = 0
    for (let i = 0; i < lodGrids.length; i += 3) {
      start.push(next)
      next += (lodGrids[i] + 1) * (lodGrids[i + 1] + 1)
    }
    const point = new Vector3()
    const reach = (id, foot) => {
      let best = Infinity
      const count = (lodGrids[3 * id] + 1) * (lodGrids[3 * id + 1] + 1)
      for (let i = start[id]; i < start[id] + count; i++)
        best = Math.min(best, point.fromBufferAttribute(position, i).distanceTo(foot))
      return best
    }
    const { shoot, organ } = parts(plant)
    const hosts = new Map()
    for (const card of shoot) {
      assert.ok(card.branch >= 0 && card.branch < start.length)
      assert.ok(reach(card.branch, card.start) < 0.06 * height, species)
      hosts.set(card.branch, [...(hosts.get(card.branch) ?? []), card])
    }
    // The twig is drawn on the card, so its flowers move with the same branch.
    const near = new Vector3()
    const apart = organ.filter((flower) => !hosts.get(flower.branch)?.some((card) =>
      card.closestPointToPoint(flower.start, true, near).distanceTo(flower.start) < 0.16 * height))
    assert.ok(organ.length > 50 && apart.length < 0.05 * organ.length, `${species} ${apart.length} of ${organ.length}`)
  }
})

test('cards survive a cut, new shoots, leaf limits and height caps', () => {
  const look = { species: 'Common Lilac', branchCards: 'crossed' }
  const usual = parts(grow(look)).shoot.reduce((sum, card, _, all) => sum + card.length / all.length, 0)
  for (const change of [
    { cutHeight: 0.8, regrowthYears: 0 },
    { cutHeight: 0.8, regrowthYears: 3 },
    { cutHeight: 0.5, regrowthYears: 5, cutBranches: 'clear', cutAngle: 30 },
    { leafLow: 0.4, leafHigh: 0.8 },
    { heightCap: 1.6 },
    { cutHeight: 0.8, regrowthYears: 3, leafLow: 0.2, leafHigh: 0.5 },
  ]) {
    const plant = grow({ ...look, ...change })
    const { shoot } = parts(plant)
    const label = JSON.stringify(change)
    finite(plant.wood)
    finite(plant.foliage)
    assert.ok(plant.foliage.rigLinks.every(Number.isFinite), label)
    assert.ok(shoot.length > 0, label)
    for (let i = 0; i < shoot.length; i += 2) {
      assert.ok(shoot[i].place % 2 === 0 && shoot[i + 1].place === shoot[i].place + 1, label)
      assert.ok(shoot[i].start.equals(shoot[i + 1].start), label)
    }
    if (change.regrowthYears) {
      const mean = shoot.reduce((sum, card) => sum + card.length / shoot.length, 0)
      assert.ok(mean > 0.6 * usual && mean < 1.5 * usual, `${label}: cards ${mean / usual} of the usual length`)
    }
    if (change.leafLow) {
      const { height } = rules(look)
      const heights = shoot.map((card) => card.getCenter(new Vector3()).y / height)
      const out = heights.filter((y) => y < change.leafLow - 0.06 || y > change.leafHigh + 0.06)
      assert.ok(out.length < 0.02 * heights.length, `${label} ${out.length}`)
    }
  }
})

test('a card shows as many leaves as asked for, at the size the shrub has them', () => {
  const look = { species: 'Common Lilac', branchCards: 'crossed', organ: 'none', resolution: 256 }
  const filled = (change) => {
    const { image: { data, width } } = generateMaps({ ...look, ...change }, 'leaf').albedo
    let count = 0
    for (let y = 0; y < width / 2; y++)
      for (let x = width / 2; x < width; x++) if (data[4 * (y * width + x) + 3] > 109) count++
    return count / (width / 2) ** 2
  }
  assert.equal(rules(look).cardLeaves, 32)
  const [few, usual, many] = [10, 32, 60].map((cardLeaves) => filled({ cardLeaves }))
  assert.ok(few < 0.7 * usual && many > 1.1 * usual, [few, usual, many].join())
  const key = (change) => partKey('leaf', rules({ ...look, ...change }))
  const { leafSize } = rules(look)
  assert.equal(key({ leafSize: 1.01 * leafSize }), key({}), 'small steps keep the texture')
  assert.notEqual(key({ leafSize: 1.5 * leafSize }), key({}))
  // Single leaves are scaled in the mesh and need no new texture.
  const plain = (change) => partKey('leaf', rules({ species: 'Common Lilac', ...change }))
  assert.equal(plain({ leafSize: 1.5 * leafSize }), plain({}))
})

test('fruit of the season hangs on card trees and shrubs as on full ones', () => {
  for (const [species, day] of [['Black Cherry', 240], ['American Elderberry', 240], ['Common Ninebark', 165]]) {
    const [off, single] = ['off', 'single'].map((branchCards) => grow({ species, branchCards, phenology: { day } }))
    const count = (plant) => parts(plant).organ.length + (plant.foliage.userData.seasonalClusters?.mounts?.length ?? 0)
    assert.ok(count(off) > 0, species)
    assert.ok(Math.abs(count(single) / count(off) - 1) < 0.35, `${species} ${count(single)} of ${count(off)}`)
  }
})

test('a distant forest shows the same shrub whether it is built from cards or leaves', () => {
  const far = (change) => {
    const model = createForestModel({ species: 'Common Ninebark', ...change }, { detail: 0.5, resolution: 256 })
    const { data } = model.children[1].material.map.image
    const count = model.children[1].geometry.index.count
    model.dispose?.()
    return { data, count }
  }
  const full = far({}), cards = far({ branchCards: 'crossed' })
  assert.ok(full.count > 0 && full.data.some((x, i) => i % 4 === 3 && x > 0))
  assert.equal(cards.count, full.count)
  assert.deepEqual(cards.data, full.data)
})
