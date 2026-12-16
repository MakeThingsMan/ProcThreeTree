import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { ThreeJSTreeGen, createMeshLOD } from '../src/index.js'
import { endGrain } from '../editor/wood-cut.js'
import { ageWood } from '../editor/wood-age.js'
import {
  advanceDamage,
  applyDamage,
  breakPlane,
  condition,
  readDamage,
  stainWood,
} from '../editor/wood-damage.js'
import { piece, saw, separate, showAge, simulate } from '../editor/wood-pieces.js'
import { readWood, restoreWood, saveWood } from '../editor/wood-session.js'

test('infestation compounds over time, damp accelerates it and impacts can cause immediate failure', () => {
  const infestation = applyDamage(null, 'termites', 0.6)
  const damp = applyDamage(infestation, 'moisture', 0.8)
  const { years } = condition(damp)
  assert.ok(years > 0 && years < condition(infestation).years)
  assert.ok(condition(advanceDamage(damp, years - 0.25)).strength > 0)
  assert.equal(condition(advanceDamage(damp, years)).strength, 0)
  assert.equal(condition(infestation).strength, 1)
  assert.equal(condition(applyDamage(null, 'fire', 1)).strength, 0)
  assert.equal(condition(applyDamage(null, 'lightning', 1)).strength, 0)
  assert.throws(() => readDamage({ ...damp, decay: NaN }))
  assert.throws(() => applyDamage(null, 'unknown', 1))
})

test('bushfire chars the rim but leaves fresh grain in the centre of a new cut', () => {
  const base = new Uint8ClampedArray(64 * 64 * 4).fill(160)
  function surface(pass, seed, end = false) {
    const data = base.slice()
    stainWood({ data, width: 64, height: 64 }, applyDamage(null, pass, 0.8), seed, end, base)
    return data
  }
  for (const pass of ['fire', 'lightning']) {
    const bark = surface(pass, 42)
    assert.notDeepEqual(bark, base)
    assert.deepEqual(bark, surface(pass, 42))
    assert.notDeepEqual(bark, surface(pass, 62))
    const cut = surface(pass, 42, true)
    const centre = (32 * 64 + 32) * 4
    assert.deepEqual(cut.slice(centre, centre + 4), base.slice(centre, centre + 4))
    if (pass === 'lightning') assert.deepEqual(cut, base)
    else {
      const edge = (32 * 64 + 1) * 4
      assert.ok(cut[edge] < 80 && cut[edge] < cut[edge + 4 * 5])
      assert.equal(cut[edge + 3], base[edge + 3])
    }
  }
  assert.notDeepEqual(surface('moisture', 42, true), base)
})

test('char relief follows burn intensity and stays put during follow-up treatments', () => {
  const charcoal = new Uint8ClampedArray(64 * 64 * 4).fill(96)
  function mask(damage, end = false) {
    const pixels = { data: charcoal.slice(), width: 64, height: 64 }
    return stainWood(pixels, damage, 42, end, charcoal)
  }
  const fire = applyDamage(null, 'fire', 0.55)
  const partial = mask(fire)
  const full = mask(applyDamage(null, 'fire', 1))
  assert.ok(partial.includes(0) && partial.includes(255))
  assert.ok(full.every((value, i) => value >= partial[i]))
  assert.deepEqual(mask(applyDamage(fire, 'moisture', 0.8)), partial)
  const rim = mask(fire, true)
  assert.equal(rim[32 * 64 + 32], 0)
  assert.ok(rim[32 * 64] > 0)
  assert.equal(mask(applyDamage(null, 'moisture', 1)), null)
})

test('dry char removes specular reflections and moisture restores sheen without changing the source', () => {
  const mesh = new Mesh(undefined, new MeshStandardMaterial({ vertexColors: true }))
  mesh.userData.woodKind = 'bark'
  const group = new Group().add(mesh)
  const fire = applyDamage(null, 'fire', 0.8)
  function bark(damage) {
    return showAge({ group, position: group.position, quaternion: group.quaternion, damage }, 0, 42)
      .children[0].material
  }
  const dry = bark(fire)
  const wet = bark(applyDamage(fire, 'moisture', 0.6))
  assert.equal(dry.specularIntensity, 0)
  assert.equal(dry.metalness, 0)
  assert.ok(dry.vertexColors && dry.isMeshPhysicalMaterial && 'PHYSICAL' in dry.defines)
  assert.equal(wet.specularIntensity, 0.6)
  assert.ok(wet.roughness < dry.roughness)
  assert.equal(bark().specularIntensity, undefined)
  mesh.material.metalness = 1
  assert.equal(bark(applyDamage(null, 'fire', 0.01)).metalness, 1)
})

test('burnt caps of different widths align their outer vertices to the scorch without changing fresh cuts', () => {
  const ring = Array.from({ length: 24 }, (_, i) => {
    const angle = (i * Math.PI) / 12
    return new Vector3(0.1 * Math.cos(angle), 0, 0.35 * Math.sin(angle))
  })
  const [cap] = endGrain([ring], new Vector3(0, 1, 0))
  const mesh = new Mesh(cap, new MeshStandardMaterial())
  mesh.userData.woodKind = 'end'
  const group = new Group().add(mesh)
  const { uv } = ageWood(group, 0, 42, applyDamage(null, 'fire', 0.8)).children[0].geometry.attributes
  assert.notDeepEqual(uv.array, cap.attributes.uv.array)
  for (let i = uv.count - ring.length; i < uv.count; i++) {
    assert.ok(Math.abs(Math.hypot(uv.getX(i) - 0.5, uv.getY(i) - 0.5) - 0.49) < 1e-6)
  }
  assert.deepEqual(ageWood(group).children[0].geometry.attributes.uv.array, cap.attributes.uv.array)
})

test('a lightning strike intersects a one-year sapling below mature trunk height', () => {
  const tree = new ThreeJSTreeGen({
    species: 'River Red Gum',
    growth: { age: 1 },
    seed: 42,
    resolution: 128,
  })
  const model = createMeshLOD(tree, 0.25)
  for (const mesh of model.children) mesh.userData.woodKind = mesh.name === 'bark' ? 'bark' : 'leaves'
  const item = piece(model, 'Tree', true)
  item.damage = applyDamage(null, 'lightning', 1)
  const plane = breakPlane(item, item.position, tree.recipe, [0, 0, 0], [1, 1, 1])
  const parts = separate(item, plane, null, true)
  assert.ok(parts && parts[1].fixed)
  model.dispose()
  tree.dispose()
})

for (const [species, pass, seed] of [
  ['English Oak', 'lightning', 42],
  ['Grey Mangrove', 'fire', 42],
  ['Apple Tree', 'lightning', 17],
]) {
  test(`${species} falls clear of its fractured stump instead of balancing upright`, () => {
    const tree = new ThreeJSTreeGen({ species, seed, resolution: 128 })
    const model = createMeshLOD(tree, 0.25)
    for (const mesh of model.children) mesh.userData.woodKind = mesh.name === 'bark' ? 'bark' : 'leaves'
    const item = piece(model, 'Tree', true)
    item.damage = applyDamage(null, pass, 1)
    const plane = breakPlane(item, item.position, tree.recipe, [0, 0, 0], [1, 1, 1])
    const parts = separate(item, plane, null, true)
    const frames = simulate(parts, { seed })
    const { position, quaternion } = frames.at(-1)[0]
    assert.ok(position[1] < parts[0].position.y)
    assert.ok(1 - 2 * (quaternion[0] ** 2 + quaternion[2] ** 2) < 0.85)
    model.dispose()
    tree.dispose()
  })
}

test('fractures settle, take two more cuts and replay with independent damage', () => {
  const tree = new ThreeJSTreeGen({ species: 'River Red Gum', seed: 42, resolution: 128 })
  const model = createMeshLOD(tree, 0.25)
  for (const mesh of model.children) mesh.userData.woodKind = mesh.name === 'bark' ? 'bark' : 'leaves'
  const original = piece(model, 'Tree', true)
  const placement = { scale: [1, 1, 1], rotation: [0, 0, 0] }
  const session = {
    version: 1,
    cutout: true,
    ...placement,
    recipe: tree.recipe,
    base: { kind: 'tree', count: 1, length: 2 },
    cuts: [],
  }
  const item = { ...original, index: 0, damage: applyDamage(null, 'lightning', 1) }
  const plane = breakPlane(item, original.position, tree.recipe, placement.rotation, placement.scale)
  const parts = separate(
    item,
    plane,
    (plane, at) => session.cuts.push({ index: 0, plane, at, fractured: true }),
    true,
  )
  const [crown, stump] = parts
  crown.index = 1
  stump.index = 2
  assert.ok(stump.fixed && !crown.fixed)
  const frames = simulate(parts, { seed: 42 })
  assert.deepEqual(frames[0][1], frames.at(-1)[1])
  assert.ok(frames.at(-1)[0].position[1] < crown.position.y * 0.85)
  crown.position.fromArray(frames.at(-1)[0].position)
  crown.quaternion.fromArray(frames.at(-1)[0].quaternion)
  crown.damage = applyDamage(crown.damage, 'fire', 0.8)
  let log = crown
  for (const index of [3, 5]) {
    const axis = new Vector3(0, 1, 0).applyQuaternion(log.quaternion)
    const halves = saw(log, log.position, axis, (plane, at) =>
      session.cuts.push({ index: log.index, plane, at }),
    )
    log = halves[1]
    log.index = index + 1
  }
  log.damage = applyDamage(log.damage, 'borers', 0.7)
  const data = JSON.parse(JSON.stringify(saveWood(session, [log, stump], 0)))
  const saved = readWood(data, (v) => v)
  const replay = restoreWood(saved, original, tree, null, placement)
  assert.equal(replay[0].damage.borers, 0.7)
  assert.equal(replay[1].damage.borers, 0)
  assert.equal(replay[0].damage.lightning, 1)
  assert.equal(replay[0].damage.fire, 0.8)
  assert.equal(replay[1].damage.fire, 0)
  assert.deepEqual(
    replay[0].group.children[0].geometry.attributes.position.array,
    log.group.children[0].geometry.attributes.position.array,
  )
  data.pieces[0].damage.borers = 4
  assert.throws(() => readWood(data, (v) => v))
  model.dispose()
  tree.dispose()
})
