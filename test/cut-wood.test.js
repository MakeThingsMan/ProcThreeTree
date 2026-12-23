import assert from 'node:assert/strict'
import test from 'node:test'
import { inflateSync } from 'node:zlib'
import { Vector3 } from 'three'
import {
  createForestModel,
  createMeshLOD,
  createTree,
  createTreeRig,
  generateMaps,
  grow,
  rules,
} from '../src/index.js'
import { cutTiles } from '../src/cut-wood.js'
import { getForestBuffers } from '../src/forest/buffers.js'
import { isEndGrain, woodParts } from '../src/wood-parts.js'
import { enginePack, ptt } from '../editor/engine-pack.js'
import { partKey } from '../editor/parts.js'
import { robloxBlocks } from '../editor/roblox-blocks.js'
import { robloxMesh } from '../editor/roblox-mesh.js'

const oak = { species: 'English Oak', seed: 21, resolution: 128 }
const stump = { ...oak, cutHeight: 2, cutAngle: 20, regrowthYears: 0 }
const stubs = { ...oak, deadStubs: { amount: 0.8 } }
const triangles = (mesh) => mesh.geometry.index.count / 3
const names = (list) => list.map((mesh) => mesh.name)

// Each sawn or broken end: its limb, the kind of cap, the way it faces, its
// centre, its rim and the box it takes up in the atlas.
function ends(geometry) {
  const { lodGrids, tipCaps = [], tipSources = [], attributes } = geometry
  const { position, normal, joint } = attributes
  const at = (attribute, i) => new Vector3().fromBufferAttribute(attribute, i)
  const list = []
  let i = position.count - tipSources.length
  tipCaps.forEach((cap, id) => {
    if (!cap) return
    const rim = Array.from({ length: lodGrids[3 * id + 1] + 1 }, (_, s) => i + s)
    const box = [Infinity, Infinity, -Infinity, -Infinity]
    for (const k of rim)
      [joint.getX(k), joint.getY(k)].forEach((x, axis) => {
        box[axis] = Math.min(box[axis], x)
        box[axis + 2] = Math.max(box[axis + 2], x)
      })
    i += rim.length + cap - 1
    list.push({ id, cap, box, facing: at(normal, rim[0]), centre: at(position, i - 1), rim: rim.map((k) => at(position, k)) })
  })
  assert.equal(i, position.count)
  return list
}

test('sawn and broken ends are marked, and each shows its own round of the atlas', () => {
  for (const [recipe, trunk] of [[stump, true], [stubs, false], [{ ...oak, habit: 'pollarded' }, true]]) {
    const { wood } = grow(recipe)
    const { index, attributes: { joint } } = wood
    let faces = 0
    for (let i = 0; i < index.count; i += 3) {
      const marks = [0, 1, 2].map((k) => isEndGrain(wood, index.getX(i + k)))
      assert.ok(marks.every((mark) => mark === marks[0]), 'no triangle mixes bark and timber')
      faces += marks[0]
    }
    const list = ends(wood)
    assert.equal(faces, list.reduce((sum, end) => sum + end.rim.length - 1, 0))
    assert.equal(list[0].id === 0, trunk)
    const tiles = cutTiles(trunk)
    for (const { box, facing, centre, rim, id } of list) {
      const [x, y, right, bottom] = box
      const tile = tiles.find((t) => x > t.x && y > t.y && right < t.x + t.size && bottom < t.y + t.size)
      assert.ok(tile, 'a cut stays inside one tile')
      assert.equal(!!tile.trunk, id === 0)
      // Bark is left round the timber for the smaller mipmaps.
      assert.ok(x - tile.x > 0.02 * tile.size && right - x > 0.9 * tile.size)
      for (const point of rim) assert.ok(Math.abs(point.clone().sub(centre).dot(facing)) < 0.35 * point.distanceTo(centre) + 0.01)
    }
    for (let i = 0; i < joint.count; i++)
      if (isEndGrain(wood, i))
        assert.ok([joint.getX(i), joint.getY(i)].every((x) => x >= 0 && x <= 1))
  }
})

test('trunks and stems are sawn at the height and angle asked for', () => {
  for (const [species, cutHeight, lean] of [
    ['English Oak', 2, 0],
    ['Norway Spruce', 4.8, 25],
    ['Coconut Palm', 2.6, 40],
    ['Common Lilac', 0.65, 25],
  ]) {
    const recipe = { species, cutHeight, cutAngle: lean, regrowthYears: 0, resolution: 128 }
    const whole = grow({ species, resolution: 128 })
    const kept = grow({ ...recipe, cutBranches: 'keep' })
    const cleared = grow({ ...recipe, cutBranches: 'clear' })
    for (const { wood } of [kept, cleared]) {
      const [trunk] = ends(wood)
      // The first limb of a shrub is its rootstock, which the cut does not reach.
      assert.equal(trunk.id === 0, species !== 'Common Lilac')
      assert.ok(Math.abs(trunk.centre.y - cutHeight) < 0.02, species + ' ' + trunk.centre.y)
      assert.ok(Math.abs(trunk.facing.angleTo(new Vector3(0, 1, 0)) * 180 / Math.PI - lean) < 0.5, species)
      for (const point of trunk.rim)
        assert.ok(Math.abs(point.sub(trunk.centre).dot(trunk.facing)) < 1e-4, species + ' face is flat')
    }
    // No stem stands above the cut, however the face slants.
    const { position } = cleared.wood.attributes
    let top = 0
    for (let i = 0; i < position.count; i++) top = Math.max(top, position.getY(i))
    assert.ok(top < cutHeight * 1.1, species + ' ' + top)
    assert.equal(cleared.leaves, 0, species)
    assert.ok(kept.leaves < whole.leaves)
    if (species === 'Norway Spruce' || species === 'Common Lilac') {
      assert.ok(kept.leaves > 0, species + ' keeps its lower branches')
      assert.ok(kept.wood.index.count > cleared.wood.index.count)
      // What stays is where it was: no leaf appears that the whole plant lacks.
      const feet = ({ foliage: { leafFrames } }) => {
        const set = new Set()
        for (let i = 0; i < leafFrames.length; i += 11) set.add([1, 2, 3].map((k) => leafFrames[i + k].toFixed(3)).join())
        return set
      }
      const before = feet(whole)
      for (const foot of feet(kept)) assert.ok(before.has(foot), species)
    }
    const later = grow({ ...recipe, cutBranches: 'clear', regrowthYears: 3 })
    // A palm has one growing point and dies when it is cut away.
    assert.equal(later.leaves > 0, species !== 'Coconut Palm', species)
  }
})

test('a cut shrub sprouts from all its stems and opens outward', () => {
  for (const branchCards of ['off', 'crossed']) {
    const recipe = { species: 'Common Hazel', branchCards, cutHeight: 0.35, cutBranches: 'clear' }
    const stems = grow({ ...recipe, regrowthYears: 0 }).wood
    const { lodGrids, rigLinks, attributes: { position } } = grow({ ...recipe, regrowthYears: 3 }).wood
    const old = stems.lodGrids.length / 3
    const sprouting = new Set()
    const reach = { foot: 0, tip: 0 }
    let start = 0, shoots = 0
    for (let id = 0; id < lodGrids.length / 3; id++) {
      const [rows, cols] = lodGrids.slice(3 * id, 3 * id + 2)
      const away = (row) => {
        const sum = new Vector3(), v = new Vector3()
        for (let s = 0; s < cols; s++) sum.add(v.fromBufferAttribute(position, start + row * (cols + 1) + s))
        return Math.hypot(sum.x, sum.z) / cols
      }
      // Shoots grow from the old stems, twigs from the shoots.
      if (id >= old && rigLinks[3 * id] < old) {
        sprouting.add(rigLinks[3 * id])
        reach.foot += away(0)
        reach.tip += away(rows)
        shoots++
      }
      start += (rows + 1) * (cols + 1)
    }
    assert.ok(shoots >= 16 && sprouting.size >= 9, `${shoots} shoots on ${sprouting.size} stems`)
    assert.ok(reach.tip > 1.4 * reach.foot, `${reach.foot / shoots} to ${reach.tip / shoots}`)
  }
})

test('files split bark and cut wood at every detail level without losing a triangle', () => {
  const plain = createTree(oak)
  assert.deepEqual(woodParts(plain), plain.children)
  assert.equal(plain.maps.cut, undefined)
  assert.equal(plain.children[0].geometry.userData.cutFocus, undefined)
  for (const recipe of [stump, stubs, { ...stump, regrowthYears: 3, deadStubs: { amount: 0.6 } }]) {
    const tree = createTree(recipe)
    assert.deepEqual(names(tree.children), ['bark', 'leaf'])
    const levels = [tree, ...[0.5, 0.2, 0.05].map((factor) => createMeshLOD(tree, factor))]
    let last = Infinity
    for (const model of levels) {
      const [bark, cut, leaf] = woodParts(model)
      assert.deepEqual([bark.name, cut.name, leaf.name], ['bark', 'cut', 'leaf'])
      assert.equal(triangles(bark) + triangles(cut), triangles(model.children[0]))
      assert.equal(leaf, model.children[1])
      for (const [mesh, end] of [[bark, false], [cut, true]])
        for (const i of mesh.geometry.index.array) assert.equal(isEndGrain(mesh.geometry, i), end)
      assert.ok(triangles(cut) > 2 && triangles(cut) <= last)
      last = triangles(cut)
      assert.equal(cut.material.map, tree.maps.cut.albedo)
      if (recipe.cutHeight) {
        const { position } = cut.geometry.attributes
        const heights = Array.from(cut.geometry.index.array, (i) => position.getY(i))
        assert.ok(heights.some((y) => Math.abs(y - 2) < 0.02), 'the trunk is still closed')
      }
    }
    for (const model of levels) model.dispose()
  }
  plain.dispose()
})

test('engine, Roblox, skeleton and forest files carry cut wood as a part of its own', () => {
  const tree = createTree(stump)
  const plain = createTree(oak)
  const header = (bytes) => {
    const buffer = Buffer.from(bytes)
    return JSON.parse(buffer.subarray(8, buffer.readUInt32LE(4) + 8))
  }
  const options = { profile: 'mobile', count: 3, system: 'none' }
  // Engine files leave out parts with nothing in them, as the leaves here.
  assert.deepEqual(names(header(enginePack(plain, options)).materials), ['bark', 'leaf'])
  const pack = header(enginePack(tree, options))
  assert.deepEqual(names(pack.materials), ['bark', 'cut'])
  for (const level of pack.levels) {
    assert.deepEqual(names(level.parts), ['bark', 'cut'])
    assert.ok(level.parts.every((part) => part.i > 0))
  }
  // The older format has no such part and keeps the sawn ends with the bark.
  const old = ptt(tree)
  const { parts } = header(old)
  assert.deepEqual(names(parts), ['bark'])
  assert.equal(parts[0].i, tree.children[0].geometry.index.count)
  assert.ok(inflateSync(Buffer.from(old).subarray(Buffer.from(old).readUInt32LE(4) + 8)).length > 0)

  const model = robloxMesh(tree)
  assert.deepEqual([...new Set(names(model.children).map((name) => name.replace(/\W.*/, '')))], ['Wood', 'CutWood'])
  // Blocks are all wood, and take their colour from the side they show most of.
  const blocks = robloxBlocks(createTree({ ...stump, cutAngle: 0 }), 24)
  const top = Math.max(...blocks.map((b) => b.center.y + b.size.y / 2))
  const light = (list) => {
    const area = list.reduce((sum, b) => sum + b.size.x * b.size.z, 0)
    return list.reduce((sum, b) => sum + (b.size.x * b.size.z * ((b.color >> 16) + ((b.color >> 8) & 255))) / area, 0)
  }
  const up = blocks.filter((b) => b.center.y + b.size.y / 2 > top - 0.01)
  assert.ok(light(up) > 1.3 * light(blocks.filter((b) => b.center.y < top / 2)), 'the stump has a pale top')

  const rig = createTreeRig(tree)
  const skinned = rig.children.filter((mesh) => mesh.isSkinnedMesh)
  assert.deepEqual(names(skinned).slice(0, 2), ['bark', 'cut'])
  assert.equal(skinned[0].skeleton, skinned[1].skeleton)

  const grove = { models: [createForestModel(stump, { resolution: 128 })], batches: [], plan: { instances: [] } }
  const [bark] = getForestBuffers(grove).models[0].meshes
  assert.ok(bark.cut.albedo.width >= 128)
  for (const item of [tree, plain, model, rig]) item.dispose?.()
})

test('cut trees get a bark shader of their own, and Inspect cut finds the widest end', () => {
  const tree = createTree(stump)
  const plain = createTree(oak)
  const key = (model) => model.children[0].material.customProgramCacheKey()
  assert.notEqual(key(tree), key(plain))
  assert.equal(key(plain), key(createTree({ ...oak, seed: 4 })))
  const focus = tree.children[0].geometry.userData.cutFocus
  const [trunk] = ends(tree.children[0].geometry)
  assert.ok(focus.every(Number.isFinite) && focus.length === 7)
  assert.ok(trunk.centre.distanceTo(new Vector3(...focus)) < 1e-4)
  assert.ok(focus[3] > 0.2 && focus[3] < 0.6, 'a third of a metre of oak')
  assert.ok(trunk.facing.distanceTo(new Vector3(...focus.slice(4))) < 1e-5)
  tree.dispose()
  plain.dispose()
})

// Mean colour of a tile, away from its edge.
function tone({ image }, { x, y, size }) {
  const n = image.width
  const sum = [0, 0, 0]
  let count = 0
  for (let v = Math.floor(n * (y + 0.3 * size)); v < n * (y + 0.7 * size); v++)
    for (let u = Math.floor(n * (x + 0.3 * size)); u < n * (x + 0.7 * size); u++, count++)
      for (let c = 0; c < 3; c++) sum[c] += image.data[4 * (v * n + u) + c]
  return sum.map((x) => x / count)
}

test('wood colour, weathering and snow show on the cuts', () => {
  const [trunk, ...limbs] = cutTiles(true)
  const look = (change) => tone(generateMaps({ ...stump, ...change }, 'cut').albedo, trunk)
  const fresh = look({})
  assert.ok(fresh[0] > fresh[1] && fresh[1] > fresh[2], 'oak heartwood is a warm brown')
  const blue = look({ cutColour: '#3355cc' })
  assert.ok(blue[2] > blue[0])
  const old = look({ cutWeathering: 1 })
  const chroma = ([r, , b]) => (r - b) / (r + b)
  assert.ok(chroma(old) < 0.6 * chroma(fresh), 'old wood turns grey')
  assert.notDeepEqual(look({ species: 'Black Walnut' }), fresh)
  // None of this touches the bark, and a whole tree has no use for it.
  const spec = rules(stump)
  assert.deepEqual(
    ['geometry', 'bark', 'leaf', 'cut'].map((part) => partKey(part, spec) === partKey(part, rules({ ...stump, cutWeathering: 1 }))),
    [true, true, true, false],
  )
  assert.equal(partKey('cut', rules(oak)), '')

  const winter = generateMaps({ ...stump, habit: 'snow' }, 'cut').albedo
  assert.ok(Math.min(...tone(winter, trunk)) > 200, 'snow lies on the stump')
  for (const tile of limbs) assert.equal(Math.min(...tone(winter, tile)) > 200, tile.level)
  // Ends that face sideways or down stay bare.
  const { wood } = grow({ ...stump, habit: 'snow', deadStubs: { amount: 0.8 } })
  let bare = 0
  for (const { box: [x, y], facing } of ends(wood)) {
    const tile = [trunk, ...limbs].find((t) => x > t.x && y > t.y && x < t.x + t.size / 2 && y < t.y + t.size / 2)
    assert.equal(tile.level, facing.y > 0.35)
    bare += !tile.level
  }
  assert.ok(bare > 0)
})
