import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export function encodeModel(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary)
}

function dispose(root) {
  const textures = new Set()
  root.traverse((part) => {
    part.geometry?.dispose()
    for (const material of [part.material].flat()) {
      if (!material) continue
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value)
      material.dispose()
    }
  })
  for (const texture of textures) {
    texture.image?.close?.()
    texture.dispose()
  }
}

export async function loadModel(data) {
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  const header = new DataView(bytes.buffer)
  if (
    bytes.length < 20 ||
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== bytes.length
  )
    throw Error('Expected a binary glTF 2.0 model.')
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + header.getUint32(12, true))))
  if (
    json.animations?.length ||
    json.skins?.length ||
    json.nodes?.some((n) => n.extensions?.EXT_mesh_gpu_instancing)
  )
    throw Error('Export a static mesh without animations, rigs or nested instances.')
  if ([...(json.buffers ?? []), ...(json.images ?? [])].some((v) => v.uri !== undefined))
    throw Error('Embed buffers and images in the GLB.')
  const manager = new T.LoadingManager().setURLModifier((url) => {
    if (!url.startsWith('blob:')) throw Error('Only embedded GLB resources are supported.')
    return url
  })
  const { scene } = await new GLTFLoader(manager).parseAsync(bytes.buffer, '')
  const group = new T.Group()
  try {
    scene.updateMatrixWorld(true)
    const bounds = new T.Box3().setFromObject(scene, true)
    const size = bounds.getSize(new T.Vector3())
    if (!(size.length() > 0 && size.length() < 16384)) throw Error('Invalid model bounds.')
    const base = bounds.getCenter(new T.Vector3())
    base.y = bounds.min.y
    scene.traverse((node) => {
      if (!node.isMesh) return
      const part = new T.Mesh(node.geometry, node.material)
      part.matrix.makeTranslation(-base.x, -base.y, -base.z).multiply(node.matrixWorld)
      part.matrixAutoUpdate = false
      part.castShadow = part.receiveShadow = true
      group.add(part)
    })
    if (!group.children.length) throw Error('No mesh found in this model.')
    group.bounds = bounds.translate(base.negate())
    group.dispose = () => dispose(scene)
    return group
  } catch (error) {
    dispose(scene)
    throw error
  }
}

export function modelInstances(world) {
  const cache = new Map(),
    group = new T.Group()
  world.add(group)
  function clear() {
    for (const mesh of group.children) mesh.dispose()
    group.clear()
  }
  function retain(models) {
    const keep = new Set(models.map((m) => m.data))
    for (const [data, model] of cache)
      if (!keep.has(data)) {
        model.dispose()
        cache.delete(data)
      }
  }
  async function load(data) {
    if (!cache.has(data)) {
      const model = await loadModel(data)
      if (cache.has(data)) model.dispose()
      else cache.set(data, model)
    }
    return cache.get(data)
  }
  function draw(scene, excluded) {
    clear()
    const models = new Map(scene.models.map((m) => [m.id, cache.get(m.data)]))
    const prefabs = new Map(scene.prefabs.map((p) => [p.id, models.get(p.model)]))
    const batches = new Map(),
      byEntity = new Map()
    for (const e of scene.entities) {
      const model = prefabs.get(e.prefab)
      if (!model || e.hidden || excluded.has(e.id)) continue
      byEntity.set(e.id, model)
      if (!batches.has(model)) batches.set(model, [])
      batches.get(model).push(e)
    }
    const matrix = new T.Matrix4(),
      scale = new T.Vector3(),
      rotation = new T.Euler()
    for (const [model, entities] of batches)
      for (const part of model.children) {
        const mesh = new T.InstancedMesh(part.geometry, part.material, entities.length)
        mesh.castShadow = mesh.receiveShadow = true
        for (const [i, e] of entities.entries()) {
          matrix
            .makeRotationFromEuler(rotation.set(...e.rotation))
            .scale(scale.fromArray(e.scale))
            .setPosition(...e.position)
            .multiply(part.matrix)
          mesh.setMatrixAt(i, matrix)
        }
        group.add(mesh)
      }
    return byEntity
  }
  return { clear, retain, draw, load }
}
