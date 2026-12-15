// Also copied verbatim into the ZIP by Vite's ?raw import. Keep this module
// independent of the Studio and resolve Three through the player's import map.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export function readTargets(scene) {
  const targets = new Map()
  for (const item of [...scene.entities, ...(scene.objects ?? [])]) {
    if (typeof item.id !== 'string' || !/^[\w-]{1,80}$/.test(item.id) || targets.has(item.id))
      throw Error('Invalid or duplicate player target ID.')
    for (const value of [item.position, item.rotation, item.scale]) {
      if (!Array.isArray(value) || value.length !== 3 || !Array.from(value).every(Number.isFinite))
        throw Error('Invalid player transform for ' + item.id)
    }
    if (item.hidden !== undefined && typeof item.hidden !== 'boolean')
      throw Error('Invalid visibility for ' + item.id)
    targets.set(item.id, item)
  }
  return targets
}

// All parts of a tree or multi-mesh prop share a single logical transform.
// Remember the last pose to avoid uploading unchanged instance buffers every frame.
export function bindPlayer(root, scene) {
  const targets = readTargets(scene)
  const instances = new Map()
  const objects = new Map()
  let editor
  root.traverse((node) => {
    if (node.isCamera && node.userData.editorView) editor = node
    const { entityId, entityIds, initialIntensity } = node.userData
    if (entityId !== undefined) {
      if (!targets.has(entityId)) throw Error('Unknown object ' + entityId)
      if (node.isLight && initialIntensity !== undefined) node.intensity = initialIntensity
      objects.set(entityId, node)
    }
    if (!entityIds) return
    // GLTFLoader returns a Group for geometries with several primitives.
    node.traverse((mesh) => {
      if (!mesh.isInstancedMesh) return
      if (!Array.isArray(entityIds) || mesh.count !== entityIds.length)
        throw Error('Invalid player instance count.')
      mesh.scale.setScalar(1)
      for (const [i, id] of entityIds.entries()) {
        if (!targets.has(id)) throw Error('Unknown instance ' + id)
        if (!instances.has(id)) instances.set(id, { parts: [], pose: new T.Object3D() })
        instances.get(id).parts.push({ mesh, i })
      }
    })
  })
  if (!editor) throw Error('Missing editor camera.')
  for (const id of targets.keys())
    if (!objects.has(id) && !instances.has(id)) throw Error('Missing geometry for ' + id)

  function sync() {
    const { sun = 2.9, shadows: sunShadows = true } = scene.environment ?? {}
    let usesCasters = sunShadows && sun > 0
    let lights = 0,
      shadows = 0,
      lightingChanged = false
    for (const [id, node] of objects) {
      const item = targets.get(id)
      const visible = !item.hidden && (!node.isLight || ++lights <= 16)
      if (node.isLight) {
        if (
          node.visible !== visible ||
          !same(node.position, item.position) ||
          !same(node.rotation, item.rotation)
        )
          lightingChanged = true
        node.castShadow =
          visible && !!item.light?.shadows && scene.quality?.shadows !== 0 && ++shadows <= 4
        if (node.castShadow && node.intensity > 0) usesCasters = true
      }
      node.visible = visible
      node.position.fromArray(item.position)
      node.rotation.set(...item.rotation)
      if (!node.isCamera && !node.isLight) node.scale.fromArray(item.scale)
    }
    for (const [id, batch] of instances) {
      const { pose, parts } = batch
      const { position, rotation, scale, hidden } = targets.get(id)
      if (
        batch.initialized &&
        pose.visible === !hidden &&
        same(pose.position, position) &&
        same(pose.rotation, rotation) &&
        (hidden || same(pose.scale, scale))
      )
        continue
      if (batch.initialized && usesCasters) lightingChanged = true
      batch.initialized = true
      pose.visible = !hidden
      pose.position.fromArray(position)
      pose.rotation.set(...rotation)
      if (hidden) pose.scale.setScalar(0)
      else pose.scale.fromArray(scale)
      pose.updateMatrix()
      for (const { mesh, i } of parts) {
        mesh.setMatrixAt(i, pose.matrix)
        mesh.instanceMatrix.needsUpdate = true
        mesh.boundingSphere = mesh.boundingBox = null
      }
    }
    return lightingChanged
  }
  sync()
  return {
    get camera() {
      const active = objects.get(scene.cameraId)
      return active?.isCamera && active.visible ? active : editor
    },
    sync,
    objects,
  }
}

function same(vector, xyz) {
  return vector.x === xyz[0] && vector.y === xyz[1] && vector.z === xyz[2]
}

function environment(world, scene, objects, renderer) {
  const { fogColor = '#b6cfe2', fog = true, density = 0.003 } = scene.lighting ?? {}
  const { sun = 2.9, sky = 2.15, azimuth = -53, shadows = true } = scene.environment ?? {}
  const size = Math.min(4096, scene.quality?.shadows ?? 2048)
  const extent = scene.terrain.size * 0.55
  const angle = T.MathUtils.degToRad(azimuth)
  world.background = new T.Color(fogColor)
  if (fog) world.fog = new T.FogExp2(fogColor, density)
  const light = new T.DirectionalLight(0xfff3d7, sun)
  light.position.set(50 * Math.sin(angle), 85, 50 * Math.cos(angle))
  light.castShadow = shadows
  light.shadow.mapSize.setScalar(size)
  light.shadow.normalBias = 0.05
  light.shadow.bias = -0.0003
  Object.assign(light.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent })
  light.shadow.camera.updateProjectionMatrix()
  world.add(light, new T.HemisphereLight(0xf2f7ff, 0x647755, sky))
  for (const item of scene.objects ?? []) {
    const node = objects.get(item.id)
    if (!node?.isLight || !item.light?.shadows) continue
    node.shadow.mapSize.setScalar(Math.min(size, item.light.shadowSize ?? 512))
    node.shadow.bias = item.light.bias ?? -0.0003
    node.shadow.normalBias = item.light.normalBias ?? 0.03
    const span = item.light.shadowExtent ?? 40
    Object.assign(
      node.shadow.camera,
      node.isDirectionalLight
        ? { left: -span, right: span, top: span, bottom: -span, near: -span, far: span * 2 }
        : { near: 0.05, far: item.light.range ?? 20 },
    )
    node.shadow.camera.updateProjectionMatrix()
  }
  renderer.shadowMap.enabled = size > 0
}

export default async function play(createRuntime, reportError, effects) {
  const [gltf, response] = await Promise.all([
    new GLTFLoader().loadAsync('./scene.glb'),
    fetch('./scene.json'),
  ])
  if (!response.ok) throw Error('Cannot read scene.json')
  const scene = await response.json()
  const player = bindPlayer(gltf.scene, scene)
  const world = new T.Scene()
  const wind = []
  let lighting
  gltf.scene.traverse((node) => {
    if (node.userData.bakedTerrain && scene.lighting.bake) {
      lighting = effects.terrainPass(scene.lighting.bake, scene.terrain.size)
      lighting.apply(node)
    }
    if (!node.isMesh) return
    if (node.userData.treeHeight && scene.objects.some((o) => o.wind))
      wind.push(effects.attachTreeWind(node, { height: node.userData.treeHeight }))
    node.castShadow = !node.userData.terrain
    node.receiveShadow = true
  })
  world.add(gltf.scene)
  const renderer = new T.WebGLRenderer({ antialias: true })
  environment(world, scene, player.objects, renderer)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  document.body.append(renderer.domElement)
  function resize() {
    const aspect = innerWidth / Math.max(innerHeight, 1)
    gltf.scene.traverse((camera) => {
      if (!camera.isCamera) return
      if (camera.isOrthographicCamera) {
        camera.right = camera.top * aspect
        camera.left = -camera.right
      } else camera.aspect = aspect
      camera.updateProjectionMatrix()
    })
    renderer.setSize(innerWidth, innerHeight)
  }
  resize()
  window.addEventListener('resize', resize)
  const runtime = createRuntime(scene)
  let previous,
    elapsed = 0
  function stop() {
    renderer.setAnimationLoop(null)
    window.removeEventListener('resize', resize)
    runtime.dispose?.()
    lighting?.dispose()
    for (const controller of wind) controller.dispose()
  }
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) stop()
  })
  renderer.setAnimationLoop((now) => {
    try {
      const delta = Math.min((now - (previous ?? now)) / 1000, 0.1)
      elapsed += delta
      previous = now
      runtime.tick(elapsed, delta)
      if (player.sync() && lighting) {
        lighting.dispose()
        lighting = null
      }
      if (wind.length) {
        const fields = effects.windFields(scene.objects)
        for (const controller of wind) controller.update(elapsed, fields.length ? 1 : 0, { fields })
      }
      renderer.render(world, player.camera)
    } catch (error) {
      stop()
      reportError(error)
    }
  })
}
