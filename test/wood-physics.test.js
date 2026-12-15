import test from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import { settleWood } from '../editor/wood-physics.js'

const log = (position, halfSize = [2, 0.2, 0.2]) => ({
  position,
  quaternion: [0, 0, 0, 1],
  halfSize,
  fixed: false,
})

function close(value, expected, tolerance = 0.01) {
  assert.ok(
    Math.abs(value - expected) < tolerance,
    `${value} should be within ${tolerance} of ${expected}`,
  )
}

test('Replay starts at the supplied poses and stores independent samples in input order', () => {
  const bodies = [log([0, 4, 0]), { ...log([5, 1, 2]), fixed: true }]
  const before = structuredClone(bodies)
  const frames = settleWood(bodies, { seconds: 0.5 })
  assert.equal(frames.length, 16)
  assert.deepEqual(
    frames[0],
    bodies.map(({ position, quaternion }) => ({ position, quaternion })),
  )
  close(frames.at(-1)[0].position[1], 4 - 0.5 * 9.81 * 0.5 ** 2, 0.03)
  for (const frame of frames) assert.deepEqual(frame[1], frames[0][1])
  frames[0][0].position[0] = 99
  frames[0][1].quaternion[0] = 99
  assert.equal(frames[1][0].position[0], 0)
  assert.equal(frames[1][1].quaternion[0], 0)
  assert.deepEqual(bodies, before)
  assert.deepEqual(settleWood([], { seconds: 0 }), [[]])
  assert.throws(() => settleWood([], { seconds: Infinity }), RangeError)
})

test('A repeatable seed tips upright trunks about the cut for any local long axis', () => {
  for (let i = 0; i < 3; i++) {
    const axis = new Vector3().setComponent(i, 1)
    const body = log([0, 4, 0], [0.25, 0.25, 0.25])
    body.halfSize[i] = 4
    body.quaternion = new Quaternion().setFromUnitVectors(axis, new Vector3(0, 1, 0)).toArray()
    const frames = settleWood([body], { seed: 42 })
    assert.deepEqual(frames, settleWood([body], { seed: 42 }))
    assert.notDeepEqual(frames[1], settleWood([body], { seed: 43, seconds: 1 / 30 })[1])
    const early = frames[6][0]
    const base = axis
      .clone()
      .applyQuaternion(new Quaternion(...early.quaternion))
      .multiplyScalar(-4)
      .add(new Vector3(...early.position))
    assert.ok(base.length() < 0.2)
    const { position, quaternion } = frames.at(-1)[0]
    assert.ok(Math.hypot(position[0], position[2]) > 3)
    close(position[1], 0.25)
    close(axis.applyQuaternion(new Quaternion(...quaternion)).y, 0)
    assert.deepEqual(frames.at(-31), frames.at(-1))
  }
})

test('Terrain contacts follow the slope, hold by friction and catch a ridge between the ends', () => {
  const body = log([0, 2, 0])
  const ground = (x, z) => 0.3 + 0.2 * x + 0.1 * z
  const frames = settleWood([body], { ground })
  const { position, quaternion } = frames.at(-1)[0]
  assert.deepEqual(frames.at(-31), frames.at(-1))
  assert.ok(Math.hypot(position[0], position[2]) < 0.3)
  for (const x of [-2, 2]) {
    for (const z of [-0.2, 0.2]) {
      const p = new Vector3(x, -0.2, z)
        .applyQuaternion(new Quaternion(...quaternion))
        .add(new Vector3(...position))
      close(p.y, ground(p.x, p.z))
    }
  }
  const ridge = settleWood([body], { ground: (x) => (Math.abs(x) < 0.3 ? 0.6 : 0) })
  close(ridge.at(-1)[0].position[1], 0.8)
})

test('Rotated fixed pieces support overlaps but let nearby parallel logs fall past', () => {
  const quaternion = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 4).toArray()
  const support = { ...log([0, 0.2, 0]), quaternion, fixed: true }
  const frames = settleWood([
    support,
    { ...log([0, 2, 0]), quaternion },
    { ...log([1, 2, 1]), quaternion },
  ])
  const last = frames.at(-1)
  assert.deepEqual(last[0], frames[0][0])
  close(last[1].position[1], 0.6)
  close(last[2].position[1], 0.2)
})

test('A late impact wakes a resting log and the crossed pile goes to sleep', () => {
  const frames = settleWood([log([0, 0.2, 0]), log([0, 2, 0], [0.2, 0.2, 2]), log([0, 3, 0])])
  assert.deepEqual(frames[13][0], frames[15][0])
  assert.notDeepEqual(frames[15][0], frames[22][0])
  assert.deepEqual(frames.at(-31), frames.at(-1))
  frames.at(-1).forEach(({ position }, i) => close(position[1], 0.2 + 0.4 * i))
})

test('Benchmark six seconds of 64 logs dropped in alternating layers', (t) => {
  const bodies = Array.from({ length: 64 }, (_, i) => {
    const layer = Math.floor(i / 8)
    const offset = ((i % 8) - 3.5) * 0.48
    const height = 0.5 + layer * 0.5
    return layer % 2 ? log([offset, height, 0], [0.2, 0.2, 2]) : log([0, height, offset])
  })
  const start = performance.now()
  const frames = settleWood(bodies, { seconds: 6 })
  t.diagnostic(
    `64 bodies, 120 Hz physics, ${frames.length} frames in ${(performance.now() - start).toFixed(1)} ms`,
  )
  assert.equal(frames.length, 181)
  for (const frame of frames) {
    assert.equal(frame.length, 64)
    for (const { position, quaternion } of frame) {
      assert.ok(position.every(Number.isFinite))
      close(Math.hypot(...quaternion), 1, 1e-8)
    }
  }
  frames.at(-1).forEach(({ position }, i) => close(position[1], 0.2 + 0.4 * Math.floor(i / 8), 0.04))
  assert.deepEqual(frames.at(-1), frames.at(-16))
})
