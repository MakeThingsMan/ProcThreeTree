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

function checkGeometryBudget(json) {
  let remaining = 128 * 1024 ** 2
  const spend = (bytes) => {
    if (!Number.isSafeInteger(bytes) || bytes < 0 || (remaining -= bytes) < 0)
      throw Error('Model exceeds the decoded geometry budget.')
  }
  for (const view of json.bufferViews ?? []) {
    spend(view.byteLength)
    const compressed = view.extensions?.EXT_meshopt_compression
    if (compressed) spend(compressed.count * compressed.byteStride)
  }
  for (const accessor of json.accessors ?? []) {
    const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 }[
      accessor.type
    ]
    if (
      !Number.isSafeInteger(accessor.count) ||
      accessor.count < 1 ||
      (accessor.sparse && !(accessor.sparse.count <= accessor.count))
    )
      throw Error('Invalid model accessor.')
    spend(
      accessor.count *
        Math.max(components * 4, json.bufferViews?.[accessor.bufferView]?.byteStride ?? 0),
    )
  }
  const meshes = json.meshes?.map((mesh) => {
    let bytes = 0
    for (const p of mesh.primitives) {
      const count = json.accessors?.[p.attributes.POSITION]?.count
      bytes += 1024 + count * (32 + 12 * (p.targets?.length ?? 0))
    }
    spend(bytes)
    return bytes
  })
  for (const node of json.nodes ?? []) {
    const mesh = json.meshes?.[node.mesh]
    spend(1024 + (mesh?.primitives.length ?? 0) * 1024)
    if (mesh && (node.weights ?? mesh.weights)?.some(Boolean)) spend(meshes[node.mesh])
  }
}

function staticGeometry(node, primitive) {
  const weights = node.morphTargetInfluences
  if (!weights?.some(Boolean)) return node.geometry
  const geometry = node.geometry.clone()
  for (const [name, targets] of Object.entries(geometry.morphAttributes)) {
    const semantic = name === 'color' ? 'COLOR_0' : name.toUpperCase()
    const base = geometry.getAttribute(name)
    if (!base) continue
    const values = new Float32Array(base.count * base.itemSize)
    for (let i = 0; i < base.count; i++)
      for (let k = 0; k < base.itemSize; k++) {
        let value = base.getComponent(i, k)
        for (let j = 0; j < targets.length; j++)
          if (weights[j] && primitive.targets[j][semantic] !== undefined && k < targets[j].itemSize)
            value += weights[j] * targets[j].getComponent(i, k)
        values[i * base.itemSize + k] = value
      }
    geometry.setAttribute(name, new T.BufferAttribute(values, base.itemSize))
  }
  geometry.morphAttributes = {}
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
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
  checkGeometryBudget(json)
  const manager = new T.LoadingManager().setURLModifier((url) => {
    if (!url.startsWith('blob:')) throw Error('Only embedded GLB resources are supported.')
    return url
  })
  const loader = new GLTFLoader(manager)
  // Each loaded scene filters parser.associations. Keep mappings for the imported scene only.
  loader.register(({ json }) => ({
    name: 'TreeGenDefaultScene',
    beforeRoot() {
      json.scenes = [json.scenes[json.scene ?? 0]]
      json.scene = 0
    },
  }))
  const { scene, parser } = await loader.parseAsync(bytes.buffer, '')
  const group = new T.Group()
  try {
    scene.updateMatrixWorld(true)
    scene.traverse((node) => {
      if (!node.isMesh || !node.morphTargetInfluences?.length) return
      const { meshes, primitives } = parser.associations.get(node)
      node.geometry = staticGeometry(node, json.meshes[meshes].primitives[primitives])
      node.morphTargetInfluences = undefined
    })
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
    // Drop unused targets only after all weighted nodes have read the shared attributes.
    for (const part of group.children) part.geometry.morphAttributes = {}
    if (!group.children.length) throw Error('No mesh found in this model.')
    group.pivot = base.clone()
    group.bounds = bounds.translate(base.negate())
    group.dispose = () => dispose(group)
    return group
  } catch (error) {
    dispose(scene)
    throw error
  }
}

export function modelInstances(world) {
  const updates = []
  const cache = new Map(),
    group = new T.Group()
  world.add(group)
  function clear() {
    updates.length = 0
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
  function draw(scene, excluded, targets) {
    clear()
    const models = new Map(scene.models.map((m) => [m.id, cache.get(m.data)]))
    const prefabs = new Map(scene.prefabs.map((p) => [p.id, models.get(p.model)]))
    const batches = new Map(),
      byEntity = new Map()
    for (const e of scene.entities) {
      const model = prefabs.get(e.prefab)
      if (!model || (e.hidden && !targets?.has(e.id)) || excluded.has(e.id)) continue
      byEntity.set(e.id, model)
      const key = JSON.stringify([e.prefab, e.materialId, targets?.has(e.id)])
      if (!batches.has(key)) batches.set(key, [])
      batches.get(key).push(e)
    }
    for (const entities of batches.values())
      batch(byEntity.get(entities[0].id), entities, targets?.has(entities[0].id))
    return byEntity
  }
  function batch(model, entities, animated) {
    const matrix = new T.Matrix4(),
      scale = new T.Vector3(),
      rotation = new T.Euler()
    for (const part of model.children) {
      const mesh = new T.InstancedMesh(part.geometry, part.material, entities.length)
      if (part.name === 'leaf' && entities.some(e => e.tint)) {
        const color = new T.Color()
        for (const [i, e] of entities.entries()) mesh.setColorAt(i, color.fromArray(e.tint ?? [1,1,1]))
      }
      mesh.customDepthMaterial = part.customDepthMaterial
      mesh.customDistanceMaterial = part.customDistanceMaterial
      mesh.userData.entityIds = entities.map((e) => e.id)
      // Three chooses face winding per draw, not per instance.
      const mirror = part.matrix.determinant() < 0 && new T.Matrix4().makeScale(-1, 1, 1)
      if (mirror) mesh.scale.x = -1
      mesh.castShadow = mesh.receiveShadow = true
      function sync() {
        for (const [i, e] of entities.entries()) {
          matrix
            .makeRotationFromEuler(rotation.set(...e.rotation))
            .scale(e.hidden ? scale.setScalar(0) : scale.fromArray(e.scale))
            .setPosition(...e.position)
            .multiply(part.matrix)
          if (mirror) matrix.premultiply(mirror)
          mesh.setMatrixAt(i, matrix)
        }
        mesh.instanceMatrix.needsUpdate = true
        mesh.boundingSphere = null
      }
      sync()
      if (animated) updates.push(sync)
      group.add(mesh)
    }
  }
  return { clear, retain, draw, batch, load, group, sync: () => updates.forEach((update) => update()) }
}
