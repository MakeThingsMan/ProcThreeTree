import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { install, rockPlacements } from '../editor/scene-rocks.js'
import { terrainSample } from '../editor/scene-terrain.js'

const size = new T.Vector3(2, 1, 3)
const settings = {
  species: 'Granite Boulder',
  seed: 42,
  scale: 1,
  yaw: 90,
  scatter: true,
  count: 24,
  radius: 7,
  spacing: 1.25,
  variation: 35,
}
function scene(height = () => 0) {
  const heights = []
  for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) heights.push(height(x, z))
  return { terrain: { size: 16, resolution: 17, heights }, entities: [] }
}

test('single rock uses the clicked XZ, scaled base and a slope spanning its footprint', () => {
  const data = scene((x) => Math.max(0, x - 1))
  const options = { ...settings, scatter: false, scale: 2 }
  const [rock] = rockPlacements(data, new T.Vector3(0, 100, 0), size, options)
  assert.deepEqual(rock.position, [0, -0.24, 0])
  assert.equal(rock.scale, 2)
  const rotation = new T.Euler(...rock.rotation)
  const up = new T.Vector3(0, 1, 0).applyEuler(rotation)
  // Yaw swaps the width and depth. At ±3 metres the height difference is 2.
  assert.ok(up.distanceTo(new T.Vector3(-2, 6, 0).normalize()) < 1e-6)
  assert.ok(new T.Vector3(1, 0, 0).applyEuler(rotation).z < -0.99999)
  assert.deepEqual(rockPlacements(data, new T.Vector3(9, 0, 0), size, options), [])
})

test('seeded scatter varies yaw and scale, fits terrain per rock and respects existing spacing', () => {
  const data = scene((x, z) => x * 0.25 + z * 0.5)
  const center = new T.Vector3(2, 0, -3)
  data.entities.push({ position: center.toArray() })
  const batch = rockPlacements(data, center, size, settings)
  assert.equal(batch.length, settings.count)
  assert.deepEqual(batch, rockPlacements(data, center, size, settings))
  assert.notDeepEqual(batch, rockPlacements(data, center, size, { ...settings, seed: 5 }))
  assert.ok(new Set(batch.map((item) => item.scale)).size > 1)
  assert.ok(new Set(batch.map((item) => item.rotation[1])).size > 1)
  const occupied = [center.toArray()]
  for (const { position, scale, rotation } of batch) {
    const [x, y, z] = position
    assert.ok(scale >= 0.65 && scale <= 1.35)
    assert.ok(Math.hypot(x - center.x, z - center.z) <= settings.radius)
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) <= 8)
    assert.ok(occupied.every(([u, , v]) => Math.hypot(x - u, z - v) >= settings.spacing))
    occupied.push(position)
    assert.equal(y, terrainSample(data.terrain, x, z) - scale * 0.12)
    const up = new T.Vector3(0, 1, 0).applyEuler(new T.Euler(...rotation))
    assert.ok(up.distanceTo(new T.Vector3(-0.25, 1, -0.5).normalize()) < 1e-6)
  }
})

test('tight spacing and the scene budget return a partial batch', () => {
  const data = scene()
  const point = new T.Vector3()
  assert.equal(rockPlacements(data, point, size, { ...settings, radius: 0.25 }).length, 1)
  data.entities = Array(19998).fill({ position: [8, 0, 8] })
  assert.equal(rockPlacements(data, point, size, settings).length, 2)
})

// Exercise the real exporter in Node. Stand in for browser PNG encoding with a 1px image.
class Canvas {
  getContext() {
    return this
  }
  createImageData(width, height) {
    return { data: new Uint8ClampedArray(width * height * 4) }
  }
  putImageData(image) {
    this.pixels = image
  }
  drawImage(source) {
    this.pixels = source.pixels
  }
  getImageData() {
    return this.pixels
  }
  toBlob(done) {
    assert.equal(this.pixels.data.length, 256 * 256 * 4)
    const png =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    done(new Blob([Buffer.from(png, 'base64')], { type: 'image/png' }))
  }
}

function element(tag) {
  if (tag === 'canvas') return new Canvas()
  return {
    children: [],
    append(...items) {
      for (const item of items) {
        if (typeof item === 'string') continue
        item.parentElement = this
        this.children.push(item)
      }
    },
    add(option) {
      this.value ??= option.value
    },
    get valueAsNumber() {
      return +this.value
    },
    checkValidity() {
      return true
    },
    closest: () => ({ classList: { remove() {} } }),
    scrollIntoView() {},
  }
}

test('menu preview matches the shared embedded GLB batch and is discarded on exit', async (t) => {
  globalThis.document = { createElement: element }
  globalThis.HTMLCanvasElement = Canvas
  globalThis.Option = class {
    constructor(value) {
      this.value = value
    }
  }
  globalThis.FileReader = class {
    async readAsArrayBuffer(blob) {
      this.result = await blob.arrayBuffer()
      this.onloadend()
    }
  }
  t.after(() => {
    for (const name of ['document', 'HTMLCanvasElement', 'Option', 'FileReader']) delete globalThis[name]
  })
  const world = new T.Scene()
  const data = scene()
  const menu = new Map()
  const inspector = element()
  const calls = []
  const api = install({
    world,
    inspector,
    menu: (name, action) => menu.set(name, action),
    current: () => data,
    editable: () => true,
    invalidate() {},
    notify: assert.fail,
    async placeRocks(batch) {
      calls.push(batch)
    },
  })
  const [panel] = inspector.children
  const [place] = panel.children.at(-1).children
  menu.get('Rock…')(new T.Vector3())
  assert.equal(world.children[0].count, 1)
  menu.get('Scatter rocks…')(new T.Vector3())
  const count = panel.children.find((row) => row.children[0].name === 'count').children[0]
  count.value = 6
  panel.oninput()
  const [preview] = world.children
  assert.equal(preview.count, 6)
  const pending = place.onclick()
  await place.onclick()
  await pending
  assert.equal(calls.length, 1)
  const [{ name, bytes, placements }] = calls
  assert.equal(name, 'Granite Boulder')
  assert.equal(placements.length, 6)
  placements.forEach(({ position, rotation, scale }, index) => {
    const expected = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(...rotation))
      .scale(new T.Vector3().setScalar(scale))
      .setPosition(...position)
    const actual = new T.Matrix4()
    preview.getMatrixAt(index, actual)
    assert.deepEqual(actual.elements, expected.elements.map(Math.fround))
  })
  assert.ok(bytes instanceof Uint8Array)
  const header = new DataView(bytes.buffer)
  assert.equal(header.getUint32(0, true), 0x46546c67)
  assert.equal(header.getUint32(8, true), bytes.length)
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + header.getUint32(12, true))))
  assert.equal(json.meshes.length, 1)
  assert.equal(json.images.length, 3)
  assert.ok([...json.images, ...json.buffers].every((item) => item.uri === undefined))
  assert.ok(json.images.every((image) => json.bufferViews[image.bufferView]))
  const bounds = json.accessors[json.meshes[0].primitives[0].attributes.POSITION]
  assert.equal(bounds.min[1], 0)
  for (const i of [0, 2]) assert.ok(Math.abs(bounds.max[i] + bounds.min[i]) < 1e-6)
  assert.equal(world.children.length, 0)
  menu.get('Rock…')(new T.Vector3())
  const cancelled = place.onclick()
  api.exit()
  await cancelled
  assert.equal(calls.length, 1)
  assert.equal(world.children.length, 0)
})

test('cancelling while a generated model loads discards it before committing', async () => {
  const { placeGenerated } = await import('../editor/scene-props.js')
  const data = { ...scene(), models: [], prefabs: [] }
  let cancelled = false,
    released = false
  const ctx = {
    current: () => data,
    id: () => 'new',
    run: assert.fail,
    models: {
      async load() {
        cancelled = true
      },
      retain() {
        released = true
      },
    },
  }
  await placeGenerated(ctx, {
    name: 'Rock',
    bytes: new Uint8Array(1),
    placements: [{}],
    cancelled: () => cancelled,
  })
  assert.ok(released)
})
