import { afternoon } from './afternoon.js'
import { addBackyard } from './backyard.js'
import { addLurie } from './lurie.js'
import { bank } from '../../src/forest/bed.js'
import { defaultGround, terrainMaterial, grassField } from './ground.js'
import { groundCoverOnly, forestMeshLimit } from '../../src/forest/render.js'
import * as T from 'three'
import { random } from '../../src/rules.js'
import { forestHeight, trailCentre, trailDistance } from '../../src/forest/plan.js'
import { lights } from '../studio.js'

// Stamp each base only into nearby samples. Cost stays linear in the
// number of trees plus the fixed terrain resolution.
function contactDistances(site, instances, position, segments) {
  const distances = new Float32Array(position.count).fill(site.spacing ** 2)
  const step = (site.radius * 6) / segments
  const reach = site.spacing / step
  for (const { x, z } of instances) {
    const cx = x / step + segments / 2,
      cz = z / step + segments / 2
    for (let row = Math.ceil(cz - reach); row <= cz + reach; row++) {
      for (let col = Math.ceil(cx - reach); col <= cx + reach; col++) {
        const i = row * (segments + 1) + col
        distances[i] = Math.min(distances[i], (position.getX(i) - x) ** 2 + (position.getZ(i) - z) ** 2)
      }
    }
  }
  return distances
}

function terrain({ site, instances }, rng, p, bed) {
  const { radius, spacing, trailWidth } = site
  const segments = bed ? 100 : 260
  const geometry = new T.PlaneGeometry(radius * 6, radius * 6, segments, segments).rotateX(-Math.PI / 2)
  const { position } = geometry.attributes
  const distances = contactDistances(site, instances, position, segments)
  const colours = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  const trail = new T.BufferAttribute(new Float32Array(position.count), 1)
  const c = new T.Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i)
    position.setY(i, forestHeight(site, x, z) - Math.min(0.032, spacing * 0.014))
    if (site.channel) position.setY(i, -.065 + .064 * T.MathUtils.smoothstep(bank(site, x, z), -.14, .02))
    const d = distances[i] / spacing ** 2
    const shade = 0.54 + 0.46 * Math.min(1, d * 3) - 0.38 * Math.exp(-d * 55)
    const path = trailDistance(site, x, z)
    const patch = 0.38 + 0.24 * Math.sin(x * 0.65 + Math.cos(z * 0.71)) + 0.15 * Math.cos(x + z * 0.37)
    geometry.attributes.uv.setXY(i, x / p.size + 0.5, 0.5 - z / p.size)
    trail.setX(
      i,
      trailWidth
        ? 1 - T.MathUtils.smoothstep(path, trailWidth * 0.46, trailWidth * (0.95 + rng() * 0.32))
        : 0,
    )
    c.setRGB(0.86 + 0.28 * patch, 1.06 - 0.14 * patch, 0.86 + 0.15 * patch)
    c.multiplyScalar(shade * (0.75 + rng() * 0.45))
    colours.setXYZ(i, c.r, c.g, c.b)
  }
  geometry.setAttribute('color', colours)
  geometry.computeVertexNormals()
  geometry.setAttribute('trail', trail)
  const mesh = new T.Mesh(geometry, terrainMaterial(p, bed))
  if (site.channel) {
    const water = new T.Mesh(
      new T.PlaneGeometry(radius * 6, radius * 6).rotateX(-Math.PI / 2),
      new T.MeshStandardMaterial({ color: 0x346570, roughness: .19, transparent: true, opacity: .84 }),
    )
    water.position.y = -.005
    water.receiveShadow = true
    mesh.add(water)
  }
  mesh.receiveShadow = true
  return mesh
}

import { seasonWeather } from '../../src/phenology.js'


// Drape Studio's Season surface over the actual terrain (including slopes).
function seasonalGround(floor, plan, fragmentShader) {
  const { snow, frost, litter } = seasonWeather(plan.config.phenology.day)
  if (!(snow || frost || litter)) return
  const surfaces = []
  floor.traverse(m => { if (m.isMesh && !m.isInstancedMesh && !m.isReflector) surfaces.push(m) })
  for (const mesh of surfaces) {
    const material = new T.ShaderMaterial({
      defines: { BED_SEASON: 1 }, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      uniforms: {
        fxSeason: { value: new T.Vector4(0, 0, litter, frost) },
        fxAir: { value: new T.Vector4(0, snow, 0, 0) },
        fxHarm: { value: new T.Vector4() }, fxTime: { value: 0 },
      },
      vertexShader: `varying vec2 coord;
        void main(){vec4 w=modelMatrix*vec4(position,1.);coord=w.xz;
          gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader,
    })
    mesh.add(new T.Mesh(mesh.geometry, material))
  }
}

// A transparent copy of every mesh put frost on walls and stacked the
// lawn, soil and walk at overhead depth precision. Shade the visible face
// instead, preserving depth, timber colour, shadows and alpha-tested leaves.
function snowpack(floor, snow, day, forest) {
  const depth = .145 * snow
  const geometry = new T.PlaneGeometry(20, 14, 200, 140).rotateX(-Math.PI / 2)
  const pos = geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const bank = Math.exp(-Math.min(10 - Math.abs(x), 7 - z) * 2.6)
    const hummock = Math.sin(3 * x + z) * Math.cos(4 * z) + .35 * Math.sin(10 * x - 5 * z)
    // Clear the actual surveyed paving, leaving scalloped banks at the edges.
    let clearance = Math.min(Math.max(Math.abs(x - 1) - 3, Math.abs(z + 5) - 2), Math.hypot(x - 6.6, z - 4.2) - 1.5)
    for (let k = 0; k <= 48; k++) {
      const t = k / 48, a = Math.PI * t
      clearance = Math.min(clearance, Math.hypot(x - 1 - 5.6 * t - 1.6 * Math.sin(a), z + 3 - 7.2 * t + .8 * Math.sin(2 * a)) - .49)
    }
    const melt = day < 100 ? (1 - snow) * (.12 + .05 * hummock + .042 * Math.cos(x * 2.4 - Math.sin(z * 3))) : 0
    const edge = T.MathUtils.smoothstep(clearance + .04 * hummock, -.21, .12)
    pos.setY(i, -.03 + edge * (.055 + depth * .8 * Math.exp(-65 * clearance * clearance) + depth * (1 + bank * 2 + .26 * hummock) - melt))
  }
  // Wind catches on the old stems. Accumulate only near each crown.
  for (const { x, z } of forest.plan.instances) {
    const col = Math.round(10 * (x + 10)), row = Math.round(10 * (z + 7))
    for (let j = Math.max(0, row - 3); j <= Math.min(140, row + 3); j++) {
      for (let k = Math.max(0, col - 3); k <= Math.min(200, col + 3); k++) {
        const i = j * 201 + k
        const d = Math.hypot(pos.getX(i) - x, pos.getZ(i) - z)
        pos.setY(i, pos.getY(i) + depth * .51 * (1 - T.MathUtils.smoothstep(d, 0, .33)))
      }
    }
  }
  geometry.computeVertexNormals()
  const white = new T.MeshStandardMaterial({ color: '#c8d6e7' })
  const blanket = new T.Mesh(geometry, white)
  blanket.name = 'Snowpack'
  blanket.receiveShadow = true
  floor.add(blanket)
  // Small pillows on the highest surviving tips of each standing clump.
  const tips = [], local = new T.Vector3(), transform = new T.Matrix4()
  for (const batch of forest.batches) {
    for (const draw of batch.draws) {
      if (!draw.isInstancedMesh || draw.material.name !== 'leaf') continue
      const vertices = draw.geometry.attributes.position
      const top = draw.geometry.boundingBox?.max.y ?? new T.Box3().setFromBufferAttribute(vertices).max.y
      if (top < .35 || top > 2.5) continue
      const peaks = []
      for (let i = 0; i < vertices.count && peaks.length < 9; i++) {
        local.fromBufferAttribute(vertices, i)
        if (local.y > top - .11 && peaks.every(p => p.distanceTo(local) > .085)) peaks.push(local.clone())
      }
      for (let j = 0; j < draw.count; j++) {
        draw.getMatrixAt(j, transform)
        for (const peak of peaks) tips.push(peak.clone().applyMatrix4(transform))
      }
    }
  }
  if (tips.length) {
    const caps = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), white, tips.length)
    tips.forEach(({ x, y, z }, i) => {
      const radius = (.023 + .017 * Math.abs(Math.sin(i))) * snow
      caps.setMatrixAt(i, transform.makeScale(radius, radius * .56, radius * .89).setPosition(x, y + .025, z))
    })
    caps.name = 'Snow tips'
    caps.castShadow = caps.receiveShadow = true
    floor.add(caps)
  }
  for (const mesh of [...floor.children]) {
    const { width, height, depth: span } = mesh.geometry.parameters ?? {}
    if (!['Cap', 'Rail', 'Bench'].includes(mesh.name) || !width || height > .15) continue
    const h = depth * (mesh.name === 'Cap' ? .65 : .4)
    const cap = new T.Mesh(new T.BoxGeometry(width + .014, h, span + .014), white)
    cap.position.copy(mesh.position).y += (height + h) / 2
    cap.castShadow = cap.receiveShadow = true
    cap.name = 'Powder'
    floor.add(cap)
  }
}

function backyardWeather(floor, forest, day) {
  const { snow, frost } = seasonWeather(day)
  if (!snow && !frost) return
  const lit = forest.plan.config.look === 'afternoon'
  if (lit && snow) snowpack(floor, snow, day, forest)
  if (lit && day > 49 && day < 90) floor.children[0].material.color.set('#665041')
  function coat(mesh, weight) {
    if (!mesh.isMesh) return
    if (lit && mesh.name === 'Neighbour tree') weight = .84
    if (lit && ['Patio', 'Gravel walk', 'Joints', 'Seat circle', 'Stepper'].includes(mesh.name)) weight = .09
    if (lit && snow && ['Patio', 'Gravel walk', 'Seat circle'].includes(mesh.name)) {
      // Damp, cleared paving reads darker against the banks.
      mesh.material.color.multiplyScalar(1 - .22 * snow)
      weight = mesh.name === 'Patio' ? .74 : .42
    }
    const mottled = lit && ['Patio', 'Gravel walk'].includes(mesh.name)
    const material = mesh.material
    const key = material.customProgramCacheKey()
    // Afternoon transmission can wrap this hook on a cached plant.
    if (key.includes('backyard:')) return
    const compile = material.onBeforeCompile
    material.customProgramCacheKey = () => 'backyard:' + mottled + key
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer)
      shader.uniforms.dusting = { value: Math.min(.98, snow * weight + frost * .025) }
      shader.fragmentShader = 'uniform float dusting;\n' + shader.fragmentShader.replace(
        '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float facing = inverseTransformDirection(normal, viewMatrix).y;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.76,.84,.94),
          dusting * smoothstep(.15,.86,facing) ${mottled ? `* (.65 + .15 * sin(vMapUv.x * 23. + 2. * sin(vMapUv.y * 7.))
            * cos(vMapUv.y * 13. + sin(vMapUv.x * 8.)) + .12 * sin(dot(vMapUv, vec2(4.7, 5.2))))` : ''});`)
    }
  }
  floor.traverse(mesh => coat(mesh, mesh === floor || !mesh.name ? .95 :
    mesh.name === 'Mown lawn' ? .53 : mesh.name === 'Understory' ? .89 :
      ['Gravel walk', 'Stepper', 'Seat circle'].includes(mesh.name) ? .49 :
        mesh.name === 'Joints' ? .72 : 1.24))
  forest.traverse(mesh => coat(mesh, lit ? .39 : .58))
}

export function forestScene(forest, settings, seasonShader) {
  const scene = new T.Scene(),
    { plan } = forest,
    { radius: r } = plan.site
  const { sun, hemi } = lights(scene)
  hemi.intensity = 1.52
  sun.position.set(-1.35, 1.45, -0.45).multiplyScalar(r)
  sun.intensity = 4.35
  if (plan.config.bed) {
    sun.position.set(-0.9, 1.5, 0.75).multiplyScalar(r)
    hemi.intensity = 1.8
    sun.intensity = 3.55
  }
  if (plan.config.placements) {
    sun.position.set(-1.4, 1.05, .65).multiplyScalar(r)
    sun.color.set(0xffe4bb)
  }
  sun.castShadow = true
  const shadow = sun.shadow
  const resolution = plan.config.placements ? 2048 : plan.config.bed ? 1024 : 2048
  shadow.mapSize.set(resolution, resolution)
  shadow.bias = -0.00027
  shadow.normalBias = Math.min(0.033, plan.site.spacing * 0.008)
  shadow.radius = 1.8
  const w = r * 1.3 + forest.bounds.max.y * 0.5
  Object.assign(shadow.camera, {
    left: -w,
    right: w,
    top: w,
    bottom: -w,
    near: Math.min(0.1, r * 0.05),
    far: r * 5 + (plan.site.rockOnly ? w * 2 : 60),
  })
  shadow.camera.updateProjectionMatrix()
  scene.background = new T.Color(0xd5e4eb)
  scene.fog = new T.Fog(scene.background, r * 0.75, r * 3.45)
  let floor, field
  function clearGround() {
    if (floor) {
      scene.remove(floor)
      floor.traverse(mesh => {
        if (!mesh.isMesh) return
        if (mesh.isInstancedMesh) mesh.dispose()
        if (plan.config.placements) mesh.material.map?.dispose()
        if (mesh.isReflector) mesh.dispose()
        mesh.geometry.dispose()
        mesh.material.dispose()
      })
    }
    if (field) {
      scene.remove(field)
      field.dispose()
    }
  }
  scene.setGround = (plan, p = defaultGround(plan)) => {
    clearGround()
    floor = plan.config.placements ? prairieFloor(plan) : terrain(plan, random(p.seed + 32), p, plan.config.bed)
    if (plan.config.phenology && plan.config.bed === 'backyard') backyardWeather(floor, forest, plan.config.phenology.day)
    else if (plan.config.phenology && seasonShader) seasonalGround(floor, plan, seasonShader)
    floor.name = 'Ground'
    scene.add(floor)
    field = p.density ? grassField(plan, p) : null
    if (field) scene.add(field)
  }
  scene.setGround(plan, settings)
  const disposeLook = plan.config.look && plan.config.phenology ? afternoon(scene, sun, hemi, forest) : null
  scene.updateGround = (...args) => field?.update(...args)
  scene.dispose = () => {
    clearGround()
    disposeLook?.()
    shadow.dispose()
    scene.clear()
  }
  return scene
}

export function forestView(forest, camera, mode) {
  const { site } = forest.plan,
    r = site.radius,
    h = forest.bounds.max.y
  const target = new T.Vector3(0, h * 0.24, 0)
  camera.fov = 48
  camera.near = Math.min(site.spacing * 0.04, groundCoverOnly(forest.plan) ? 0.008 : 0.045)
  camera.far = Math.max(300, r * 14 + h * 4)
  camera.position.set(0.24 * r, 0.74 * r + h * 0.35, 1.36 * r)
  // Keep Canopy close enough to fly straight into a large stand. Overview
  // remains a fit-to-bounds shot regardless of the number of trees.
  if (mode === 'canopy' && forest.stats.trees > forestMeshLimit) {
    const height = forest.models.reduce((max, tree) => Math.max(max, tree.bounds.max.y), 0)
    const z = 0.68 * r,
      x = trailCentre(site, z)
    const span = Math.min(0.95 * r, height * 3.5)
    camera.fov = 60
    camera.position.set(x, forestHeight(site, x, z) + height * 1.65, z)
    target.set(x, forestHeight(site, x, z - span) + height * 0.52, z - span)
  }
  if (mode === 'trail') {
    const z = 0.8 * r,
      x = trailCentre(site, z)
    camera.fov = 68
    // A full-height eye can sit above an entire dwarf stand, looking
    // beyond the fog before the first ground sample enters the frustum.
    const eye = Math.min(
      1.65,
      site.spacing * 1.5,
      r * 0.56,
      site.rockOnly ? 1.65 : site.plantHeight * 1.7,
    )
    const low = site.rockOnly || eye < 1.65 || h < 2
    camera.position.set(x, forestHeight(site, x, z) + eye, z)
    const lookAhead = Math.min(0.8 * r, site.spacing * 5)
    const goal = z - lookAhead,
      tx = trailCentre(site, goal)
    target.set(tx, forestHeight(site, tx, goal) + eye + lookAhead * (low ? -0.24 : 0.125), goal)
  }
  if (mode === 'overview' || (mode === 'canopy' && forest.stats.trees < 8)) {
    const size = forest.bounds.getBoundingSphere(new T.Sphere())
    target.copy(size.center)
    const distance =
      (size.radius * 1.12) /
      Math.sin(Math.atan(Math.tan((Math.PI * camera.fov) / 360) * Math.min(1, camera.aspect)))
    camera.position.set(0.12, 1.5, 1).normalize().multiplyScalar(distance).add(target)
    camera.far += distance
  }
  camera.updateProjectionMatrix()
  camera.lookAt(target)
  return target
}

// Seeded tile grain and short straw fibres, independent of frame time.
function prairieFloor(plan) {
  const rng = random(2525)
  function surface(geometry, colour, repeat, straw = false) {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 512
    const ctx = tile.getContext('2d')
    ctx.fillStyle = colour
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 44000; i++) {
      ctx.fillStyle = rng() < .5 ? '#24190844' : '#fff5cd40'
      const x = rng() * 512, y = rng() * 512
      if (straw) {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(Math.PI * rng())
        ctx.fillRect(0, 0, rng() * 22, 1.4)
        ctx.restore()
      } else ctx.fillRect(x, y, 1 + rng() * 4, 1 + rng() * 4)
    }
    const map = new T.CanvasTexture(tile)
    map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set(...repeat)
    const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ map }))
    mesh.receiveShadow = true
    return mesh
  }
  const lawn = surface(new T.PlaneGeometry(220, 220).rotateX(-Math.PI / 2), '#84905a', [70, 70])
  lawn.position.y = -.025
  const soil = surface(new T.PlaneGeometry(25, 15).rotateX(-Math.PI / 2), '#755933', [12, 7], true)
  soil.position.y = .02
  lawn.add(soil)
  if (plan.config.bed === 'backyard') {
    addBackyard(lawn, soil, surface, rng, plan.config.phenology?.day, !!(plan.config.look && plan.config.phenology))
    return lawn
  }
  if (plan.config.bed === 'lurie') {
    addLurie(lawn, soil, surface, rng, plan.instances)
    return lawn
  }
  // Offset both banks along the unit normal to maintain 1.30 m through bends.
  const strip = new T.PlaneGeometry(1, 1, 1, 256).rotateX(-Math.PI / 2)
  const k = 2 * Math.PI * .85 / 25
  for (let i = 0; i <= 256; i++) {
    const x = i * 25 / 256, angle = k * x + .4, slope = 3.2 * k * Math.cos(angle)
    for (let j = 0; j < 2; j++) {
      const d = (.5 - j) * 1.3 / Math.hypot(1, slope)
      strip.attributes.position.setXYZ(2 * i + j, x - 12.5 - slope * d, .028, 3.2 * Math.sin(angle) + d)
    }
  }
  const path = surface(strip, '#c9b891', [1, 20])
  path.name = 'Gravel'
  lawn.add(path)
  return lawn
}
