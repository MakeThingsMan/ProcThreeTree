import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createHangingPlants, createSurface, hangingPlants } from '../src/index.js'
import { growHanging, hangingSites } from '../src/hanging/grow.js'
import { hangingMaps } from '../src/hanging/texture.js'
import { hangingSettings, readHanging } from '../src/hanging/plants.js'
import { random } from '../src/random.js'
import { newScene, packScene, readScene } from '../editor/scene-document.js'
import { encodeModel } from '../editor/scene-models.js'
import { packGLB, unpackGLB } from '../editor/scene-pack.js'

function boxes(...list) {
  const out = []
  for (const [w, h, d, x, y, z] of list) {
    const g = new T.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z)
    out.push(...g.attributes.position.array)
  }
  return new Float32Array(out)
}
// A wall with a ledge that sticks out 0.6 m at a height of 3 m.
const stand = createSurface(boxes([6, 6, 0.2, 0, 3, -0.1], [3, 0.2, 0.6, 0, 2.9, 0.3]))
const ledge = Array.from({ length: 9 }, (_, i) => [i * 0.2 - 0.8, 3, 0.45, 0, 1, 0, 0.15])
const wall = [[0, 4.5, 0, 0, 0, 1, 0.6]]
const box = (data) => new T.Box3().setFromBufferAttribute(new T.BufferAttribute(data.position, 3))

test('surface queries match brute force for rays and closest points', () => {
  const rng = random(4),
    list = []
  for (let i = 0; i < 300; i++) {
    const c = [rng() * 4, rng() * 4, rng() * 4]
    for (let k = 0; k < 9; k++) list.push(c[k % 3] + rng() * 0.6)
  }
  const surface = createSurface(new Float32Array(list)),
    ray = new T.Ray(),
    triangle = new T.Triangle(),
    p = new T.Vector3()
  let hits = 0
  for (let n = 0; n < 200; n++) {
    ray.origin.set(rng() * 6 - 1, rng() * 6 - 1, rng() * 6 - 1)
    ray.direction.set(rng() * 4, rng() * 4, rng() * 4).sub(ray.origin).normalize()
    let far = Infinity,
      near = Infinity
    for (let i = 0; i < list.length; i += 9) {
      triangle.a.fromArray(list, i)
      triangle.b.fromArray(list, i + 3)
      triangle.c.fromArray(list, i + 6)
      if (ray.intersectTriangle(triangle.a, triangle.b, triangle.c, false, p)) far = Math.min(far, p.distanceTo(ray.origin))
      near = Math.min(near, triangle.closestPointToPoint(ray.origin, p).distanceTo(ray.origin))
    }
    const hit = surface.raycast(...ray.origin, ...ray.direction)
    assert.equal(hit?.distance === undefined, far === Infinity)
    if (hit) {
      hits++
      assert.ok(Math.abs(hit.distance - far) < 1e-4)
      assert.ok(hit.nx * ray.direction.x + hit.ny * ray.direction.y + hit.nz * ray.direction.z <= 0)
    }
    assert.ok(Math.abs(surface.nearest(...ray.origin, 20).distance - near) < 1e-4)
  }
  assert.ok(hits > 20)
  assert.equal(createSurface(new Float32Array()).nearest(0, 0, 0, 1), null)
})

test('an axis-aligned ray in the plane of a box face still finds what lies behind it', () => {
  const surface = createSurface(boxes([1, 1, 1, 0, 0, 0]))
  assert.ok(Math.abs(surface.raycast(0.2, 0.5 - 1e-4, 3, 0, 0, -1).distance - 2.5) < 1e-5)
  assert.ok(surface.raycast(0, 3, 0, 0, -1, 0))
  assert.equal(surface.raycast(2, 3, 0, 0, -1, 0), null)
})

test('roots cover the painted discs evenly and stay inside them', () => {
  const sites = hangingSites(stand, wall, 0.08, random(3))
  assert.ok(sites.length > 80)
  for (const [i, { p, n }] of sites.entries()) {
    assert.ok(Math.hypot(p[0], p[1] - 4.5) <= 0.64 && Math.abs(p[2]) < 1e-5 && n[2] > 0.99)
    for (const other of sites.slice(i + 1))
      assert.ok(Math.hypot(p[0] - other.p[0], p[1] - other.p[1], p[2] - other.p[2]) >= 0.08)
  }
})

test('every plant grows repeatably with valid geometry', () => {
  for (const { name, flower } of hangingPlants) {
    const options = { plants: [{ name }], area: name === 'Boston Ivy' ? wall : ledge, length: 0.8 }
    const data = growHanging(options, stand)
    const vertices = data.position.length / 3
    assert.ok(data.leaves > 100, name)
    assert.equal(data.flowers > 0, !!flower, name)
    assert.ok(data.index.every((i) => i < vertices), name)
    for (const list of [data.position, data.normal]) assert.ok(list.every(Number.isFinite), name)
    for (let i = 0; i < data.normal.length; i += 3)
      assert.ok(Math.abs(Math.hypot(data.normal[i], data.normal[i + 1], data.normal[i + 2]) - 1) < 0.03, name)
    assert.deepEqual(growHanging(options, stand).position, data.position, name)
    assert.notDeepEqual(growHanging({ ...options, seed: 2 }, stand).position, data.position, name)
  }
})

test('strands fall over the ledge, follow the length and stop above the ground', () => {
  const options = { plants: [{ name: 'English Ivy' }], area: ledge, uneven: 0 }
  const short = box(growHanging({ ...options, length: 0.5 }, stand)),
    long = box(growHanging({ ...options, length: 2 }, stand))
  assert.ok(short.min.y < 2.75 && short.min.y > 2.2, short.min.y)
  assert.ok(long.min.y < 1.6 && long.min.y > 0.8, long.min.y)
  const floor = box(growHanging({ ...options, length: 2 }, stand, () => 2))
  assert.ok(floor.min.y > 1.9, floor.min.y)
  // Leaves in front of the wall and beyond the ledge, none far behind the wall.
  assert.ok(long.max.z > 0.6 && long.min.z > -0.08, long.min.z)
})

test('climbers stay on the wall and hold still in the wind, while free strands swing', () => {
  const climb = growHanging({ plants: [{ name: 'Boston Ivy' }], area: wall }, stand)
  const { min, max } = box(climb)
  assert.ok(min.x > -1 && max.x < 1 && min.y > 3.6 && max.y < 5.4 && max.z < 0.3)
  const swing = (data) => data.hang.filter((_, i) => i % 4 === 0)
  assert.ok(swing(climb).every((v) => v === 0))
  const hang = growHanging({ plants: [{ name: 'English Ivy' }], area: ledge, length: 1.5 }, stand)
  let top = 0,
    low = 0
  swing(hang).forEach((v, i) => {
    const y = hang.position[3 * i + 1]
    if (y > 3) top = Math.max(top, v)
    if (y < 2.2) low = Math.max(low, v)
  })
  assert.ok(low > 40 && top < 12, `${low} ${top}`)
})

test('a large area keeps its extent within the vertex budget and leaves no bare stems', () => {
  const area = Array.from({ length: 40 }, (_, i) => [(i % 10) * 0.5 - 2.3, 1 + Math.floor(i / 10), 0, 0, 0, 1, 0.4])
  const data = growHanging({ plants: [{ name: 'Creeping Jenny' }], area, maxVertices: 30000 }, stand)
  assert.ok(data.thinned && data.position.length / 3 < 33000)
  const size = box(data).getSize(new T.Vector3())
  assert.ok(size.x > 4.5 && size.y > 3, `${size.x} ${size.y}`)
})

test('distant leaves keep enough coverage in every tile of the atlas', () => {
  const plants = hangingPlants.map(({ name }) => ({ name }))
  const { width, height, albedo } = hangingMaps(plants)
  assert.equal(height, plants.length * 256)
  for (const [row, { name, flower }] of hangingPlants.entries())
    for (const tile of flower ? [0, 1, 2] : [0, 1]) {
      let sum = 0
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) sum += albedo[4 * ((row * 256 + y) * width + tile * 256 + x) + 3]
      assert.ok(sum / 65536 / 255 > 0.43, name + ' ' + tile)
      // The margin around a tile stays clear, so neighbours never bleed in.
      for (let x = 0; x < 256; x++)
        assert.ok(albedo[4 * (row * 256 * width + tile * 256 + x) + 3] < 110, name + ' ' + tile)
    }
})

test('settings reject unknown plants, bad colours and values out of range', () => {
  const area = ledge
  assert.deepEqual(hangingSettings().plants, [{ name: 'English Ivy', amount: 1 }])
  for (const bad of [
    { plants: [] },
    { plants: [{ name: 'Oak' }] },
    { plants: [{ name: 'English Ivy' }, { name: 'English Ivy' }] },
    { plants: [{ name: 'Trailing Petunia', colour: 'red' }] },
    { plants: [{ name: 'English Ivy', colour: '#ff0000' }] },
    { length: 90 },
    { style: 'Fly' },
    { seed: 1.5 },
  ])
    assert.throws(() => readHanging({ ...bad, area }), /Invalid hanging plants/)
  for (const bad of [undefined, [], [[0, 0, 0]], [[0, 0, 0, 0, 0, 0, 1]], [[0, NaN, 0, 0, 1, 0, 1]], [[0, 0, 0, 0, 1, 0, 50]]])
    assert.throws(() => readHanging({ area: bad }), /Invalid hanging plants/)
})

// A minimal GLB with float, byte and index data.
function tinyGLB() {
  const count = 900,
    position = Float32Array.from({ length: count * 3 }, (_, i) => Math.round(Math.sin(i / 50) * 8192) / 8192 + 0),
    odd = Float32Array.from({ length: count * 3 }, (_, i) => Math.cos(i) / 3),
    wind = Uint8Array.from({ length: count * 4 }, (_, i) => (i * 7) % 256),
    index = Uint32Array.from({ length: count }, (_, i) => (i * 5) % count)
  const parts = [position, odd, wind, index].map((a) => new Uint8Array(a.buffer))
  let offset = 0
  const bufferViews = parts.map((p) => ({ buffer: 0, byteOffset: (offset += p.length) - p.length, byteLength: p.length }))
  const json = {
    asset: { version: '2.0' },
    buffers: [{ byteLength: offset }],
    bufferViews,
    accessors: [[5126, 'VEC3'], [5126, 'VEC3'], [5121, 'VEC4'], [5125, 'SCALAR']].map(([componentType, type], bufferView) => ({ bufferView, componentType, type, count })),
  }
  let text = JSON.stringify(json)
  text = text.padEnd(Math.ceil(text.length / 4) * 4)
  const out = Buffer.alloc(28 + text.length + offset)
  ;[0x46546c67, 2, out.length, text.length, 0x4e4f534a].forEach((v, i) => out.writeUInt32LE(v, 4 * i))
  out.write(text, 20)
  out.writeUInt32LE(offset, 20 + text.length)
  out.writeUInt32LE(0x004e4942, 24 + text.length)
  Buffer.concat(parts).copy(out, 28 + text.length)
  return new Uint8Array(out)
}

test('packed models restore every byte, reject damage and leave other models alone', async () => {
  const plain = tinyGLB(),
    packed = await packGLB(plain)
  assert.ok(packed.length < plain.length * 0.7)
  assert.deepEqual(await unpackGLB(packed), plain)
  assert.equal(await unpackGLB(plain), plain)
  const text = Buffer.from(packed)
  const at = text.indexOf('"byteLength":', text.indexOf('TREEGEN_packed":{'))
  assert.ok(at > 0)
  text[at + 13] = 0x31
  await assert.rejects(unpackGLB(new Uint8Array(text)))
  await assert.rejects(unpackGLB(packed.slice(0, packed.length - 600)))
})

test('a scene keeps the plants and their area, and rejects them on trees or imports', () => {
  const data = encodeModel(tinyGLB())
  const hanging = readHanging({ plants: [{ name: 'Bougainvillea', amount: 0.5, colour: '#ffffff' }], area: ledge })
  const scene = {
    ...newScene(),
    models: [{ id: 'm', data }],
    prefabs: [{ id: 'p', name: 'Bougainvillea', model: 'm', hanging }],
    entities: [{ id: 'e', prefab: 'p', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }],
  }
  const again = readScene(JSON.parse(JSON.stringify(packScene(scene))))
  assert.deepEqual(again.prefabs[0].hanging, hanging)
  for (const change of [{ imported: true }, { hanging: { ...hanging, area: [] } }, { model: undefined, recipe: { species: 'English Oak' } }])
    assert.throws(() => readScene({ ...scene, prefabs: [{ ...scene.prefabs[0], ...change }] }))
})

test('the library returns one mesh with wind data and releases its textures', () => {
  const mesh = createHangingPlants({ area: ledge, length: 0.5 }, stand)
  assert.equal(mesh.material.name, 'leaf')
  for (const name of ['_wind', '_hang', 'color', 'uv']) assert.ok(mesh.geometry.attributes[name], name)
  assert.ok(mesh.stats.leaves > 100)
  const released = new Set()
  for (const map of [mesh.material.map, mesh.material.normalMap, mesh.material.aoMap])
    map.addEventListener('dispose', () => released.add(map))
  mesh.dispose()
  assert.equal(released.size, 3)
  assert.equal(createHangingPlants({ area: [[50, 50, 50, 0, 1, 0, 0.2]] }, stand), null)
})
