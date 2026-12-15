import * as T from 'three'
import { foliageMips } from '../src/foliage-mips.js'
import { grassPresets } from '../src/ground.js'
import { plantKind } from '../src/plants/catalog.js'
import { resolveSpecies } from '../src/plants/names.js'
import { paintGrassPatch } from '../src/plants/paint.js'
import { random, rules } from '../src/rules.js'
import { tones } from './scene-landscape.js'
import { terrainSample, sampleStep } from './scene-terrain.js'
import { windFields } from './scene-wind.js'
import { containsGround } from './scene-chunks.js'

export const grassAssets = new Map([
  ...Object.entries(grassPresets)
    .filter(([, p]) => p.density)
    .map(([id, p]) => [id, p.name]),
  ...Object.keys(plantKind)
    .filter((id) => plantKind[id] === 'grass')
    .sort()
    .map((id) => [id, id]),
])
const limits = { Mobile: [3, 512], Low: [4, 512], Medium: [4, 1024], High: [5, 1024], Epic: [6, 1024] }
const maxPatches = 100000
const maxAssets = 16
const inside = (v, limit) => Number.isFinite(v) && Math.abs(v) <= limit

export function readGrass(grass = [], terrain) {
  if (!Array.isArray(grass) || grass.length > maxPatches) throw Error('Invalid grass cover.')
  const assets = new Set()
  return Array.from(grass, (row) => {
    if (!Array.isArray(row) || row.length !== 5) throw Error('Invalid grass patch.')
    const [x, z, name, seed, scale] = row
    const asset = resolveSpecies(name)
    if (
      !containsGround(terrain, x, z) ||
      !grassAssets.has(asset) ||
      !Number.isInteger(seed) ||
      seed < 0 ||
      seed > 999999 ||
      !inside(scale, 4) ||
      scale < 0.1 ||
      assets.add(asset).size > maxAssets
    )
      throw Error('Invalid grass placement.')
    return [x, z, asset, seed, scale]
  })
}

export function grassStroke(
  { terrain, grass },
  points,
  { asset, radius, density, seed, scale, falloff, erase },
) {
  if (
    !(radius > 0 && radius <= 128) ||
    !(falloff >= 0 && falloff <= 2) ||
    (!erase &&
      (!grassAssets.has(asset) ||
        !(density > 0 && density <= 100) ||
        !(scale >= 0.1 && scale <= 4) ||
        !Number.isInteger(seed)))
  )
    throw Error('Invalid grass brush.')
  if (erase) return grass.filter(([x, z]) => !points.some((p) => Math.hypot(x - p.x, z - p.z) <= radius))
  if (new Set([...grass.map((row) => row[2]), asset]).size > maxAssets)
    throw Error(`Maximum ${maxAssets} grass types per scene.`)
  const result = grass.slice()
  const used = new Set(grass.filter((row) => row[2] === asset).map(([x, z]) => `${x}:${z}`))
  const step = 1 / Math.sqrt(density),
    cells = Math.ceil(radius / step)
  if (points.length * (2 * cells + 1) ** 2 > 3000000)
    throw Error('Reduce grass brush radius, density or stroke length.')
  // Jitter once per world cell, not per dab. Repainting the same seed only fills gaps.
  for (const p of points) {
    const a = Math.floor(p.x / step),
      b = Math.floor(p.z / step)
    for (let j = b - cells; j <= b + cells; j++)
      for (let i = a - cells; i <= a + cells; i++) {
        const rng = random(seed ^ Math.imul(i, 73856093) ^ Math.imul(j, 19349663))
        const x = (i + rng()) * step,
          z = (j + rng()) * step
        const d = Math.hypot(x - p.x, z - p.z) / radius
        if (d >= 1 || !containsGround(terrain, x, z) || rng() >= (1 - d * d) ** falloff) continue
        const key = `${x}:${z}`
        if (used.has(key)) continue
        used.add(key)
        if (result.length >= maxPatches)
          throw Error('Grass budget reached. Reduce density or erase some cover.')
        result.push([x, z, asset, Math.floor(rng() * 1000000), scale])
      }
  }
  return result
}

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

function grassMaterial(map, uniforms) {
  const material = new T.MeshStandardMaterial({
    map,
    alphaTest: 0.43,
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.94,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    const varying = `varying vec3 vSoil; varying float vRise;\n`
    shader.vertexShader =
      varying +
      `
      attribute vec3 soil;
      attribute vec2 rise;
      uniform float grassTime;
      uniform int zoneCount;
      uniform vec4 zones[8], gusts[8];
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vSoil=soil;
      vRise=rise.x;
      for(int i=0;i<zoneCount;i++){
        vec4 zone=zones[i], gust=gusts[i];
        vec3 offset=position-zone.xyz;
        float weight=zone.w>0.?max(0.,1.-length(offset)/zone.w):1.;
        vec2 wind=zone.w>0.?normalize(offset.xz+vec2(.0001))*length(gust.xy):gust.xy;
        float pulse=sin(dot(position.xz,vec2(.83,.41))+grassTime*gust.w*2.);
        float flutter=sin(7.*grassTime+position.z*12.)*gust.z;
        transformed.xz+=wind*weight*rise.y*(.11+.06*pulse+.016*flutter);
      }
    `,
      )
    shader.fragmentShader =
      varying +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        normal=normalize(mix(normalize(vNormal),normalize(vViewPosition),.23));
      `,
        )
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        float blend=.16*pow(1.-vRise,3.)+.24*smoothstep(12.,66.,length(vViewPosition));
        diffuseColor.rgb=mix(diffuseColor.rgb,vSoil*vColor.rgb,blend);
        diffuseColor.rgb*=.53+.47*smoothstep(.12,.78,vRise);
      `,
        )
        .replace(
          '#include <lights_fragment_end>',
          `
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float through=pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),3.);
          reflectedLight.directDiffuse*=1.+vec3(.72,.53,.22)*vRise*through;
        #endif
      `,
        )
  }
  return material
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
          const value = brightness * (top ? 1.24 : 0.14)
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

export function grassLayer(parent) {
  const tiles = new Map(),
    assets = new Map()
  const vectors = () => ({ value: Array.from({ length: 8 }, () => new T.Vector4()) })
  const uniforms = {
    grassTime: { value: 0 },
    zoneCount: { value: 0 },
    zones: vectors(),
    gusts: vectors(),
  }
  function tick(time, objects) {
    const fields = windFields(objects)
    uniforms.grassTime.value = time
    uniforms.zoneCount.value = fields.length
    fields.forEach((f, i) => {
      uniforms.zones.value[i].fromArray(f)
      uniforms.gusts.value[i].fromArray(f, 4)
    })
  }
  function drop(key) {
    const { mesh } = tiles.get(key)
    parent.remove(mesh)
    mesh.geometry.dispose()
    tiles.delete(key)
  }
  function release(id) {
    const { material } = assets.get(id)
    material.map.dispose()
    material.dispose()
    assets.delete(id)
  }
  function update({ terrain, grass, quality }, dirty) {
    const [cards, n] = limits[quality.preset]
    const groups = new Map(),
      used = new Set()
    for (const row of grass) {
      const [x, z, id] = row
      used.add(id)
      const key = `${id}:${Math.floor(x / 12)}:${Math.floor(z / 12)}`
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(row)
    }
    const bounds = new T.Box3()
    if (dirty) {
      const step = sampleStep(terrain)
      for (const i of dirty)
        bounds.expandByPoint(
          new T.Vector3(
            (i % terrain.resolution) * step - terrain.size / 2,
            0,
            Math.floor(i / terrain.resolution) * step - terrain.size / 2,
          ),
        )
      bounds.expandByScalar(step)
      bounds.min.y = -Infinity
      bounds.max.y = Infinity
    }
    for (const [key, tile] of tiles) {
      const rows = groups.get(key)
      if (
        tile.preset === quality.preset &&
        rows?.length === tile.rows.length &&
        rows.every((r, i) => r === tile.rows[i]) &&
        (dirty ? !bounds.intersectsSphere(tile.mesh.geometry.boundingSphere) : tile.terrain === terrain)
      ) {
        tile.terrain = terrain
        groups.delete(key)
      } else drop(key)
    }
    for (const [id, asset] of assets) if (!used.has(id) || asset.n !== n) release(id)
    for (const [key, rows] of groups) {
      const id = rows[0][2]
      if (!assets.has(id)) {
        const p = grassPresets[id] ?? rules({ species: id, detail: 'closeup' })
        assets.set(id, { p, n, material: grassMaterial(patchAtlas(p, n), uniforms) })
      }
      const { p, material } = assets.get(id)
      const mesh = new T.Mesh(patchGeometry(rows, terrain, p, cards), material)
      mesh.name = `Grass ${key}`
      mesh.userData.grass = id
      mesh.receiveShadow = true
      mesh.raycast = () => {}
      parent.add(mesh)
      tiles.set(key, { mesh, rows, terrain, preset: quality.preset })
    }
  }
  return {
    update,
    tick,
    dispose() {
      for (const key of tiles.keys()) drop(key)
      for (const id of assets.keys()) release(id)
    },
  }
}
