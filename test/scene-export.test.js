import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { newScene, packScene } from '../editor/scene-document.js'
import { assembleForest } from '../src/forest/render.js'
import { sceneArchive } from '../editor/scene-export.js'
import { sceneGLB, scenePrototypes } from '../editor/scene-export-glb.js'
import { bindPlayer, readTargets } from '../editor/scene-export-player.js'
import { grow } from '../src/index.js'

const player = readFileSync(new URL('../editor/scene-export-player.js', import.meta.url), 'utf8')

// Three's binary writer uses FileReader for Blob conversion.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}

const placement = (id, x = 0) => ({
  id,
  name: id,
  position: [x, 2, 3],
  rotation: [0, 0, 0],
  scale: [1, 1, 1],
})
const mesh = () => new T.Mesh(new T.PlaneGeometry(), new T.MeshStandardMaterial())
const assets = () => ({
  terrain: new T.Group().add(mesh()),
  props: new T.Group(),
  camera: new T.PerspectiveCamera(52, 2, 0.1, 999),
})
function matrixAt(part, i) {
  const matrix = new T.Matrix4()
  part.getMatrixAt(i, matrix)
  return matrix
}
const load = async (data) => (await new GLTFLoader().parseAsync(data, '')).scene

test('GLB player and native models keep calibrated thresholds, compacted tints and Blueprint targets', async () => {
  const level = () => {
    const group = new T.Group().add(mesh(), mesh())
    group.children[0].name = 'bark'
    group.children[1].name = 'leaf'
    group.recipe = { species: 'River Red Gum' }
    group.bounds = new T.Box3().setFromObject(group)
    return group
  }
  const tree = Object.assign(level(), { reductions: [level(), level()], orbitErrors: [0.04, 0.01] })
  const scene = newScene()
  scene.quality.lod = { mode: 'orbit', high: 600, low: 250, first: 6400, second: 100, hysteresis: 10 }
  scene.entities = [1, 3, 10].map((depth, i) => ({
    ...placement('tree-' + i),
    position: [0, 0, -depth],
    tint: [i / 4, 1, 1],
  }))
  const instances = scene.entities.map(({ id, tint }) => ({ id, model: 0, tint }))
  const input = {
    ...assets(),
    forest: { models: [tree], plan: { instances } },
    camera: new T.PerspectiveCamera(90),
  }
  const { files, levels } = await scenePrototypes(scene, input)
  assert.equal(Object.keys(files).length, 4)
  assert.deepEqual(levels.get('tree-1'), {
    height: 1,
    high: 400,
    low: 100,
    hysteresis: 10,
    models: ['Model0', 'Model1', 'Model2'],
  })
  const root = await load(await sceneGLB(scene, input))
  const player = bindPlayer(root, scene)
  let invalidations = 0
  scene.entities[0].position[0] = 0.1
  player.updateLOD(1000, () => invalidations++)
  assert.equal(invalidations, 1)
  assert.deepEqual(player.updateLOD(1000), [1, 1, 1])
  const leaves = root.children.filter((mesh) => mesh.userData.foliage)
  assert.equal(leaves.length, 3)
  assert.deepEqual(
    leaves.map((mesh) => mesh.instanceColor.getX(0)),
    [0, 0.25, 0.5],
  )
  scene.entities[0].hidden = true
  scene.entities[2].position[2] = -1
  player.sync()
  assert.deepEqual(player.updateLOD(1000), [1, 1, 0])
  assert.equal(leaves[0].instanceColor.getX(0), 0.5)
  assert.equal(leaves[0].scale.x, 1)
  assert.equal(leaves[2].visible, false)
})

test('GLB exports every tree from the plan, including culled cells, and updates all parts by ID', async () => {
  const tree = new T.Group()
  tree.recipe = { species: 'English Oak' }
  tree.add(mesh(), mesh())
  tree.children[0].name = 'bark'
  tree.children[1].name = 'leaf'
  const normals = tree.children[0].geometry.attributes.normal
  normals.setZ(0, 2)
  const entities = Array.from({ length: 161 }, (_, i) => placement('oak-' + i, i % 2 ? -10 : 10))
  const instances = entities.map(({ id, position: [x, y, z] }, i) => ({
    id,
    model: 0,
    x,
    y,
    z,
    width: 1,
    height: 1,
    depth: 1,
    yaw: 0,
    tint: [i / 256, 1, 1],
  }))
  const forest = assembleForest({ models: [tree.recipe], instances, site: { radius: 32 } }, [tree])
  assert.equal(forest.batches.length, 2)
  for (const node of forest.children) {
    node.visible = false
    node.count = 0
  }
  const scene = { entities }
  const { files, models } = await scenePrototypes(scene, { ...assets(), forest })
  assert.equal(models.size, entities.length)
  assert.equal(new Set(models.values()).size, 1)
  const model = await load(files['models/Model0.glb'].buffer)
  const meshes = []
  model.traverse((node) => {
    if (node.isMesh) meshes.push(node)
  })
  assert.equal(meshes.length, 2)
  assert.ok(meshes.every((node) => !node.isInstancedMesh && node.matrixWorld.equals(new T.Matrix4())))
  const root = await load(await sceneGLB(scene, { ...assets(), forest }))
  const parts = root.children.filter((node) => node.isInstancedMesh)
  assert.equal(parts.length, 2)
  for (const part of parts) {
    assert.equal(part.count, 161)
    assert.deepEqual(
      part.userData.entityIds,
      entities.map(({ id }) => id),
    )
    assert.equal(matrixAt(part, 1).elements[12], -10)
  }
  assert.equal(parts.find((part) => part.instanceColor).instanceColor.getX(15), 15 / 256)
  assert.equal(normals.getZ(0), 2)
  assert.ok(forest.children.every((node) => !node.visible && !node.count))
  const { sync, camera } = bindPlayer(root, scene)
  assert.equal(camera.fov, 52)
  entities[1].position = [100, 0, 0]
  entities[0].hidden = true
  sync()
  for (const part of parts) {
    assert.equal(matrixAt(part, 1).elements[12], 100)
    assert.equal(matrixAt(part, 0).determinant(), 0)
    assert.equal(matrixAt(part, 2).elements[12], 10)
  }
  const version = parts[0].instanceMatrix.version
  sync()
  assert.equal(parts[0].instanceMatrix.version, version)
})

test('sawn wood is a mesh of its own in scene files and moves with its tree', async () => {
  const { wood, foliage } = grow({ species: 'English Oak', cutHeight: 1.2, regrowthYears: 1 })
  const tree = new T.Group()
  tree.recipe = { species: 'English Oak' }
  tree.maps = { cut: { albedo: null, normal: null, orm: null } }
  for (const [name, geometry] of [['bark', wood], ['leaf', foliage]])
    tree.add(Object.assign(new T.Mesh(geometry, new T.MeshStandardMaterial()), { name }))
  const entities = [placement('stump-1'), placement('stump-2', 4)]
  const instances = entities.map(({ id }) => ({ id, model: 0 }))
  const input = { ...assets(), forest: { models: [tree], plan: { instances } } }
  const { files } = await scenePrototypes({ entities }, input)
  const model = await load(files['models/Model0.glb'].buffer)
  const triangles = {}
  model.traverse((node) => {
    if (node.isMesh) triangles[node.name.match(/bark|cut|leaf/)[0]] = node.geometry.index.count / 3
  })
  assert.deepEqual(Object.keys(triangles).sort(), ['bark', 'cut', 'leaf'])
  assert.ok(triangles.cut >= 32)
  assert.equal(triangles.bark + triangles.cut, wood.index.count / 3)

  const scene = { entities }
  const root = await load(await sceneGLB(scene, input))
  const parts = root.children.filter((node) => node.isInstancedMesh)
  assert.equal(parts.length, 3)
  const player = bindPlayer(root, scene)
  entities[1].position[0] = 9
  player.sync()
  for (const part of parts) {
    assert.equal(part.count, 2)
    assert.equal(matrixAt(part, 1).elements[12], 9)
  }
})

test('prop part offsets are baked once and survive blueprint movement, hide and reveal', async () => {
  const source = assets()
  const scene = { entities: [placement('a', 5), placement('b', 10)], environment: { shadows: false } }
  const part = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), 2)
  part.userData.entityIds = ['b', 'a']
  part.setMatrixAt(0, new T.Matrix4().makeTranslation(10, 4, 3))
  part.setMatrixAt(1, new T.Matrix4().makeTranslation(5, 4, 3))
  source.props.add(part)
  const root = await load(await sceneGLB(scene, source))
  const copy = root.children.find((node) => node.isInstancedMesh)
  copy.geometry.computeBoundingBox()
  assert.equal(copy.geometry.boundingBox.min.y, 1.5)
  assert.equal(matrixAt(part, 1).elements[13], 4)
  const { sync } = bindPlayer(root, scene)
  scene.entities[0].position[1] = 20
  scene.entities[1].hidden = true
  assert.equal(sync(), false)
  assert.equal(matrixAt(copy, 1).elements[13], 20)
  assert.equal(matrixAt(copy, 0).determinant(), 0)
  scene.entities[1].hidden = false
  scene.environment.shadows = true
  assert.equal(sync(), true)
  assert.equal(matrixAt(copy, 0).determinant(), 1)
})

test('mirrored prop exports preserve front faces and tangent handedness', async () => {
  for (const indexed of [true, false]) {
    const source = assets()
    const plane = new T.PlaneGeometry()
    plane.computeTangents()
    const geometry = indexed ? plane : plane.toNonIndexed()
    const part = new T.InstancedMesh(geometry, new T.MeshStandardMaterial(), 1)
    part.scale.x = -1
    part.userData.entityIds = ['plane']
    source.props.add(part)
    const root = await load(await sceneGLB({ entities: [placement('plane')] }, source))
    const { index, attributes } = root.children.find((n) => n.isInstancedMesh).geometry
    const vertices = [0, 1, 2].map((i) =>
      new T.Vector3().fromBufferAttribute(attributes.position, index.getX(i)),
    )
    assert.equal(new T.Triangle(...vertices).getNormal(new T.Vector3()).z, 1)
    assert.equal(attributes.tangent.getW(0), -geometry.attributes.tangent.getW(0))
  }
})

test('an initially hidden GLB prop can be revealed by the player even without a Studio draw', async () => {
  const data = await new GLTFExporter().parseAsync(mesh(), { binary: true })
  const scene = {
    entities: [{ ...placement('hidden'), prefab: 'prop', hidden: true }],
    prefabs: [{ id: 'prop', model: 'asset' }],
    models: [{ id: 'asset', data: Buffer.from(data).toString('base64') }],
  }
  const root = await load(await sceneGLB(scene, assets()))
  const copy = root.children.find((node) => node.isInstancedMesh)
  assert.equal(copy.scale.x, 0)
  const { sync } = bindPlayer(root, scene)
  assert.equal(matrixAt(copy, 0).determinant(), 0)
  scene.entities[0].hidden = false
  sync()
  assert.equal(matrixAt(copy, 0).determinant(), 1)
  assert.equal(copy.scale.x, 1)
})

test('terrain tiles, camera lenses and punctual lights survive a GLB round trip', async () => {
  const source = assets()
  source.terrain.position.x = 20
  source.terrain.add(mesh())
  const tile = source.terrain.children[0]
  tile.position.y = 7
  tile.geometry.setAttribute('color', new T.Float32BufferAttribute(new Array(12).fill(0.25), 3))
  source.terrain.add(new T.GridHelper())
  const scene = {
    cameraId: 'lens',
    entities: [],
    objects: [
      { ...placement('lens'), kind: 'camera', camera: { projection: 'orthographic', height: 12 } },
      { ...placement('spot'), kind: 'spot', light: { intensity: 45, distance: 30, angle: 40 } },
      { ...placement('lamp'), kind: 'point', hidden: true, light: { intensity: 10, color: '#ff0000' } },
      { ...placement('sun'), kind: 'directional' },
      { ...placement('empty'), kind: 'empty' },
    ],
  }
  const root = await load(await sceneGLB(scene, source))
  const tiles = []
  root.traverse((node) => {
    if (node.isMesh) tiles.push(node)
  })
  assert.equal(tiles.length, 2)
  assert.equal(tiles[0].geometry.attributes.color.getX(0), 0.25)
  assert.deepEqual(tiles[0].getWorldPosition(new T.Vector3()).toArray(), [20, 7, 0])
  assert.equal(tile.parent, source.terrain)
  const player = bindPlayer(root, scene)
  const { camera, sync, objects } = player
  assert.equal(camera.top, 6)
  assert.equal(camera.right, 12)
  assert.equal(objects.get('spot').distance, 30)
  assert.equal(objects.get('spot').angle, T.MathUtils.degToRad(20))
  assert.equal(objects.get('lamp').visible, false)
  assert.equal(objects.get('lamp').color.getHex(), 0xff0000)
  assert.equal(objects.get('sun').isDirectionalLight, true)
  scene.objects[0].position[2] = 17
  scene.objects[2].hidden = false
  sync()
  assert.equal(camera.position.z, 17)
  assert.equal(objects.get('lamp').intensity, 10)
  assert.equal(objects.get('lamp').visible, true)
  scene.objects[0].hidden = true
  sync()
  assert.equal(player.camera.fov, source.camera.fov)
  scene.objects[0].hidden = false
  sync()
  assert.equal(player.camera, camera)
})

test('ZIP waits for a rebuild, keeps editable data out of code and includes a runnable player', async () => {
  const scene = newScene()
  const source = assets()
  const label = '</script><script>test</script>'
  scene.objects = [{ ...placement('target'), kind: 'empty', name: label }]
  const before = structuredClone(scene)
  let ready = false
  const ctx = {
    sources: {
      wind: readFileSync(new URL('../src/wind.js', import.meta.url), 'utf8'),
      zones: readFileSync(new URL('../editor/scene-wind.js', import.meta.url), 'utf8'),
      lighting: readFileSync(new URL('../editor/scene-lighting-bake.js', import.meta.url), 'utf8'),
      grass: readFileSync(new URL('../editor/scene-grass-shader.js', import.meta.url), 'utf8'),
      mips: readFileSync(new URL('../src/foliage-mips.js', import.meta.url), 'utf8'),
    },
    ready: async () => {
      await Promise.resolve()
      ready = true
    },
    playing: () => false,
    current: () => scene,
    forest: () => null,
    props: () => source.props,
    terrain: () => source.terrain,
    camera: source.camera,
    renderCamera: () => new T.PerspectiveCamera(15),
    pack() {
      assert.equal(ready, true)
      return packScene(scene)
    },
    runtimeSource: '(scene) => ({ tick(t) { scene.objects[0].position[0] = t } })',
  }
  const files = unzipSync(await sceneArchive(ctx, player))
  assert.deepEqual(scene, before)
  assert.deepEqual(JSON.parse(strFromU8(files['scene.json'])), packScene(scene))
  const root = await load(files['scene.glb'].slice().buffer)
  assert.equal(bindPlayer(root, scene).camera.fov, source.camera.fov)
  assert.equal(bindPlayer(root, scene).objects.get('target').userData.name, label)
  assert.match(strFromU8(files['README.txt']), /http.server/)
  assert.match(strFromU8(files['index.html']), /three@0\.187\.0/)
  assert.equal(strFromU8(files['player.js']), player)
  for (const [key, source] of Object.entries(ctx.sources))
    assert.equal(strFromU8(files[key + '.js']), source)
  assert.ok(strFromU8(files['runtime.js']).includes(ctx.runtimeSource))
  for (const file of ['runtime.js', 'player.js', 'index.html'])
    assert.ok(!strFromU8(files[file]).includes(label))
  await assert.rejects(sceneArchive({ ...ctx, runtimeSource: '' }, player), /runtime/)
  await assert.rejects(sceneArchive({ ...ctx, playing: () => true }, player), /Stop Play/)
  scene.objects[0].blueprintId = 'start'
  await assert.rejects(
    sceneArchive({ ...ctx, pack: () => packScene(before) }, player),
    /blueprint binding/,
  )
})

test('invalid target or incomplete render data aborts export', async () => {
  const entity = placement('id')
  assert.throws(() => readTargets({ entities: [entity, entity] }), /duplicate/)
  assert.throws(() => readTargets({ entities: [{ ...entity, position: [1, NaN, 2] }] }), /transform/)
  await assert.rejects(sceneGLB({ entities: [entity] }, assets()), /incomplete/)
  const source = assets()
  source.props.add(new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), 1))
  await assert.rejects(sceneGLB({ entities: [entity] }, source), /prop instance IDs/)
})
