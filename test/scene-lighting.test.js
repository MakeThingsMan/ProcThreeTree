import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { install, readLight, readLighting } from '../editor/scene-lighting.js'
import { bakeTerrain, captureBake, terrainPass } from '../editor/scene-lighting-bake.js'

function fixture() {
  const scene = {
    objects: [],
    entities: [],
    terrain: { size: 8, heights: Array(9).fill(0), resolution: 3 },
    lighting: readLighting(),
  }
  const terrain = new T.Group()
  const material = new T.MeshStandardMaterial({ vertexColors: true })
  for (const x of [-2, 2]) {
    const geometry = new T.PlaneGeometry(4, 8).rotateX(-Math.PI / 2).translate(x, 0, 0)
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(12).fill(0.5), 3))
    terrain.add(new T.Mesh(geometry, material))
  }
  const sun = new T.DirectionalLight(0xffffff, 3)
  sun.castShadow = true
  return {
    current: () => scene,
    terrain: () => terrain,
    sun,
    ambient: new T.HemisphereLight(0xffffff, 0x000000, 2),
    bounds: (e) =>
      new T.Box3().setFromCenterAndSize(new T.Vector3(...e.position), new T.Vector3(1, 1, 1)),
  }
}

function pixel(bake, x, z) {
  const data = Buffer.from(bake.data, 'base64')
  const offset = (z * bake.resolution + x) * 6
  return [0, 2, 4].map((i) => T.DataUtils.fromHalfFloat(data.readUInt16LE(offset + i)))
}

test('lighting readers default old scenes and reject invalid fields and non-finite lightmaps', async () => {
  assert.equal(readLighting().density, 0.003)
  assert.equal(readLight(undefined, 'spot').angle, 60)
  assert.equal(readLight({ color: '#FF0000', unknown: 9 }, 'point').unknown, undefined)
  assert.throws(() => readLight({}, 'constructor'))
  for (const value of [
    null,
    [],
    { angle: 180 },
    { color: 'red' },
    { intensity: NaN },
    { shadows: 1 },
    { penumbra: -0.01 },
    { shadowSize: 9999 },
    { range: Infinity },
    { helper: null },
  ])
    assert.throws(() => readLight(value, 'spot'))
  for (const value of [[], { density: -1 }, { fog: 'false' }, { fogColor: '#ffff' }, { bake: {} }])
    assert.throws(() => readLighting(value))
  const bake = await bakeTerrain(captureBake(fixture(), []))
  const saved = JSON.parse(JSON.stringify({ bake }))
  assert.deepEqual(readLighting(saved).bake, bake)
  for (const invalid of [
    { resolution: 99999 },
    { version: 2 },
    { signature: 'xyz' },
    { data: bake.data.slice(1) },
    { data: '!'.repeat(bake.data.length) },
    { data: '/'.repeat(bake.data.length) },
  ])
    assert.throws(() => readLighting({ bake: { ...bake, ...invalid } }))
})

test('static sun shadows use visible entity bounds and invalidate for elevation or lighting edits', async () => {
  const ctx = fixture()
  const scene = ctx.current()
  scene.entities.push({ position: [0, 2, 0] })
  for (let i = 0; i < 10; i++) scene.entities.push({ position: [10 + i, 2, 0] })
  const baked = await bakeTerrain(captureBake(ctx, []))
  assert.deepEqual(pixel(baked, 4, 4), [2, 2, 2])
  assert.deepEqual(pixel(baked, 3, 4), [5, 5, 5])
  assert.equal(captureBake(ctx, []).signature, baked.signature)
  ctx.sun.intensity = 4
  assert.notEqual(captureBake(ctx, []).signature, baked.signature)
  ctx.sun.intensity = 3
  scene.terrain.heights[0] = 0.25
  assert.notEqual(captureBake(ctx, []).signature, baked.signature)
  scene.terrain.heights[0] = 0
  scene.entities[0].hidden = true
  const hidden = await bakeTerrain(captureBake(ctx, []))
  assert.notEqual(hidden.signature, baked.signature)
  assert.deepEqual(pixel(hidden, 4, 4), [5, 5, 5])
})

test('terrain slopes face the sun according to the row-major +Z height grid', async () => {
  const ctx = fixture()
  ctx.current().terrain.heights = [0, 0, 0, 4, 4, 4, 8, 8, 8]
  ctx.ambient.intensity = 0
  ctx.sun.position.set(0, 1, -1)
  const lit = await bakeTerrain(captureBake(ctx, []))
  assert.ok(pixel(lit, 4, 4)[0] > 2.99)
  ctx.sun.position.z = 1
  const dark = await bakeTerrain(captureBake(ctx, []))
  assert.deepEqual(pixel(dark, 4, 4), [0, 0, 0])
})

test('colored sources respect range, cone, and occluders behind the light', async () => {
  const ctx = fixture()
  ctx.sun.intensity = ctx.ambient.intensity = 0
  const point = new T.PointLight(0xff0000, 40, 4)
  const spot = new T.SpotLight(0x00ff00, 40, 8, Math.PI / 6)
  for (const light of [point, spot]) {
    light.position.set(0, 2, 0)
    light.castShadow = true
  }
  ctx.current().entities.push({ position: [0, 3, 0] })
  const bake = await bakeTerrain(captureBake(ctx, [point, spot]))
  const [red, green] = pixel(bake, 4, 4)
  assert.ok(red > 8 && green > red)
  assert.ok(pixel(bake, 6, 4)[0] > 0)
  assert.equal(pixel(bake, 6, 4)[1], 0)
  assert.deepEqual(pixel(bake, 8, 4), [0, 0, 0])
  ctx.current().entities[0].position[1] = 1
  const shadow = await bakeTerrain(captureBake(ctx, [point, spot]))
  assert.deepEqual(pixel(shadow, 4, 4), [0, 0, 0])
})

test('tile boundaries share texels and the render pass preserves paint and restores the original material', async () => {
  const ctx = fixture()
  const [left, right] = ctx.terrain().children
  const original = left.material
  const bake = await bakeTerrain(captureBake(ctx, []))
  const pass = terrainPass(bake, 8)
  pass.apply(ctx.terrain())
  assert.ok(left.material.isMeshBasicMaterial)
  assert.equal(left.material.lightMap.channel, 3)
  assert.equal(left.material.lightMap, right.material.lightMap)
  const a = left.geometry.attributes.uv3,
    b = right.geometry.attributes.uv3
  assert.equal(a.getX(1), b.getX(0))
  assert.equal(a.getY(1), b.getY(0))
  assert.ok(a.getY(1) < a.getY(3))
  pass.restore()
  assert.equal(left.material, original)
  const paint = left.geometry.attributes.color
  paint.setX(0, 0.125)
  pass.apply(ctx.terrain())
  pass.dispose()
  assert.equal(paint.getX(0), 0.125)
  assert.equal(right.material, original)
})

function element() {
  return {
    children: [],
    append(...items) {
      this.children.push(...items)
    },
    replaceChildren(...items) {
      this.children = items
    },
    setAttribute(key, value) {
      this[key] = value
    },
  }
}

test('menu and inspector commands, bake history, stale fallback, Play changes and exit', async (t) => {
  globalThis.document = { createElement: element }
  globalThis.requestAnimationFrame = setImmediate
  t.after(() => {
    delete globalThis.document
    delete globalThis.requestAnimationFrame
  })
  const ctx = fixture()
  const menu = new Map()
  let selected = [],
    playing = false,
    lastCommand
  const scene = ctx.current()
  const world = new T.Scene()
  const shadowMap = { enabled: false }
  Object.assign(ctx, {
    pack: () => scene,
    sceneByteLimit: Infinity,
    inspector: element(),
    world,
    renderer: { shadowMap },
    menu: (label, add) => menu.set(label, add),
    id: () => String(scene.objects.length),
    selected: () => selected,
    sceneSelected: () => !selected.length,
    playing: () => playing,
    select(ids) {
      selected = scene.objects.filter((item) => ids.includes(item.id))
      api.refresh()
    },
    run(command) {
      lastCommand = command
      for (const [before, after] of command.objects ?? []) {
        if (before) scene.objects[scene.objects.indexOf(before)] = after
        else scene.objects.push(after)
      }
      if (command.settings) scene.lighting = command.settings.lighting[1]
      api.refresh()
    },
    invalidate() {},
    notify() {},
  })
  const api = install(ctx)
  api.refresh()
  assert.equal(world.fog.density, 0.003)
  assert.equal(menu.size, 3)
  assert.equal(ctx.inspector.children[1].hidden, false)
  menu.get('Spot light')(new T.Vector3())
  assert.equal(ctx.inspector.children[1].hidden, true)
  const spot = world.children.find((item) => item.isSpotLight)
  assert.equal(spot.target.position.y, 1)
  const fields = ctx.inspector.children[0].children[1]
  const toggle = fields.children.find((row) => row.textContent === 'Cast shadows').children[0]
  toggle.checked = true
  toggle.onchange()
  assert.equal(lastCommand.objects[0][0].light.shadows, false)
  assert.equal(spot.castShadow, true)
  await api.bake()
  const baked = scene.lighting
  assert.ok(baked.bake.data.length)
  ctx.sceneByteLimit = new Blob([JSON.stringify(scene)]).size - 1
  const command = lastCommand
  await api.bake()
  assert.equal(lastCommand, command)
  assert.equal(scene.lighting, baked)
  ctx.sceneByteLimit++
  await api.bake()
  assert.notEqual(lastCommand, command)
  ctx.sceneByteLimit = Infinity
  function draw(expectBake) {
    api.beforeRender()
    assert.equal(shadowMap.enabled, true)
    assert.equal(!!ctx.terrain().children[0].material.isMeshBasicMaterial, expectBake)
    api.afterRender()
    assert.equal(shadowMap.enabled, false)
  }
  draw(true)
  scene.objects[0].position[0] = 3
  api.refresh()
  draw(false)
  await api.bake()
  assert.notEqual(scene.lighting.bake.signature, baked.bake.signature)
  draw(true)
  api.clear()
  draw(false)
  scene.lighting = lastCommand.settings.lighting[0]
  playing = true
  api.refresh()
  draw(true)
  scene.objects[0].position[0] = 10
  api.tick()
  assert.equal(spot.position.x, 10)
  draw(false)
  scene.objects[0].hidden = true
  api.tick()
  assert.equal(world.children.length, 0)
  playing = false
  menu.get('Point light')(new T.Vector3())
  menu.get('Directional light')(new T.Vector3())
  assert.equal(world.children.find((item) => item.isPointLight).distance, 20)
  assert.equal(world.children.find((item) => item.isDirectionalLight).target.position.y, 1)
  ctx.sun.castShadow = false
  const tree = { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }
  scene.entities.push(tree)
  await api.bake()
  scene.lighting = structuredClone(scene.lighting)
  playing = true
  api.refresh()
  tree.rotation[1]++
  api.tick()
  assert.equal(api.baked(), true)
  scene.objects[1].position[0]++
  api.tick()
  assert.equal(api.baked(), false)
  api.exit()
  assert.equal(world.children.length, 0)
  assert.equal(world.fog, null)
})
