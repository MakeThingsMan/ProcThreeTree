import * as T from 'three'

const maxResolution = 513

// Each texel contains three positive, finite IEEE half floats in little endian.
// Six bytes per texel also keeps the base64 length exact (no padding).
function encode(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary)
}

function decode({ data, resolution }, rgba) {
  const binary = atob(data)
  for (let i = 0; i < resolution ** 2; i++) {
    for (let c = 0; c < 3; c++) {
      const offset = i * 6 + c * 2
      const channel = binary.charCodeAt(offset) | (binary.charCodeAt(offset + 1) << 8)
      if (channel > 0x7bff) throw Error('Invalid terrain irradiance.')
      if (rgba) rgba[i * 4 + c] = channel
    }
    if (rgba) rgba[i * 4 + 3] = 0x3c00
  }
}

export function readBake(value) {
  if (value == null) return null
  const { version, signature, resolution, data } = value
  if (
    version !== 1 ||
    typeof signature !== 'string' ||
    !/^[0-9a-f]{8}$/.test(signature) ||
    !Number.isInteger(resolution) ||
    resolution < 2 ||
    resolution > maxResolution ||
    typeof data !== 'string' ||
    data.length !== resolution ** 2 * 8 ||
    /[^A-Za-z0-9+/]/.test(data)
  )
    throw Error('Invalid terrain lightmap.')
  decode(value)
  return { version, signature, resolution, data }
}

// Hash the actual inputs, including the final model bounds after asynchronous loads.
// Albedo, fog and real-time shadow-map quality do not affect diffuse irradiance.
function signature({ size, heights, sky, lights, boxes }) {
  let hash = 2166136261
  for (const byte of new Uint8Array(heights.buffer)) hash = Math.imul(hash ^ byte, 16777619)
  const text = JSON.stringify([size, sky, lights, boxes])
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(16).padStart(8, '0')
}

// Color.toJSON quantizes/clamps HDR channels, so keep radiance in linear vectors.
const radiance = (light, color = light.color) =>
  new T.Vector3().setFromColor(color).multiplyScalar(light.intensity)

function source(light) {
  const result = { color: radiance(light), shadow: light.castShadow }
  if (light.target) result.direction = light.position.clone().sub(light.target.position).normalize()
  if (!light.isDirectionalLight) {
    result.position = light.position.clone()
    result.range = light.distance
    if (light.isSpotLight) {
      result.outer = Math.cos(light.angle)
      result.inner = Math.cos(light.angle * (1 - light.penumbra))
    }
  }
  return result
}

export function captureBake(ctx, customLights) {
  const { terrain, entities } = ctx.current()
  const { ambient, sun } = ctx
  const lights = [sun, ...customLights].filter((l) => l.visible && l.intensity > 0).map(source)
  const sky = {
    top: radiance(ambient),
    bottom: radiance(ambient, ambient.groundColor),
    up: ambient.position.clone().normalize(),
  }
  const boxes = []
  if (lights.some((light) => light.shadow)) {
    for (const entity of entities) {
      if (entity.hidden) continue
      const box = ctx.bounds(entity)
      if (!box.isEmpty()) boxes.push(box.clone())
    }
  }
  const input = { size: terrain.size, heights: new Float64Array(terrain.heights), sky, lights, boxes }
  return { ...input, signature: signature(input) }
}

// Median-split the proxy boxes so each shadow ray can skip entire stands of trees.
function buildTree(boxes) {
  if (!boxes.length) return null
  const bounds = new T.Box3()
  for (const box of boxes) bounds.union(box)
  if (boxes.length <= 6) return { bounds, boxes }
  const size = bounds.getSize(new T.Vector3())
  const axis = size.x > size.z ? 'x' : 'z'
  const center = (box) => box.min[axis] + box.max[axis]
  boxes.sort((a, b) => center(a) - center(b))
  const mid = boxes.length >> 1
  return { bounds, left: buildTree(boxes.slice(0, mid)), right: buildTree(boxes.slice(mid)) }
}

function blocked(node, ray, distance, hit) {
  if (!ray.intersectsBox(node.bounds)) return false
  if (!node.boxes)
    return blocked(node.left, ray, distance, hit) || blocked(node.right, ray, distance, hit)
  for (const box of node.boxes) {
    if (
      box.containsPoint(ray.origin) ||
      (ray.intersectBox(box, hit) && hit.distanceToSquared(ray.origin) < distance * distance)
    )
      return true
  }
  return false
}

// Same diagonal as PlaneGeometry's indexed triangles. Sample the global grid so
// neighboring tiles agree even where a vertex is duplicated at a tile boundary.
function sample(input, x, z, point, normal) {
  const { size, heights } = input
  const n = Math.sqrt(heights.length)
  const step = size / (n - 1)
  const u = x * (n - 1),
    v = z * (n - 1)
  const col = Math.min(n - 2, Math.floor(u)),
    row = Math.min(n - 2, Math.floor(v))
  const i = row * n + col
  const a = heights[i],
    b = heights[i + 1],
    c = heights[i + n],
    d = heights[i + n + 1]
  const fx = u - col,
    fz = v - row
  const y = fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz)
  point.set((x - 0.5) * size, y, (z - 0.5) * size)
  normal.set(T.MathUtils.lerp(a - b, c - d, fz), step, T.MathUtils.lerp(a - c, b - d, fx)).normalize()
}

function direct(light, normal, ray, blockers, hit) {
  let strength = 1,
    distance = Infinity
  if (light.position) {
    ray.direction.subVectors(light.position, ray.origin)
    distance = ray.direction.length()
    if (!distance || distance >= light.range) return 0
    ray.direction.divideScalar(distance)
    strength = (1 - (distance / light.range) ** 4) ** 2 / Math.max(distance ** 2, 0.01)
    if (light.direction) {
      const cosine = ray.direction.dot(light.direction)
      if (cosine <= light.outer) return 0
      strength *= T.MathUtils.smoothstep(cosine, light.outer, light.inner)
    }
  } else ray.direction.copy(light.direction)
  const cosine = normal.dot(ray.direction)
  if (cosine <= 0 || (blockers && light.shadow && blocked(blockers, ray, distance, hit))) return 0
  return cosine * strength
}

export async function bakeTerrain(input, onProgress) {
  const { sky, heights, lights, signature } = input
  const resolution = Math.min(maxResolution, (Math.sqrt(heights.length) - 1) * 4 + 1)
  const bytes = new Uint8Array(resolution ** 2 * 6)
  const buffer = new DataView(bytes.buffer)
  const blockers = buildTree([...input.boxes])
  const ray = new T.Ray(),
    normal = new T.Vector3(),
    hit = new T.Vector3()
  const color = new T.Vector3()
  let offset = 0,
    last = performance.now()
  for (let z = 0; z < resolution; z++) {
    for (let x = 0; x < resolution; x++) {
      sample(input, x / (resolution - 1), z / (resolution - 1), ray.origin, normal)
      color.lerpVectors(sky.bottom, sky.top, normal.dot(sky.up) * 0.5 + 0.5)
      for (const light of lights) {
        const strength = direct(light, normal, ray, blockers, hit)
        color.addScaledVector(light.color, strength)
      }
      for (const channel of color) {
        buffer.setUint16(offset, T.DataUtils.toHalfFloat(Math.min(65504, channel)), true)
        offset += 2
      }
    }
    if (onProgress && performance.now() - last > 10) {
      if (!(await onProgress((z + 1) / resolution))) return null
      last = performance.now()
    }
  }
  return { version: 1, signature, resolution, data: encode(bytes) }
}

// BasicMaterial multiplies the map by 1/pi and vertex albedo without adding
// real-time lights again. Swap only during drawing, leaving paint buffers live.
export function terrainPass(bake, size) {
  const n = bake.resolution
  const rgba = new Uint16Array(n * n * 4)
  decode(bake, rgba)
  const texture = new T.DataTexture(rgba, n, n, T.RGBAFormat, T.HalfFloatType)
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.channel = 3
  texture.needsUpdate = true
  const materials = new Map()
  const originals = new Map()
  const mapped = new WeakSet()

  function prepare(mesh) {
    if (!mesh.isMesh || mesh.userData.grass || originals.has(mesh)) return
    const { geometry, material } = mesh
    const { position, color } = geometry.attributes
    if (!color || !position || !material.isMaterial) return
    if (!mapped.has(geometry)) {
      // Keep this channel with its geometry so Three disposes its GL buffer and
      // subsequent bakes can reuse the allocation.
      const uv =
        geometry.attributes.uv3 ?? new T.BufferAttribute(new Float32Array(position.count * 2), 2)
      const scale = (n - 1) / (n * size)
      for (let i = 0; i < position.count; i++)
        uv.setXY(i, 0.5 + position.getX(i) * scale, 0.5 + position.getZ(i) * scale)
      uv.needsUpdate = true
      geometry.setAttribute('uv3', uv)
      mapped.add(geometry)
    }
    if (!materials.has(material)) {
      materials.set(
        material,
        new T.MeshBasicMaterial({
          lightMap: texture,
          vertexColors: true,
          color: material.color,
          map: material.map,
          side: material.side,
          wireframe: material.wireframe,
          fog: material.fog,
        }),
      )
    }
    originals.set(mesh, material)
    mesh.material = materials.get(material)
  }
  function restore() {
    for (const [mesh, material] of originals) mesh.material = material
    originals.clear()
  }
  return {
    apply: (group) => group?.traverse(prepare),
    restore,
    dispose() {
      restore()
      for (const material of materials.values()) material.dispose()
      texture.dispose()
    },
  }
}
