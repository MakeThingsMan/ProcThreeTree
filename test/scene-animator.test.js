import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector3 } from 'three'
import { animatedModel } from './animated-model.js'
import { encodeModel, loadModel, modelInstances } from '../editor/scene-models.js'
import { defaultAnimator } from '../editor/scene-animator.js'
import { newScene, readScene, packScene } from '../editor/scene-document.js'

function fixture() {
  const models = [{ id: 'source', data: encodeModel(animatedModel()) }]
  const prefabs = [
    { id: 'model', name: 'Hinge', model: 'source', components: { animator: defaultAnimator() } },
  ]
  const entities = [0, 1].map((i) => ({
    id: 'copy' + i,
    prefab: 'model',
    position: [i * 5, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    components: { animator: { ...defaultAnimator(), clip: i, loop: !i, speed: 1 + i } },
  }))
  return { ...newScene(), models, prefabs, entities }
}

test('model components persist independently and reject invalid Animator settings', () => {
  const scene = fixture()
  const restored = readScene(JSON.parse(JSON.stringify(packScene(scene))))
  assert.deepEqual(restored.entities, scene.entities)
  assert.deepEqual(restored.prefabs, scene.prefabs)
  for (const bad of [{ clip: -1 }, { clip: 2 }, { speed: 0 }, { loop: 1 }, { enabled: 'no' }]) {
    scene.entities[0].components.animator = { ...defaultAnimator(), ...bad }
    assert.throws(() => readScene(scene), /Animator/)
  }
  scene.entities[0].components = { unknown: {} }
  assert.throws(() => readScene(scene), /Unknown component/)
  scene.entities[0].components = { animator: defaultAnimator() }
  scene.prefabs[0].components.animator.clip = 2
  assert.throws(() => readScene(scene), /Animator/)
})

test('each Animator drives its own bones and respects loop, speed, pause and Stop', async () => {
  const scene = fixture()
  const cache = modelInstances(new Group())
  const asset = await cache.load(scene.models[0].data)
  assert.equal(asset.rigs, 1)
  assert.deepEqual(
    asset.joints.map((j) => j.depth),
    [0, 1],
  )
  assert.deepEqual(
    asset.clips.map((c) => c.name),
    ['Lift', 'Slide'],
  )
  cache.draw(scene, new Map())
  assert.equal(cache.group.children[0].count, 2)
  assert.equal(asset.children[0].geometry.attributes.skinIndex, undefined)
  cache.draw(scene, new Map(), new Set())
  const [a, b] = cache.group.children
  const skin = (root) => root.getObjectByProperty('isSkinnedMesh', true)
  assert.notEqual(skin(a).skeleton.bones[1], skin(b).skeleton.bones[1])
  assert.equal(skin(a).geometry, skin(b).geometry)
  function sample(root) {
    root.updateMatrixWorld(true)
    const mesh = skin(root)
    return mesh.getVertexPosition(2, new Vector3()).applyMatrix4(mesh.matrixWorld).toArray()
  }
  cache.sync(0.25)
  assert.deepEqual(sample(a), [-0.5, 1.25, 0])
  assert.deepEqual(sample(b), [5, 1, 0])
  cache.sync(0)
  assert.deepEqual(sample(a), [-0.5, 1.25, 0])
  scene.entities[1].position[0] = 6
  cache.sync(1)
  assert.deepEqual(sample(a), [-0.5, 1.25, 0])
  assert.deepEqual(sample(b), [6.5, 1, 0])
  cache.draw(scene, new Map())
  assert.equal(cache.group.children.length, 1)
  scene.entities[1].components.animator.enabled = false
  cache.draw(scene, new Map(), new Set())
  assert.deepEqual(sample(cache.group.children[0]), [-0.5, 1, 0])
  assert.equal(cache.group.children[1].isInstancedMesh, true)
  cache.clear()
  cache.retain([])
})

test('detect a rigid animated prop without assuming a humanoid or a skin', async () => {
  const data = encodeModel(
    animatedModel((doc) => {
      delete doc.nodes[0].skin
      delete doc.skins
      for (const a of doc.animations) a.channels[0].target.node = 0
    }),
  )
  const asset = await loadModel(data)
  assert.equal(asset.rigs, 0)
  assert.equal(asset.joints.length, 0)
  assert.equal(asset.clips[0].duration, 1)
  asset.dispose()
})

test('morph clips affect only the targeted copy of a multi-part mesh', async () => {
  const scene = fixture()
  scene.entities.length = 1
  const data = encodeModel(
    animatedModel((doc) => {
      const part = doc.meshes[0].primitives[0]
      part.targets = [{ POSITION: part.attributes.POSITION }]
      doc.meshes[0].primitives.push(structuredClone(part))
      doc.nodes = [{ mesh: 0 }, { mesh: 0 }]
      delete doc.skins
      doc.animations.length = 1
      const clip = doc.animations[0]
      clip.channels[0].target = { node: 1, path: 'weights' }
      clip.samplers[0].output = clip.samplers[0].input
    }),
  )
  scene.models[0].data = data
  const cache = modelInstances(new Group())
  await cache.load(data)
  cache.draw(scene, new Map(), new Set())
  cache.sync(0.5)
  const weights = []
  cache.group.traverse((node) => {
    if (node.isMesh) weights.push(node.morphTargetInfluences[0])
  })
  assert.deepEqual(weights, [0, 0, 0.5, 0.5])
  cache.clear()
  cache.retain([])
})

test('rigid and skinned placements can share the same GLB mesh', async () => {
  const data = encodeModel(
    animatedModel((doc) => {
      doc.nodes.push({ mesh: 0, translation: [3, 0, 0] })
      doc.scenes[0].nodes.push(3)
    }),
  )
  const asset = await loadModel(data)
  assert.equal(asset.rigs, 1)
  assert.equal(asset.children.length, 2)
  assert.ok(asset.source.children[0].skeleton)
  assert.ok(!asset.source.children[2].isSkinnedMesh)
  assert.equal(asset.bounds.max.x, 2)
  asset.dispose()
})

test('only channels in the default scene are playable and valid for saved placements', async () => {
  const scene = fixture()
  const data = encodeModel(
    animatedModel((doc, attribute) => {
      doc.nodes.push({})
      doc.scenes.unshift({ nodes: [3] })
      doc.scene = 1
      doc.animations[0].channels[0].target.node = 3
      const input = attribute('SCALAR', 2, [0, 2], { min: [0], max: [2] })
      doc.animations[1].samplers.push({ input, output: doc.animations[0].samplers[0].output })
      doc.animations[1].channels.push({ sampler: 1, target: { node: 3, path: 'translation' } })
    }),
  )
  const asset = await loadModel(data)
  assert.equal(asset.clips[0].duration, 2)
  assert.deepEqual(
    asset.clips.map((c) => [c.name, c.sourceIndex, c.tracks.length]),
    [['Slide', 1, 1]],
  )
  scene.models[0].data = data
  assert.throws(() => readScene(packScene(scene)), /Animator/)
  scene.entities[1].components.animator.clip = 0
  assert.doesNotThrow(() => readScene(packScene(scene)))
  asset.dispose()
})
