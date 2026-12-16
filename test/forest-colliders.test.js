import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import {
  assembleForest,
  createForest,
  createForestColliders,
  createTree,
  createTreeColliders,
} from '../src/index.js'

// Use the original draw matrices as an independent reference. Batches can
// reorder instances and switch visible draws when the camera moves.
function reference(forest, source) {
  const expected = []
  for (const { model, matrices } of forest.batches) {
    if (model !== 0) continue
    for (let k = 0; k < matrices.length; k += 16) {
      const m = new Matrix4().fromArray(matrices, k)
      const instance = forest.plan.instances.findIndex(
        (p) => Math.fround(p.x) === matrices[k + 12] && Math.fround(p.z) === matrices[k + 14],
      )
      const { width, height, depth } = forest.plan.instances[instance]
      const scale = Math.max(width, height, depth)
      const at = (p) => new Vector3().fromArray(p).applyMatrix4(m).toArray()
      for (const { part, start, end, radius } of source.capsules)
        expected.push({ instance, part, start: at(start), end: at(end), radius: radius * scale })
    }
  }
  return expected.sort((a, b) => a.instance - b.instance)
}

test('default forest detail uses the original model recipe without changing the reduced draws', () => {
  const forest = createForest({}, { species: ['English Oak'], count: 15, variants: 1, resolution: 128 })
  const model = forest.models[0]
  const full = createTree(model.recipe)
  try {
    const reduced = model.children[0].geometry
    assert.ok(!reduced.lodGrids)
    const source = createTreeColliders(full, 'branches')
    const expected = reference(forest, source)
    const index = createForestColliders(forest, 'branches')
    assert.equal(index.count, expected.length)
    assert.equal(model.children[0].geometry, reduced)
    for (const draw of forest.children) draw.count = 0
    const all = index.query(0, 0, 1000)
    assert.deepEqual(all.sort((a, b) => a.instance - b.instance), expected)
    const [x, , z] = expected[0].start
    const out = []
    assert.equal(index.query(x, z, 0, out), out)
    assert.ok(out.includes(all[0]))
    assert.deepEqual(index.query(-1e6, -1e6, 2, out), [])
  } finally {
    full.dispose()
    forest.dispose()
  }
})

test('tilted and scaled tree segments reach across cells with stable indices in a mixed forest', () => {
  const oak = createTree({ species: 'English Oak', resolution: 128 })
  const flower = createTree({ species: 'Common Poppy', resolution: 128 })
  const instances = Array.from({ length: 41 }, (_, i) => ({
    x: ((17 * i) % 41) - 20, y: i / 3, z: (i % 3) * 9, model: +(i % 5 === 0),
    yaw: i * 0.73, rotation: i % 2 ? [1.24, i * 0.61, -0.3] : undefined, lean: 0.81,
    width: 0.71, height: 1.53, depth: 1.18, tint: [1, 1, 1], independent: i === 1,
  }))
  const plan = { site: { radius: 40 }, instances, models: [oak.recipe, flower.recipe] }
  const forest = assembleForest(plan, [oak, flower])
  try {
    const expected = reference(forest, createTreeColliders(oak, 'branches'))
    const index = createForestColliders(forest, 'branches')
    const trunks = createForestColliders(forest)
    assert.equal(index.count, expected.length)
    assert.equal(trunks.count, expected.filter((c) => c.part === 'trunk').length)
    for (const part of ['trunk', 'branch']) {
      const limb = expected.find((c) => c.part === part &&
        Math.hypot(c.end[0] - instances[c.instance].x, c.end[2] - instances[c.instance].z) > 4)
      const [x, , z] = limb.end
      assert.ok(index.query(x, z, 0).some((c) => c.instance === limb.instance && c.part === part))
      const a = new Vector3().fromArray(limb.start)
      const b = new Vector3().fromArray(limb.end)
      const normal = new Vector3(a.z - b.z, 0, b.x - a.x).normalize()
      const point = a.lerp(b, 0.5).addScaledVector(normal, limb.radius + 0.2)
      const hit = (r) => index.query(point.x, point.z, r).some(
        (c) => c.instance === limb.instance && c.start[1] === limb.start[1],
      )
      assert.equal(hit(0.21), true)
      assert.equal(hit(0.19), false)
    }
    assert.deepEqual(index.query(0, 0, 1000).sort((a, b) => a.instance - b.instance), expected)
    assert.ok(trunks.query(0, 0, 1000).every((c) => c.part === 'trunk'))
    assert.equal(createForestColliders(forest, 'none').count, 0)
    assert.throws(() => createForestColliders(forest, 'crown'), RangeError)
    for (const args of [[NaN, 0, 1], [1, Infinity, 1], [0, 0, -1], [0, 0, Infinity]])
      assert.throws(() => index.query(...args), RangeError)
  } finally {
    forest.dispose()
    oak.dispose()
    flower.dispose()
  }
})
