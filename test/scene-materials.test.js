import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BoxGeometry,
  DataTexture,
  Group,
  InstancedMesh,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three'
import { createForestModel } from '../src/forest/model.js'
import { shaderGraph } from '../src/shader/schema.js'
import { materialLinks, materialRecipe, readMaterials } from '../editor/scene-materials.js'
import { bakeMaterial, modelMaterials } from '../editor/scene-materials-bake.js'

const surface = (color) => [
  { id: 'paint', type: 'color', params: { color } },
  { id: 'out', type: 'surface', inputs: { albedo: 'paint' } },
]
const graph = { version: 1, name: 'Coast', leaf: surface('#336699'), bark: surface('#999933') }
const asset = { id: 'mat-1', graph }

test('scene materials default empty and round-trip editable graphs detached from their source', () => {
  assert.deepEqual(readMaterials(), [])
  const input = [{ ...asset, graph: shaderGraph('anime') }]
  const clean = readMaterials(input)
  assert.deepEqual(clean[0].graph, input[0].graph)
  assert.notEqual(clean[0].graph.bark[0], input[0].graph.bark[0])
  assert.equal(clean[0].name, input[0].graph.name)
  assert.deepEqual(readMaterials(JSON.parse(JSON.stringify(clean))), clean)
})

test('invalid scene material IDs, metadata, payloads and shader wires fail at load', () => {
  for (const value of [
    null,
    {},
    Array(1),
    Array(513).fill(asset),
    [asset, asset],
    [{ ...asset, id: 'bad id' }],
    [{ ...asset, name: '  ' }],
    [{ ...asset, name: 1 }],
    [{ ...asset, name: 'x'.repeat(55) }],
    [{ ...asset, code: 'custom' }],
    [{ id: 'mat' }],
    [{ ...asset, graph: 'anime' }],
    [{ ...asset, graph: { ...graph, bark: surface('bad') } }],
    [{ ...asset, graph: { ...graph, vertex: [{ type: 'custom', id: 'node' }] } }],
    [{ ...asset, graph: { ...graph, leaf: [graph.leaf[1]] } }],
  ])
    assert.throws(() => readMaterials(value))
})

test('link edits preserve prefab overrides and generate both forest surfaces from the shared graph', () => {
  const original = { species: 'English Oak', seed: 31, shader: shaderGraph('copper') }
  const scene = { materials: readMaterials([asset]) }
  const oak = { id: 'oak', prefab: 'p', override: original }
  const other = { ...oak, id: 'copy', materialId: asset.id }
  const changes = materialLinks([oak, other], asset.id)
  assert.equal(changes.length, 1)
  const [[before, after]] = changes
  assert.equal(before, oak)
  assert.equal(oak.materialId, undefined)
  assert.equal(after.override, original)
  const recipe = materialRecipe(scene, after, after.override)
  assert.equal(recipe.seed, original.seed)
  assert.equal(recipe.shader, materialRecipe(scene, other, original).shader)
  const tree = createForestModel(recipe, { detail: 1, resolution: 128, meshlets: false })
  try {
    assert.deepEqual([...tree.maps.leaf.albedo.image.data.slice(0, 3)], [51, 102, 153])
    assert.deepEqual([...tree.maps.bark.albedo.image.data.slice(0, 3)], [153, 153, 51])
  } finally {
    tree.dispose()
  }
  const [[, cleared]] = materialLinks([after])
  assert.deepEqual(cleared, oak)
  assert.equal(materialRecipe(scene, cleared, original), original)
  assert.equal(materialRecipe({}, after, original), original)
  assert.deepEqual(original.shader, shaderGraph('copper'))
})

test('static bakes use source pixels, preserve coverage and UV transforms, and pack PBR outputs', () => {
  const map = new DataTexture(new Uint8Array([12, 34, 56, 180]), 1, 1)
  map.colorSpace = SRGBColorSpace
  map.repeat.set(2, 3)
  const source = new MeshStandardMaterial({ map, transparent: true })
  const graph = shaderGraph({
    version: 1,
    bark: [
      { id: 'base', type: 'texture' },
      { id: 'finish', type: 'value', params: { value: 0.25 } },
      {
        id: 'out',
        type: 'surface',
        inputs: { albedo: 'base', roughness: 'finish', metallic: 'finish' },
      },
    ],
    output: { barkSize: 4096 },
  })
  const baked = bakeMaterial({ graph, name: 'Polished' }, source)
  assert.notEqual(baked.map, source.map)
  assert.equal(baked.map.colorSpace, SRGBColorSpace)
  assert.deepEqual(baked.map.repeat.toArray(), [2, 3])
  assert.equal(baked.map.image.width, 256)
  assert.deepEqual([...baked.map.image.data.slice(0, 4)], [12, 34, 56, 180])
  assert.equal(baked.metalness, 1)
  assert.equal(baked.roughnessMap, baked.metalnessMap)
  assert.deepEqual([...baked.roughnessMap.image.data.slice(0, 3)], [255, 64, 64])
  assert.equal(source.metalnessMap, null)
  baked.dispose()
})

test('static batches share bakes, switch to foliage on graph edits and release only owned resources', () => {
  const group = new Group()
  const source = new MeshStandardMaterial()
  const geometry = new BoxGeometry()
  const scene = {
    materials: readMaterials([asset]),
    entities: [{ id: 'a', materialId: asset.id }, { id: 'b' }],
  }
  const controller = modelMaterials({ current: () => scene, props: () => group, notify: assert.fail })
  const batch = (id) => {
    const mesh = new InstancedMesh(geometry, source, 1)
    mesh.userData.entityIds = [id]
    group.add(mesh)
    return mesh
  }
  const first = batch('a'),
    second = batch('a'),
    original = batch('b')
  controller.apply()
  const baked = first.material
  assert.equal(baked, second.material)
  assert.equal(original.material, source)
  assert.deepEqual([...baked.map.image.data.slice(0, 3)], [153, 153, 51])
  let disposed = 0
  baked.map.addEventListener('dispose', () => disposed++)
  source.addEventListener('dispose', () => assert.fail('Source material was disposed'))
  controller.apply()
  assert.equal(first.material, baked)
  assert.equal(disposed, 0)
  scene.materials = readMaterials([
    { ...asset, graph: { ...graph, output: { bark: false, unlit: true } } },
  ])
  controller.apply()
  assert.equal(disposed, 1)
  assert.ok(first.material.isMeshBasicMaterial)
  assert.deepEqual([...first.material.map.image.data.slice(0, 3)], [51, 102, 153])
  first.material.addEventListener('dispose', () => disposed++)
  delete scene.entities[0].materialId
  controller.apply()
  assert.equal(first.material, source)
  assert.equal(disposed, 2)
  scene.entities[0].materialId = asset.id
  controller.apply()
  controller.clear()
  assert.equal(second.material, source)
})
