import * as T from 'three'
import { foliageMips } from '../src/foliage-mips.js'
import { grassPresets } from '../src/ground.js'
import { paintGrassPatch } from '../src/plants/paint.js'
import { random, rules } from '../src/rules.js'
import { blockRows, blockSize, grassRows } from './grass-cover.js'
import { fade, grassUniforms, grassWind, instanceGrass, shadeGrass } from './scene-grass-shader.js'
import { tones } from './scene-landscape.js'
import { layers as soilLayers, sampleIndex, sampleStep, terrainSample } from './scene-terrain.js'
import { windFields } from './scene-wind.js'

// Cards per plant, atlas size and how far full detail reaches.
const limits = {
  Mobile: [3, 512, 0.55],
  Low: [4, 512, 0.7],
  Medium: [4, 1024, 0.9],
  High: [5, 1024, 1.1],
  Epic: [6, 1024, 1.5],
}
const tileSize = 14
const cardBudget = 2400000
const exportCards = 600000

export function patchAtlas(p, n) {
  const albedo = new Uint8ClampedArray(n * n * 4)
  const source = p.species ? { ...p, density: p.density * 0.31 } : p
  paintGrassPatch(
    { n, albedo, orm: new Uint8ClampedArray(n * n * 4), height: new Float32Array(n * n) },
    source,
    419,
  )
  const map = new T.DataTexture(new Uint8Array(albedo.buffer), n, n)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.anisotropy = 4
  map.mipmaps = [
    map.image,
    ...foliageMips(albedo, n).map((data, i) => ({ data, width: n >> (i + 1), height: n >> (i + 1) })),
  ]
  map.needsUpdate = true
  return map
}

function patchGeometry(rows, t, p, cards) {
  const geometry = new T.BufferGeometry()
  const count = rows.length * cards * 4
  function attr(name, size) {
    const a = new T.BufferAttribute(new Float32Array(count * size), size)
    geometry.setAttribute(name, a)
    return a
  }
  const position = attr('position', 3),
    normal = attr('normal', 3),
    color = attr('color', 3)
  const uv = attr('uv', 2),
    soil = attr('soil', 3),
    rise = attr('rise', 2)
  const indices = new (count > 65535 ? Uint32Array : Uint16Array)(count * 1.5)
  let v = 0,
    k = 0
  const tint = new T.Vector3()
  for (const [x, z, , seed, scale] of rows) {
    const rng = random(seed),
      angle = rng() * Math.PI * 2
    const patch = Math.sin(x * 0.87 + Math.sin(z * 1.63)) * Math.cos(z * 0.94 + x * 0.21)
    const height = p.height * scale * (0.8 + 0.39 * rng() + 0.21 * patch)
    const width = p.species ? height * p.spread : Math.max(0.14 * scale, height * 0.79)
    const hue = rng() * 0.19 + 0.22 * patch
    const shade = 0.7 + 0.22 * Math.sin(x * 1.1 + 0.87 * z + Math.cos(2 * x - 0.77 * z)) + 0.16 * patch
    tint.setScalar(0)
    tones.forEach((c, i) => {
      const weight = terrainSample(t, x, z, i)
      tint.x += c.r * weight
      tint.y += c.g * weight
      tint.z += c.b * weight
    })
    for (let i = 0; i < cards; i++) {
      const a = angle + i * 2.39996 + rng() * 0.39,
        c = Math.cos(a),
        s = Math.sin(a)
      const offset = (i === 0 ? 0 : 0.38 + 0.3 * rng()) * width
      const h = height * (i === 0 ? 1 : 0.52 + 0.53 * rng())
      const w = width * (0.69 + 0.38 * rng()),
        lean = (rng() - 0.44) * 0.58 * h
      const panel = (seed + i) % 4,
        brightness = (0.64 + 0.48 * rng()) * shade
      const mirror = rng() < 0.5 ? 1 : -1
      const cx = x - s * offset,
        cz = z + c * offset
      const center = terrainSample(t, cx, cz)
      indices.set([v, v + 1, v + 3, v, v + 3, v + 2], k)
      k += 6
      for (const top of [0, 1])
        for (const side of [-1, 1]) {
          const u = cx + side * c * w,
            q = cz + side * s * w
          const foot = center + 0.5 * (terrainSample(t, u, q) - terrainSample(t, 2 * cx - u, 2 * cz - q))
          position.setXYZ(v, u - s * lean * top, foot + h * (top - 0.035), q + c * lean * top)
          normal.setXYZ(v, side * c * 0.53 - s * 0.23, 1, side * s * 0.53 + c * 0.23)
          uv.setXY(
            v,
            ((panel % 2) + 0.5 + mirror * side * 0.497) * 0.5,
            ((panel >> 1) + 0.003 + 0.994 * top) * 0.5,
          )
          const value = brightness * (top ? 1.42 : 0.6)
          color.setXYZ(
            v,
            Math.min(1, value * (0.9 + hue)),
            Math.min(1, value),
            Math.min(1, value * (1.05 - 0.76 * hue)),
          )
          soil.setXYZ(v, tint.x, tint.y, tint.z)
          rise.setXY(v, top, top * h)
          v++
        }
    }
  }
  geometry.setIndex(new T.BufferAttribute(indices, 1))
  geometry.normalizeNormals()
  geometry.computeBoundingSphere()
  geometry.boundingSphere.radius += p.height * 2
  return geometry
}

// One quad, bent into a card per instance by the vertex shader.
function cardQuad() {
  const quad = new T.InstancedBufferGeometry()
  quad.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3))
  quad.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3))
  quad.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2))
  quad.setAttribute('color', new T.Float32BufferAttribute(Array(12).fill(1), 3))
  quad.setIndex([0, 1, 3, 0, 3, 2])
  return quad
}

// The first cards cover the tile evenly with one per plant, so a distant tile can stop early.
function cardGeometry(rows, t, p, cards, limit, reach) {
  const count = Math.min(limit, rows.length * cards)
  const place = new Float32Array(count * 4),
    shape = new Float32Array(count * 4),
    look = new Float32Array(count * 4),
    soil = new Uint8Array(count * 4)
  const box = new T.Box3(),
    v = new T.Vector3()
  const n = t.resolution,
    h = 0.15
  let tallest = 0
  for (let r = 0; r < rows.length; r++) {
    if (r >= count) break
    const [x, z, , seed, scale] = rows[r]
    const rng = random(seed),
      angle = rng() * Math.PI * 2
    const patch = Math.sin(x * 0.87 + Math.sin(z * 1.63)) * Math.cos(z * 0.94 + x * 0.21)
    const height = p.height * scale * (0.8 + 0.39 * rng() + 0.21 * patch)
    const width = p.species ? height * p.spread : Math.max(0.14 * scale, height * 0.79)
    const hue = rng() * 0.19 + 0.22 * patch
    const shade = 0.7 + 0.22 * Math.sin(x * 1.1 + 0.87 * z + Math.cos(2 * x - 0.77 * z)) + 0.16 * patch
    const y = terrainSample(t, x, z),
      slopeX = (terrainSample(t, x + h, z) - y) / h,
      slopeZ = (terrainSample(t, x, z + h) - y) / h
    const at = (Math.round(sampleIndex(t, z)) * n + Math.round(sampleIndex(t, x))) * soilLayers.length
    let red = 0,
      green = 0,
      blue = 0
    for (let i = 0; i < tones.length; i++) {
      const weight = t.weights[at + i]
      red += tones[i].r * weight
      green += tones[i].g * weight
      blue += tones[i].b * weight
    }
    tallest = Math.max(tallest, height)
    box.expandByPoint(v.set(x, y, z))
    for (let i = 0; i < cards; i++) {
      const a = angle + i * 2.39996 + rng() * 0.39,
        c = Math.cos(a),
        s = Math.sin(a)
      const offset = (i === 0 ? 0 : 0.38 + 0.3 * rng()) * width
      const tall = height * (i === 0 ? 1 : 0.52 + 0.53 * rng())
      const w = width * (0.69 + 0.38 * rng()),
        lean = (rng() - 0.44) * 0.58 * tall
      const brightness = (0.64 + 0.48 * rng()) * shade
      const mirror = rng() < 0.5 ? 0 : 1
      const k = i * rows.length + r
      if (k >= count) break
      const dx = -s * offset,
        dz = c * offset
      place.set([x + dx, y + slopeX * dx + slopeZ * dz, z + dz, a], k * 4)
      shape.set([w, tall, lean, (slopeX * c + slopeZ * s) * w], k * 4)
      look.set([brightness, hue, ((seed + i) % 4) * 2 + mirror, k / (rows.length * cards)], k * 4)
      soil.set([red, green, blue, reach], k * 4)
    }
  }
  const geometry = cardQuad()
  for (const [name, array, normalized] of [
    ['place', place],
    ['shape', shape],
    ['look', look],
    ['soilColor', soil, true],
  ])
    geometry.setAttribute(name, new T.InstancedBufferAttribute(array, 4, normalized))
  geometry.boundingBox = box.expandByScalar(tallest * 2)
  geometry.boundingSphere = box.getBoundingSphere(new T.Sphere())
  return geometry
}

/**
 * Painted grass around a camera. `update` only compares what was painted. `draw` builds tiles as
 * they come into view, nearest first and a few milliseconds at a time, and thins them with
 * distance, so cost follows the view and not the amount of grass in the scene.
 */
export function grassLayer(parent) {
  const tiles = new Map(),
    assets = new Map()
  const uniforms = grassUniforms()
  const tick = (time, objects) => grassWind(uniforms, time, windFields(objects))
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4()
  let scene
  const eye = new T.Vector3()
  function clear(tile) {
    if (!tile.mesh) return
    parent.remove(tile.mesh)
    tile.mesh.geometry.dispose()
    tile.mesh = null
    tile.built = 0
  }
  function drop(key) {
    clear(tiles.get(key))
    tiles.delete(key)
  }
  function release(id) {
    const { material, fixed } = assets.get(id)
    material.map.dispose()
    material.dispose()
    fixed.dispose()
    assets.delete(id)
  }
  function assetFor(id) {
    const n = limits[scene.quality.preset][1]
    if (assets.has(id) && assets.get(id).n !== n) release(id)
    if (!assets.has(id)) {
      const p = grassPresets[id] ?? rules({ species: id, detail: 'closeup' })
      const map = patchAtlas(p, n)
      const make = (instanced) =>
        (instanced ? instanceGrass : shadeGrass)(
          new T.MeshStandardMaterial({
            name: `Grass ${id}`,
            map,
            alphaTest: 0.43,
            side: T.DoubleSide,
            vertexColors: true,
            roughness: 0.94,
          }),
          uniforms,
        )
      assets.set(id, { p, n, material: make(true), fixed: make(false) })
    }
    return assets.get(id)
  }
  function update({ terrain, grass, quality }, dirty) {
    const moved = scene && scene.terrain !== terrain
    const restyled = scene && scene.quality.preset !== quality.preset
    scene = { terrain, grass, quality }
    const next = new Map()
    const put = (key, id, x, z, size, density, source) => {
      if (!next.has(key)) next.set(key, { id, x, z, size, density, sources: [], parts: [] })
      const tile = next.get(key)
      tile.sources.push(source[0])
      tile.parts.push(source[1])
    }
    const used = new Set()
    for (const layer of grass.layers) {
      used.add(layer.asset)
      const size = blockSize(layer),
        group = Math.max(1, Math.round(tileSize / size))
      const name = `${layer.asset}:${layer.seed}:${layer.density}:${layer.scale}`
      for (const [key, text] of Object.entries(layer.blocks)) {
        const [i, j] = key.split(',').map((v) => Math.floor(v / group))
        const width = size * group
        put(`${name}:${i}:${j}`, layer.asset, i * width, j * width, width, layer.density, [
          text,
          () => blockRows(layer, key, terrain),
        ])
      }
    }
    for (const row of grass.loose) {
      const [x, z, id] = row
      used.add(id)
      const i = Math.floor(x / tileSize),
        j = Math.floor(z / tileSize)
      put(`${id}:${i}:${j}`, id, i * tileSize, j * tileSize, tileSize, 0, [row, () => [row]])
    }
    const edited = new T.Box2()
    if (dirty) {
      const step = sampleStep(terrain)
      for (const i of dirty)
        edited.expandByPoint(
          new T.Vector2(
            (i % terrain.resolution) * step - terrain.size / 2,
            Math.floor(i / terrain.resolution) * step - terrain.size / 2,
          ),
        )
      edited.expandByScalar(step)
    }
    for (const key of tiles.keys()) if (!next.has(key)) drop(key)
    for (const [key, tile] of next) {
      const old = tiles.get(key)
      const { x, z, size } = tile
      const same =
        old?.sources.length === tile.sources.length && old.sources.every((s, i) => s === tile.sources[i])
      const reshaped =
        moved &&
        (!dirty ||
          edited.intersectsBox(new T.Box2(new T.Vector2(x, z), new T.Vector2(x + size, z + size))))
      tile.mesh = old?.mesh ?? null
      tile.built = old?.built ?? 0
      tile.reach = old?.reach
      // Keep showing the previous cards until the new ones are ready.
      tile.stale = !same || reshaped || restyled || !!old?.stale
      tile.rows = same && !moved ? old.rows : null
      tile.count = same ? old.count : undefined
      tiles.set(key, tile)
    }
    for (const id of assets.keys()) if (!used.has(id)) release(id)
  }
  function plants(tile) {
    // Seeds are random, so sorting by them spreads the first plants over the whole tile.
    const rows = tile.parts.flatMap((part) => part()).sort((a, b) => a[3] - b[3] || a[0] - b[0])
    if (rows.length < 4000) tile.rows = rows
    tile.count = rows.length
    return rows
  }
  function build(tile, limit) {
    const { p, material } = assetFor(tile.id)
    const rows = tile.rows ?? plants(tile)
    const cards = limits[scene.quality.preset][0]
    const reach = (tile.reach = reachOf(tile, p))
    clear(tile)
    tile.stale = false
    tile.built = Math.min(limit, rows.length * cards)
    if (!rows.length) return
    const geometry = cardGeometry(rows, scene.terrain, p, cards, limit, reach)
    const mesh = new T.Mesh(geometry, material)
    mesh.name = `Grass ${tile.id}`
    mesh.userData.grass = tile.id
    mesh.receiveShadow = true
    mesh.raycast = () => {}
    parent.add(mesh)
    tile.mesh = mesh
  }
  const guess = (tile) =>
    tile.count ?? (tile.density ? tile.density * tile.size * tile.size : tile.sources.length)
  // Whole metres up to 255, because the shader reads it from a byte.
  function reachOf(tile, p) {
    const [cards, , quality] = limits[scene.quality.preset]
    // Tall or sparse grass is worth keeping further out.
    const thickness = Math.max(0.5, (guess(tile) * cards) / (tile.size * tile.size))
    const far =
      15 * quality * T.MathUtils.clamp(p.height / 0.3, 0.75, 3) * Math.max(1, (70 / thickness) ** 0.4)
    return Math.min(255, Math.max(4, Math.round(far)))
  }
  function share(distance, reach) {
    return distance <= reach ? 1 : (reach / distance) ** fade
  }
  /** Returns true while tiles in view still wait to be built. */
  function draw(camera, milliseconds = 5) {
    if (!scene || !tiles.size) return false
    const [cards] = limits[scene.quality.preset]
    camera.getWorldPosition(eye)
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const wanted = []
    let held = 0
    const box = new T.Box3()
    for (const tile of tiles.values()) {
      const { x, z, size, id } = tile
      const { p } = assetFor(id)
      const near = Math.hypot(
        Math.max(x - eye.x, 0, eye.x - x - size),
        Math.max(z - eye.z, 0, eye.z - z - size),
      )
      const ground = terrainSample(scene.terrain, x + size / 2, z + size / 2)
      tile.distance = Math.hypot(near, Math.max(0, Math.abs(eye.y - ground) - size / 4))
      if (!tile.reach || tile.stale) tile.reach = reachOf(tile, p)
      const full = guess(tile) * cards
      const need = Math.ceil(full * Math.min(1, 1.05 * share(tile.distance, tile.reach)))
      held += tile.built
      if (tile.mesh) tile.mesh.geometry.instanceCount = Math.min(tile.built, need)
      if (tile.built && !tile.stale && (tile.built >= need || tile.built >= full)) continue
      if (tile.count === 0 && !tile.stale) continue
      box.min.set(x, ground - size, z)
      box.max.set(x + size, ground + size, z + size)
      const bounds = tile.mesh && !tile.stale ? tile.mesh.geometry.boundingBox : box
      if (!frustum.intersectsBox(bounds)) continue
      wanted.push({ tile, need })
    }
    if (held > cardBudget) {
      const far = [...tiles.values()].filter((t) => t.built).sort((a, b) => b.distance - a.distance)
      for (const tile of far) {
        if (held < cardBudget * 0.8) break
        if (wanted.some((w) => w.tile === tile)) continue
        held -= tile.built
        clear(tile)
      }
    }
    wanted.sort((a, b) => a.tile.distance - b.tile.distance)
    const start = performance.now()
    let done = 0
    for (const { tile, need } of wanted) {
      if (done && performance.now() - start > milliseconds) return true
      // Round up, so walking forward doesn't rebuild the same tile at every step.
      build(tile, 2 ** Math.ceil(Math.log2(Math.max(64, need * 1.3))))
      if (tile.mesh) tile.mesh.geometry.instanceCount = Math.min(tile.built, need)
      done++
    }
    return false
  }
  /** Plain geometry for files, which can't thin themselves out. */
  function bake() {
    const group = new T.Group()
    group.name = 'Grass'
    if (!scene) return group
    let cards = limits[scene.quality.preset][0]
    const { count } = scene.grass
    cards = Math.max(1, Math.min(cards, Math.floor(exportCards / Math.max(1, count))))
    const keep = Math.min(1, exportCards / Math.max(1, count * cards))
    const groups = new Map()
    for (const row of grassRows(scene.grass, scene.terrain)) {
      const [x, z, id, seed, scale] = row
      if (seed >= keep * 1000000) continue
      const key = `${id}:${Math.floor(x / 12)}:${Math.floor(z / 12)}`
      if (!groups.has(key)) groups.set(key, [])
      // Fewer, wider plants cover the same ground.
      groups.get(key).push(keep < 1 ? [x, z, id, seed, scale * Math.min(1.7, keep ** -0.3)] : row)
    }
    for (const [key, rows] of groups) {
      const { p, fixed } = assetFor(rows[0][2])
      const mesh = new T.Mesh(patchGeometry(rows, scene.terrain, p, cards), fixed)
      mesh.name = `Grass ${key}`
      mesh.userData.grass = rows[0][2]
      mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
  parent.userData.bake = bake
  return {
    update,
    tick,
    draw,
    bake,
    get cards() {
      let sum = 0
      for (const { mesh } of tiles.values()) if (mesh) sum += mesh.geometry.instanceCount
      return sum
    },
    dispose() {
      for (const key of [...tiles.keys()]) drop(key)
      for (const id of [...assets.keys()]) release(id)
      scene = undefined
    },
  }
}
