import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { sceneHistory } from '../editor/scene-document.js'
import { bakeRootNetwork, inspectRootNetwork } from '../editor/scene-root-network-bake.js'
import { install, readRootNetwork, rootTileGeometry } from '../editor/scene-root-network.js'
import { terrainSample } from '../editor/scene-terrain.js'

const recipe = { species: 'oak', radius: 0.32, seed: 123 }
function tree(id, x, z = 2) {
  return { id, prefab: 'a', position: [x, 0, z], rotation: [0, 0, 0], scale: [1, 1, 1] }
}
function fixture() {
  return {
    prefabs: [
      { id: 'a', recipe },
      { id: 'b', recipe: { ...recipe, seed: 2 } },
      { id: 'prop', model: 'rock' },
    ],
    entities: [
      tree('a', 15),
      { ...tree('b', 17), prefab: 'b' },
      { ...tree('c', 18), override: { ...recipe, species: 'pine' } },
      tree('d', -42),
    ],
    terrain: { size: 128, resolution: 129, heights: Array(129 ** 2).fill(0) },
    rootNetwork: readRootNetwork({}),
  }
}
const bake = (scene) => bakeRootNetwork(inspectRootNetwork(scene))

test('optional reader validates bounded settings, compact rows, signatures and references', () => {
  assert.equal(readRootNetwork(), null)
  assert.equal(readRootNetwork(null), null)
  assert.equal(readRootNetwork({ extra: 42 }).extra, undefined)
  const { network } = bake(fixture())
  const copy = readRootNetwork(JSON.parse(JSON.stringify(network)))
  assert.deepEqual(copy, network)
  assert.notEqual(copy.bake.tiles[0].rows[0], network.bake.tiles[0].rows[0])
  const tile = copy.bake.tiles[0]
  const badTile = (fields) => ({ bake: { version: 1, tiles: [{ ...tile, ...fields }] } })
  for (const bad of [
    [],
    false,
    { reach: 4.1 },
    { depth: NaN },
    { depth: 0 },
    { xray: 1 },
    { grafts: 'false' },
    { mycorrhiza: null },
    { bake: {} },
    { bake: { version: 2, tiles: [] } },
    { bake: { version: 1, tiles: [tile, tile] } },
    badTile({ x: -1025 }),
    badTile({ signature: 'xyz' }),
    badTile({ rows: Array(20001) }),
    badTile({ rows: [['a', 0, 'b', null]] }),
    badTile({ rows: [['a', 0, 'a', null]] }),
    badTile({ rows: [['a', -1, null, null]] }),
    badTile({ rows: [['a', 2 ** 32, null, null]] }),
    badTile({ rows: [tile.rows[0], tile.rows[0]] }),
    badTile({ rows: [['<id>', 0, null, null]] }),
  ])
    assert.throws(() => readRootNetwork(bad), /Invalid scene root network/)
})

test('close same-species grafts cross prefab and tile boundaries, with separate fungal links', () => {
  const scene = fixture()
  scene.entities.push(
    { ...tree('hidden', 15.1), hidden: true },
    { ...tree('rock', 15.2), prefab: 'prop' },
  )
  scene.rootNetwork = bake(scene).network
  const { tiles, bakedTrees, graftCount, fungusCount } = inspectRootNetwork(scene)
  assert.equal(bakedTrees, 4)
  assert.equal(graftCount, 1)
  assert.equal(fungusCount, 2)
  assert.deepEqual(tiles.get('0:0').cached.rows[0].slice(2), ['b', 'c'])
  assert.deepEqual(tiles.get('1:0').cached.rows[0].slice(2), [null, 'c'])
  scene.entities.reverse()
  scene.rootNetwork.xray = false
  const clean = bake(scene)
  assert.equal(clean.network, scene.rootNetwork)
  assert.equal(clean.stats.checks, 0)
  scene.rootNetwork.mycorrhiza = false
  scene.rootNetwork = bake(scene).network
  assert.equal(inspectRootNetwork(scene).fungusCount, 0)
  scene.rootNetwork.grafts = false
  const off = bake(scene)
  assert.equal(off.stats.checks, 0)
  assert.equal(inspectRootNetwork({ ...scene, rootNetwork: off.network }).graftCount, 0)
})

test('sculpted samples between trees invalidate both sides of a seam and preserve distant tiles', () => {
  const scene = fixture()
  const index = (64 + 2) * 129 + 64 + 16
  scene.terrain.heights[index] = scene.terrain.heights[index + 129] = 1
  scene.rootNetwork = bake(scene).network
  const distant = scene.rootNetwork.bake.tiles[0]
  scene.terrain.heights[index] = scene.terrain.heights[index + 129] = -1
  const state = inspectRootNetwork(scene)
  assert.equal(state.dirty, 2)
  assert.equal(state.bakedTrees, 1)
  assert.equal(state.graftCount, 0)
  const update = bakeRootNetwork(state)
  assert.equal(update.stats.reused, 1)
  assert.equal(update.network.bake.tiles[0], distant)
  assert.deepEqual(update.network, bake({ ...scene, rootNetwork: readRootNetwork({}) }).network)
  scene.rootNetwork = update.network
  scene.terrain.heights[index + 1] = 8
  scene.rootNetwork = bake(scene).network
  assert.equal(inspectRootNetwork(scene).graftCount, 0)
  scene.terrain.heights[0] = 10
  assert.equal(inspectRootNetwork(scene).dirty, 0)
})

test('moving, changing species, hiding and removing trees yields the same bake as starting fresh', () => {
  const scene = fixture()
  scene.rootNetwork = bake(scene).network
  for (const edit of [
    () => {
      scene.entities[1].position[0] = -43
    },
    () => {
      scene.prefabs[1].recipe.species = 'pine'
    },
    () => {
      scene.entities[1].hidden = true
    },
    () => {
      scene.entities[0].treeSeed = 42
    },
    () => {
      scene.entities.pop()
    },
    () => {
      scene.entities.length = 0
    },
  ]) {
    edit()
    const { network, stats } = bake(scene)
    assert.ok(stats.updated + stats.removed)
    assert.deepEqual(network, bake({ ...scene, rootNetwork: readRootNetwork({}) }).network)
    scene.rootNetwork = readRootNetwork(network)
  }
  assert.deepEqual(scene.rootNetwork.bake.tiles, [])
})

test('all X-ray vertices follow the terrain and the first woody root tapers toward its tip', () => {
  const scene = fixture()
  scene.terrain.heights = scene.terrain.heights.map((_, i) => Math.fround(Math.sin(i * 0.1)))
  scene.rootNetwork = bake(scene).network
  const state = inspectRootNetwork(scene)
  const geometry = rootTileGeometry(state, state.tiles.get('0:0').cached)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++)
    assert.ok(p.getY(i) < terrainSample(scene.terrain, p.getX(i), p.getZ(i)))
  for (const index of geometry.index.array) assert.ok(index < p.count)
  const width = (i) => Math.hypot(p.getX(i + 1) - p.getX(i + 2), p.getZ(i + 1) - p.getZ(i + 2))
  assert.ok(width(0) > 8 * width(6 * 3))
  geometry.dispose()
})

test('mount, explicit history commands, stale overlay disposal, undo, Play and exit', (t) => {
  const nodes = {},
    xray = { type: 'checkbox', name: 'xray', value: 'on', checkValidity: () => true }
  globalThis.document = {
    createElement: () => ({
      querySelector: (selector) => (nodes[selector] = { parentElement: {} }),
      querySelectorAll: () => [xray],
    }),
  }
  t.after(() => {
    delete globalThis.document
  })
  let scene = { ...fixture(), rootNetwork: null },
    playing = false
  const world = new Scene()
  const history = sceneHistory((update) => {
    scene = update(scene)
    api.refresh()
  })
  const api = install({
    current: () => scene,
    run: history.run,
    playing: () => playing,
    inspector: { append() {} },
    world,
    notify() {},
  })
  api.refresh()
  assert.equal(api.tick, undefined)
  nodes['[data-add]'].onclick()
  assert.equal(scene.rootNetwork.bake, null)
  nodes['[data-bake]'].onclick()
  assert.equal(world.children.length, 3)
  assert.equal(world.children[0].material.depthTest, false)
  const distant = world.children.find((mesh) => mesh.geometry.attributes.position.getX(0) < 0)
  const original = scene.rootNetwork
  const first = scene.entities[0]
  history.run({ entities: [[first, tree(first.id, 12)]] })
  assert.equal(scene.rootNetwork, original)
  assert.equal(world.children.length, 1)
  assert.equal(world.children[0], distant)
  assert.match(nodes['[role=status]'].textContent, /2 stale tiles/)
  nodes['[data-bake]'].onclick()
  assert.equal(world.children.length, 3)
  assert.equal(world.children[0], distant)
  let disposed = false
  distant.geometry.addEventListener('dispose', () => {
    disposed = true
  })
  xray.checked = false
  xray.onchange()
  assert.ok(disposed)
  assert.equal(world.children.length, 0)
  history.undo()
  assert.equal(world.children.length, 3)
  nodes['[data-remove]'].onclick()
  assert.equal(scene.rootNetwork, null)
  assert.equal(world.children.length, 0)
  history.undo()
  playing = true
  api.refresh()
  assert.equal(world.children.length, 0)
  playing = false
  api.refresh()
  assert.equal(world.children.length, 3)
  api.exit()
  assert.equal(world.children.length, 0)
})

test('large forest full bake and one-tree update have bounded candidate counts', (t) => {
  const scene = fixture()
  scene.terrain = { size: 512, resolution: 513, heights: Array(513 ** 2).fill(0) }
  scene.entities = Array.from({ length: 20000 }, (_, i) =>
    tree('tree-' + i, ((i % 160) - 80) * 2.5, (Math.floor(i / 160) - 62) * 2.5),
  )
  const start = performance.now()
  const full = bake(scene)
  const middle = performance.now()
  scene.rootNetwork = full.network
  scene.entities[10000].position[0] += 0.25
  const update = bake(scene)
  const end = performance.now()
  const bytes = Buffer.byteLength(JSON.stringify(full.network))
  assert.ok(bytes < 2 * 1024 * 1024)
  assert.ok(full.stats.checks < scene.entities.length * 100)
  assert.equal(update.stats.updated, 9)
  assert.equal(update.stats.reused, full.stats.updated - 9)
  assert.ok(update.stats.checks < full.stats.checks / 50)
  t.diagnostic(
    JSON.stringify({
      trees: scene.entities.length,
      bytes,
      full: full.stats,
      update: update.stats,
      fullMs: Math.round(middle - start),
      updateMs: Math.round(end - middle),
    }),
  )
  scene.entities = scene.entities.map(({ id }, i) => tree(id, i % 3))
  const dense = bake(scene)
  assert.ok(dense.stats.checks <= 24 * scene.entities.length)
})
