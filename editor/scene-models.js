import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import { unpackGLB } from './scene-pack.js'
import { sceneAnimations } from './scene-component-data.js'
import { windShader, windShadows, windUniforms } from '../src/wind.js'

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
    part.skeleton?.dispose()
    for (const material of [part.material, part.customDepthMaterial, part.customDistanceMaterial].flat()) {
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
    if (node.skin !== undefined) {
      const joints = json.skins?.[node.skin]?.joints
      if (!joints?.length || joints.length > 2048) throw Error('Invalid model skeleton.')
      spend(joints.length * 256 + meshes[node.mesh])
    } else if (
      mesh &&
      ((node.weights ?? mesh.weights)?.some(Boolean) ||
        (json.animations?.length && mesh.primitives.some((p) => p.targets?.length)))
    )
      spend(meshes[node.mesh])
  }
  if (json.animations?.length > 256) throw Error('Maximum 256 animation clips per model.')
  for (const animation of json.animations ?? []) {
    for (const { sampler, target } of animation.channels) {
      const { input, output } = animation.samplers[sampler]
      const frames = json.accessors[input]
      const values = json.accessors[output]
      if (
        !['translation', 'rotation', 'scale', 'weights'].includes(target.path) ||
        !json.nodes[target.node] ||
        frames.type !== 'SCALAR' ||
        frames.componentType !== 5126
      )
        throw Error('Unsupported animation track.')
      spend(2048 + frames.count * 4 + values.count * 16)
    }
  }
}

// A rest-pose proxy keeps ordinary editing, batching and static export inexpensive.
function restGeometry(node, primitive, preserve) {
  let geometry = staticGeometry(node, primitive)
  if (geometry === node.geometry && (node.isSkinnedMesh || (preserve && node.morphTargetInfluences)))
    geometry = geometry.clone()
  if (!node.isSkinnedMesh) return geometry
  for (const name of ['position', 'normal', 'tangent']) {
    const attr = geometry.getAttribute(name)
    if (!attr) continue
    const values = new T.BufferAttribute(new Float32Array(attr.count * attr.itemSize), attr.itemSize)
    const v = new T.Vector4()
    for (let i = 0; i < attr.count; i++) {
      v.set(attr.getX(i), attr.getY(i), attr.getZ(i), name === 'position' ? 1 : 0)
      node.applyBoneTransform(i, v)
      if (name !== 'position') v.normalize()
      values.setXYZ(i, v.x, v.y, v.z)
      if (name === 'tangent') values.setW(i, attr.getW(i))
    }
    geometry.setAttribute(name, values)
  }
  geometry.deleteAttribute('skinIndex')
  geometry.deleteAttribute('skinWeight')
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

function describeModel(scene, parser, clips) {
  const skins = new Set(),
    joints = [],
    nodes = new Set()
  scene.traverse((node) => {
    nodes.add(node)
    if (node.isSkinnedMesh)
      skins.add(parser.json.nodes[parser.associations.get(node).nodes]?.skin ?? node.skeleton)
    if (!node.isBone) return
    let depth = 0
    for (let p = node.parent; p; p = p.parent) if (p.isBone) depth++
    joints.push({ name: node.userData.name || node.name || `Bone ${joints.length + 1}`, depth })
  })
  scene.traverse((node) => {
    if (node.isSkinnedMesh && node.skeleton.bones.some((b) => !nodes.has(b)))
      throw Error('Include all joints in the default GLB scene.')
  })
  for (const clip of clips) {
    if (
      !clip.tracks.length ||
      !clip.validate() ||
      !Number.isFinite(clip.duration) ||
      clip.tracks.some(
        (track) => !track.times.every(Number.isFinite) || !track.values.every(Number.isFinite),
      )
    )
      throw Error('Invalid animation clip.')
  }
  return { rigs: skins.size, joints, clips, nodeCount: nodes.size }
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

// GLTFLoader marks skinning per mesh definition, while glTF assigns it per node.
function separateSkins({ nodes = [], meshes }) {
  const rigid = new Set(nodes.filter((n) => n.skin === undefined).map((n) => n.mesh))
  const skinned = new Map()
  for (const node of nodes) {
    if (node.skin === undefined || !rigid.has(node.mesh)) continue
    if (!skinned.has(node.mesh)) skinned.set(node.mesh, meshes.push({ ...meshes[node.mesh] }) - 1)
    node.mesh = skinned.get(node.mesh)
  }
}

export async function loadModel(data) {
  let bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  const header = new DataView(bytes.buffer)
  if (
    bytes.length < 20 ||
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== bytes.length
  )
    throw Error('Expected a binary glTF 2.0 model.')
  bytes = await unpackGLB(bytes)
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + new DataView(bytes.buffer).getUint32(12, true))))
  if (json.nodes?.some((n) => n.extensions?.EXT_mesh_gpu_instancing))
    throw Error('Export a GLB without nested instances.')
  if ([...(json.buffers ?? []), ...(json.images ?? [])].some((v) => v.uri !== undefined))
    throw Error('Embed buffers and images in the GLB.')
  checkGeometryBudget(json)
  const manager = new T.LoadingManager().setURLModifier((url) => {
    if (!url.startsWith('blob:')) throw Error('Only embedded GLB resources are supported.')
    return url
  })
  const loader = new GLTFLoader(manager)
  // Each loaded scene filters parser.associations. Keep mappings for the imported scene only.
  loader.register((parser) => {
    separateSkins(parser.json)
    return {
      name: 'TreeGenDefaultScene',
      createNodeMesh(index) {
        // Shared groups clone the part names. Mixers bind morph tracks by those names.
        return parser.createNodeMesh(index)?.then((node) => {
          if (node.isGroup)
            for (const part of node.children)
              if (part.morphTargetInfluences) part.name = parser.createUniqueName(`Morph_${index}`)
          return node
        })
      },
      beforeRoot() {
        const { json } = parser
        json.animations = sceneAnimations(json)
        json.scenes = [json.scenes[json.scene ?? 0]]
        json.scene = 0
        // Unnamed animation targets otherwise bind by UUID, which changes on clone.
        for (const animation of json.animations)
          for (const { target } of animation.channels) {
            const node = json.nodes[target.node]
            if (!node.name) node.name = 'Node_' + target.node
          }
      },
    }
  })
  const { scene, parser, animations } = await loader.parseAsync(bytes.buffer, '')
  animations.forEach((clip, i) => {
    clip.sourceIndex = parser.json.animations[i].sourceIndex
    // A channel outside this scene can still set the loop boundary for the whole clip.
    const original = json.animations[clip.sourceIndex]
    if (original.channels.length !== parser.json.animations[i].channels.length)
      for (const { sampler } of original.channels) {
        const end = json.accessors[original.samplers[sampler].input].max?.[0]
        if (Number.isFinite(end)) clip.duration = Math.max(clip.duration, end)
      }
  })
  const group = new T.Group()
  try {
    scene.updateMatrixWorld(true)
    Object.assign(group, describeModel(scene, parser, animations))
    const bounds = new T.Box3()
    scene.traverse((node) => {
      if (!node.isMesh) return
      const { meshes, primitives } = parser.associations.get(node)
      const geometry = restGeometry(
        node,
        parser.json.meshes[meshes].primitives[primitives],
        animations.length,
      )
      const part = new T.Mesh(geometry, node.material)
      part.matrix.copy(node.matrixWorld)
      part.matrixAutoUpdate = false
      part.castShadow = part.receiveShadow = true
      group.add(part)
    })
    if (!group.children.length) throw Error('No mesh found in this model.')
    for (const part of group.children) {
      part.geometry.morphAttributes = {}
      part.morphTargetInfluences = undefined
    }
    group.updateMatrixWorld(true)
    bounds.setFromObject(group, true)
    const size = bounds.getSize(new T.Vector3())
    if (!(size.length() > 0 && size.length() < 16384)) throw Error('Invalid model bounds.')
    const base = bounds.getCenter(new T.Vector3())
    base.y = bounds.min.y
    const offset = new T.Matrix4().makeTranslation(-base.x, -base.y, -base.z)
    for (const part of group.children) part.matrix.premultiply(offset)
    group.updateMatrixWorld(true)
    if (animations.length) group.source = scene
    group.pivot = base.clone()
    group.bounds = bounds.translate(base.negate())
    group.dispose = () => {
      if (group.source)
        group.source.traverse((node) => {
          node.geometry?.dispose()
          node.skeleton?.dispose()
        })
      dispose(group)
    }
    return group
  } catch (error) {
    dispose(scene)
    throw error
  }
}

export function modelInstances(world) {
  const updates = [],
    breeze = windUniforms()
  // Hanging plants sway in Play. Their strands move from the top down.
  function hang(part) {
    if (!part.geometry.attributes._hang) return
    const install = (material) =>
      windShader(material, breeze, { value: 1 }, part.geometry.attributes._wind ? '_wind' : '', 'hang')
    install(part.material)
    windShadows(part, install)
  }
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
      else {
        model.children.forEach(hang)
        cache.set(data, model)
      }
    }
    return cache.get(data)
  }
  function forPrefab(scene, prefabId) {
    const id = scene.prefabs.find((p) => p.id === prefabId)?.model
    if (id) return cache.get(scene.models.find((m) => m.id === id)?.data)
  }
  function animate(model, item) {
    const settings = item.components.animator
    const root = new T.Group()
    const source = cloneSkeleton(model.source)
    const offset = new T.Group()
    offset.position.copy(model.pivot).negate()
    root.add(offset.add(source))
    source.traverse((node) => {
      if (node.isLight || node.isCamera || node.isLine || node.isPoints) node.layers.disableAll()
      if (!node.isMesh) return
      node.userData = { entityIds: [item.id] }
      node.castShadow = node.receiveShadow = true
      if (node.isSkinnedMesh) node.frustumCulled = false
    })
    const mixer = new T.AnimationMixer(source)
    const action = mixer.clipAction(model.clips[settings.clip])
    if (!settings.loop) {
      action.setLoop(T.LoopOnce, 1)
      action.clampWhenFinished = true
    }
    action.timeScale = settings.speed
    action.play()
    function sync(delta = 0) {
      root.visible = !item.hidden
      root.position.fromArray(item.position)
      root.rotation.set(...item.rotation)
      root.scale.fromArray(item.scale)
      mixer.update(delta)
    }
    root.dispose = () => {
      mixer.stopAllAction()
      mixer.uncacheRoot(source)
      source.traverse((node) => node.skeleton?.dispose())
    }
    sync()
    updates.push(sync)
    group.add(root)
  }
  function draw(scene, excluded, targets) {
    clear()
    const models = new Map(scene.models.map((m) => [m.id, cache.get(m.data)]))
    const prefabs = new Map(scene.prefabs.map((p) => [p.id, models.get(p.model)]))
    const batches = new Map(),
      byEntity = new Map()
    let budget = 100000
    const animated = []
    for (const e of scene.entities) {
      const model = prefabs.get(e.prefab)
      if (!model || (e.hidden && !targets?.has(e.id)) || excluded.has(e.id)) continue
      byEntity.set(e.id, model)
      if (targets && e.components?.animator?.enabled) {
        const clip = model.clips[e.components.animator.clip]
        if (!clip) throw Error('Missing animation clip for ' + e.id)
        budget -= model.nodeCount + clip.tracks.length
        if (budget < 0) throw Error('Too many animated objects. Disable some Animator components.')
        animated.push([model, e])
        continue
      }
      const key = JSON.stringify([e.prefab, e.materialId, targets?.has(e.id)])
      if (!batches.has(key)) batches.set(key, [])
      batches.get(key).push(e)
    }
    for (const [model, item] of animated) animate(model, item)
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
  return {
    clear,
    retain,
    draw,
    batch,
    load,
    group,
    forPrefab,
    updateWind: breeze.update,
    sync: (delta) => updates.forEach((update) => update(delta)),
  }
}
