import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {
  createTree,
  createLeafInstances,
  createTreeRig,
  getLeafTransforms,
  createMeshLOD,
} from '../src/index.js'
import {
  createWebGPUWindUniforms,
  makeDoubleFacedGeometry,
  upgradeTreeToWebGPU,
  createWebGPUForest,
} from '../src/webgpu.js'

test('makeDoubleFacedGeometry doubles vertices with negated back normals and reversed winding', () => {
  const g = new T.PlaneGeometry(2, 2, 1, 1)
  const d = makeDoubleFacedGeometry(g)
  const v = g.attributes.position.count
  const ic = g.index.count
  assert.equal(d.attributes.position.count, v * 2)
  assert.equal(d.index.count, ic * 2)
  assert.equal(d.attributes.normal.getZ(0), -d.attributes.normal.getZ(v))
  assert.equal(d.index.getX(ic), g.index.getX(0) + v)
  assert.equal(d.index.getX(ic + 1), g.index.getX(2) + v)
  assert.equal(d.index.getX(ic + 2), g.index.getX(1) + v)
  g.dispose()
  d.dispose()
})

test('upgradeTreeToWebGPU produces MeshletDrawingPipeline-compatible FrontSide NodeMaterials', () => {
  const tree = createTree({ species: 'English Oak', resolution: 128, branches: 5, forks: 2 })
  const leafTrisBefore = tree.children[1].geometry.index.count / 3
  const { wind } = upgradeTreeToWebGPU(tree, { meshlet: true, wind: true })
  assert.ok(wind)
  for (const mesh of tree.children) {
    assert.equal(mesh.material.isNodeMaterial, true)
    assert.equal(mesh.material.side, T.FrontSide)
    assert.equal(mesh.material.vertexColors, false)
    assert.ok(mesh.material.positionNode)
    assert.ok(mesh.material.colorNode)
    assert.equal(mesh.customDepthMaterial, undefined)
  }
  assert.equal(tree.children[1].geometry.index.count / 3, leafTrisBefore * 2)
  tree.updateWind(1.5, 0.8, { direction: 90, speed: 1.2, flutter: 1.1 })
  assert.equal(wind.strength.value, 0.8)
  tree.rotation.y = Math.PI / 4
  tree.scale.set(2, 1, 1)
  tree.updateWind(2, 1, { direction: 0 })
  const { x, y } = wind.clusterBreeze.value
  const delta = new T.Vector3(x, 0, y).transformDirection(tree.matrixWorld)
  assert.ok(delta.x > 0.999999 && Math.abs(delta.z) < 1e-6)
  assert.throws(() => tree.updateWind(1, 5))
  tree.dispose()
})

test('createWebGPUForest builds shared-matrix meshlet-ready instanced batches', () => {
  const forest = createWebGPUForest('boreal', {
    count: 500,
    speciesLimit: 2,
    variants: 1,
    resolution: 128,
    detail: 0.05,
    meshlet: true,
  })
  assert.equal(forest.stats.trees, 500)
  assert.ok(forest.batches.length >= 1)
  for (const batch of forest.batches) {
    assert.equal(batch.draws.length, 2)
    assert.equal(batch.draws[0].instanceMatrix, batch.draws[1].instanceMatrix)
    for (const mesh of batch.draws) {
      assert.equal(mesh.material.isNodeMaterial, true)
      assert.equal(mesh.material.side, T.FrontSide)
      assert.equal(mesh.material.vertexColors, false)
    }
  }
  forest.updateWind(2.0, 0.6, { direction: 45 })
  forest.dispose()
})

const oak = { species: 'English Oak', seed: 42, resolution: 128, branches: 6, forks: 3 }
test('WebGPU keeps PBR maps, alpha state and unlit graph output', () => {
  for (const meshlet of [true, false])
    for (const leafOpacity of [0, 0.5, 1]) {
      const tree = createTree({ ...oak, leafOpacity })
      const old = tree.children.map((m) => m.material)
      upgradeTreeToWebGPU(tree, { meshlet })
      for (const [index, { material: m }] of tree.children.entries()) {
        for (const key of [
          'map',
          'metalnessMap',
          'metalness',
          'roughnessMap',
          'normalMap',
          'aoMap',
          'alphaTest',
          'opacity',
          'transparent',
          'depthWrite',
          'visible',
        ])
          assert.equal(m[key], old[index][key], key)
      }
      if (leafOpacity < 1) assert.equal(tree.children[1].material.side, T.DoubleSide)
      tree.dispose()
    }
  const unlit = createTree({ ...oak, shader: 'anime' })
  upgradeTreeToWebGPU(unlit, { meshlet: true })
  for (const { material } of unlit.children) {
    assert.ok(material.isMeshBasicNodeMaterial)
    assert.equal(material.toneMapped, false)
  }
  unlit.dispose()
})

test('meshlet draw copies preserve source leaf IDs, reduced grids and skinned vertices after edits', () => {
  const tree = createTree(oak)
  const original = tree.children[1].geometry
  const expected = getLeafTransforms(tree)
  const lod = createMeshLOD(tree, 0.12)
  let disposals = 0
  original.addEventListener('dispose', () => disposals++)
  const converted = upgradeTreeToWebGPU(tree, { meshlet: true })
  assert.equal(upgradeTreeToWebGPU(tree, { meshlet: true }), converted)
  assert.equal(disposals, 0)
  assert.deepEqual(getLeafTransforms(tree), expected)
  const plane = new T.PlaneGeometry(),
    material = new T.MeshBasicMaterial()
  const instances = createLeafInstances(tree, plane, material)
  assert.equal(instances.count, expected.length)
  instances.dispose()
  plane.dispose()
  material.dispose()
  const after = createMeshLOD(tree, 0.12)
  assert.deepEqual(
    after.children[1].geometry.attributes.position.array,
    lod.children[1].geometry.attributes.position.array,
  )
  assert.deepEqual(getLeafTransforms(after), getLeafTransforms(lod))
  const rig = createTreeRig(tree)
  const g = rig.getObjectByName('leaf').geometry
  assert.equal(g.attributes.skinWeight.count, original.attributes.position.count)
  assert.ok(g.attributes.skinWeight.array.every(Number.isFinite))
  rig.dispose()
  lod.dispose()
  after.dispose()
  tree.rebuildGeometry({ branches: 7 })
  assert.equal(disposals, 1)
  const edited = createTree({ ...oak, branches: 7 })
  assert.deepEqual(getLeafTransforms(tree), getLeafTransforms(edited))
  assert.equal(tree.children[1].geometry.index.count, edited.children[1].geometry.index.count * 2)
  edited.dispose()
  tree.dispose()
})
