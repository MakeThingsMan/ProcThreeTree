import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import { shadeMaps } from '../src/shader/bake.js'
import { passEnabled } from '../src/shader/schema.js'

// A static model has no tree part labels. Prefer the opaque surface, falling back
// to the foliage pass for leaf-only graphs or when the artist mutes bark.
export function surfaceStage(graph) {
  return ['bark', 'leaf'].find((stage) => {
    const output = graph[stage].find((node) => node.type === 'surface')
    return passEnabled(graph, stage) && Object.keys(output.inputs).length
  })
}

function pixels(texture, n) {
  const image = texture?.image
  if (!image) return null
  if (texture.isDataTexture) {
    const { data, width, height } = image
    const bytes = new Uint8ClampedArray(n * n * 4)
    for (let y = 0, j = 0; y < n; y++) {
      const row = Math.floor(((y + 0.5) * height) / n) * width
      for (let x = 0; x < n; x++, j += 4) {
        const i = 4 * (row + Math.floor(((x + 0.5) * width) / n))
        for (let k = 0; k < 4; k++) bytes[j + k] = data[i + k]
      }
    }
    return bytes
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0, n, n)
  return context.getImageData(0, 0, n, n).data
}

function sourceMaps(source, n) {
  const length = 4 * n * n
  const albedo = pixels(source.map, n) ?? new Uint8ClampedArray(length).fill(255)
  const normal = pixels(source.normalMap, n) ?? new Uint8ClampedArray(length)
  const orm = new Uint8ClampedArray(length)
  const rough = pixels(source.roughnessMap, n)
  const metal = source.metalnessMap === source.roughnessMap ? rough : pixels(source.metalnessMap, n)
  const ao = pixels(source.aoMap, n)
  const color = source.color.clone().convertLinearToSRGB()
  const tinted = source.map && !source.color.equals(new Color(0xffffff))
  for (let i = 0; i < length; i += 4) {
    // GLB baseColorFactor is linear, but Shader Graph samples sRGB artwork.
    if (tinted) {
      color.setRGB(albedo[i] / 255, albedo[i + 1] / 255, albedo[i + 2] / 255, SRGBColorSpace)
      color.multiply(source.color).convertLinearToSRGB()
    }
    if (tinted || !source.map) {
      albedo[i] = color.r * 255
      albedo[i + 1] = color.g * 255
      albedo[i + 2] = color.b * 255
    }
    if (!source.normalMap) {
      normal[i] = normal[i + 1] = 128
      normal[i + 2] = normal[i + 3] = 255
    }
    orm[i] = ao?.[i] ?? 255
    orm[i + 1] = (rough?.[i + 1] ?? 255) * (source.roughness ?? 1)
    orm[i + 2] = (metal?.[i + 2] ?? 255) * (source.metalness ?? 0)
    orm[i + 3] = 128
  }
  return { albedo, normal, orm, n }
}

function texture(bytes, n, reference) {
  const map = new DataTexture(new Uint8Array(bytes.buffer), n, n)
  map.wrapS = reference?.wrapS ?? RepeatWrapping
  map.wrapT = reference?.wrapT ?? RepeatWrapping
  if (reference) {
    map.channel = reference.channel
    map.flipY = reference.flipY
    map.rotation = reference.rotation
    map.offset.copy(reference.offset)
    map.repeat.copy(reference.repeat)
    map.center.copy(reference.center)
  }
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

export function bakeMaterial({ name, graph }, source) {
  const stage = surfaceStage(graph)
  const unlit = graph.output?.unlit
  if (!stage && !unlit) return source
  const material = unlit
    ? new MeshBasicMaterial({
        color: source.color,
        map: source.map,
        side: source.side,
        vertexColors: source.vertexColors,
        opacity: source.opacity,
        transparent: source.transparent,
        alphaTest: source.alphaTest,
        alphaMap: source.alphaMap,
        depthWrite: source.depthWrite,
        toneMapped: false,
      })
    : source.clone()
  material.name = name
  if (!stage) return material

  // Match the forest's bounded map budget. Only replace connected output channels.
  const n = Math.min(graph.output?.[stage + 'Size'] || 256, 256)
  const maps = sourceMaps(source, n)
  shadeMaps(graph, stage, maps)
  const { inputs } = graph[stage].find((node) => node.type === 'surface')
  const owned = []
  if (inputs.albedo || inputs.opacity) {
    material.map = texture(maps.albedo, n, source.map)
    owned.push(material.map)
    material.map.colorSpace = SRGBColorSpace
    material.color.set(0xffffff)
    if (inputs.opacity && !material.alphaTest) material.transparent = true
  }
  if (material.isMeshStandardMaterial) {
    if (inputs.normal || inputs.relief) {
      material.normalMap = texture(maps.normal, n, source.normalMap ?? source.map)
      owned.push(material.normalMap)
    }
    if (inputs.roughness || inputs.metallic || inputs.ao) {
      const reference = source.roughnessMap ?? source.metalnessMap ?? source.aoMap ?? source.map
      const orm = texture(maps.orm, n, reference)
      owned.push(orm)
      if (inputs.roughness) {
        material.roughness = 1
        material.roughnessMap = orm
      }
      if (inputs.metallic) {
        material.metalness = 1
        material.metalnessMap = orm
      }
      if (inputs.ao) {
        material.aoMapIntensity = 1
        material.aoMap = orm
      }
    }
  }
  material.addEventListener('dispose', () => owned.forEach((map) => map.dispose()))
  return material
}

// Instanced meshes share the imported model's source materials. Replace only
// batch references, and reuse bakes across transform edits and instance rebuilds.
export function modelMaterials(ctx) {
  const cache = new Map()
  const assigned = new Map()

  function restore() {
    for (const [mesh, original] of assigned) mesh.material = original
    assigned.clear()
  }
  function trim(used) {
    for (const [key, entry] of cache) {
      if (used.has(entry)) continue
      if (entry.material !== entry.source) entry.material.dispose()
      cache.delete(key)
    }
  }
  function apply() {
    restore()
    const scene = ctx.current()
    const props = ctx.props()
    const used = new Set()
    if (!scene.materials?.length || !props.children.length) return trim(used)
    const assets = new Map(scene.materials.map((item) => [item.id, item]))
    const links = new Map()
    for (const e of scene.entities) if (e.materialId) links.set(e.id, assets.get(e.materialId))
    props.traverse((mesh) => {
      const ids = mesh.userData.entityIds
      if (!mesh.isMesh || !ids?.length) return
      const asset = links.get(ids[0])
      if (!asset || !ids.every((id) => links.get(id) === asset)) return
      const replace = (source) => {
        const key = source.uuid + ':' + asset.id
        let entry = cache.get(key)
        if (entry?.asset !== asset) {
          if (entry && entry.material !== source) entry.material.dispose()
          let material = source
          try {
            material = bakeMaterial(asset, source)
          } catch (error) {
            ctx.notify('Could not bake ' + asset.name + ': ' + error.message)
          }
          entry = { asset, source, material }
          cache.set(key, entry)
        }
        used.add(entry)
        return entry.material
      }
      assigned.set(mesh, mesh.material)
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(replace) : replace(mesh.material)
    })
    trim(used)
  }
  return {
    apply,
    clear() {
      restore()
      trim(new Set())
    },
  }
}
