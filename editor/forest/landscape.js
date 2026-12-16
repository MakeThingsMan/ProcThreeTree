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
  floor.traverse(m => { if (m.isMesh && !m.isInstancedMesh) surfaces.push(m) })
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
  sun.castShadow = true
  const shadow = sun.shadow
  const resolution = plan.config.bed ? 1024 : 2048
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
    floor = terrain(plan, random(p.seed + 32), p, plan.config.bed)
    if (plan.config.phenology && seasonShader) seasonalGround(floor, plan, seasonShader)
    floor.name = 'Ground'
    scene.add(floor)
    field = p.density ? grassField(plan, p) : null
    if (field) scene.add(field)
  }
  scene.setGround(plan, settings)
  scene.updateGround = (...args) => field?.update(...args)
  scene.dispose = () => {
    clearGround()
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
