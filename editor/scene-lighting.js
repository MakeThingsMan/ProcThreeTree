import * as T from 'three'
import { bakeTerrain, captureBake, readBake, terrainPass } from './scene-lighting-bake.js'

const types = {
  point: { name: 'Point light', intensity: 100, Light: T.PointLight },
  spot: { name: 'Spot light', intensity: 180, Light: T.SpotLight },
  directional: { name: 'Directional light', intensity: 2, Light: T.DirectionalLight },
}
const shadowSizes = [256, 512, 1024]
const limits = {
  intensity: [0, 100000],
  range: [0.25, 8192],
  angle: [1, 170],
  penumbra: [0, 1],
  bias: [-0.05, 0.05],
  normalBias: [0, 2],
  shadowExtent: [1, 8192],
  density: [0, 1],
}

function readFields(value, defaults) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid scene lighting.')
  for (const key of Object.keys(defaults)) {
    const field = value[key]
    if (field === undefined) continue
    const invalid = () => {
      throw Error('Invalid lighting field: ' + key)
    }
    if (typeof field !== typeof defaults[key]) invalid()
    if (typeof field === 'string' && !/^#[\da-f]{6}$/i.test(field)) invalid()
    if (key === 'shadowSize' && !shadowSizes.includes(field)) invalid()
    if (limits[key]) {
      const [min, max] = limits[key]
      if (!Number.isFinite(field) || field < min || field > max) invalid()
    }
    defaults[key] = field
  }
  return defaults
}

export function readLight(value = {}, kind) {
  if (!Object.hasOwn(types, kind)) throw Error('Unknown light type.')
  return readFields(value, {
    color: '#fff1d6',
    intensity: types[kind].intensity,
    range: 20,
    angle: 60,
    penumbra: 0.25,
    shadows: false,
    shadowSize: 512,
    bias: -0.0003,
    normalBias: 0.03,
    shadowExtent: 40,
    helper: true,
  })
}

export function readLighting(value = {}) {
  const fields = readFields(value, { fog: true, fogColor: '#b6cfe2', density: 0.003 })
  return { ...fields, bake: readBake(value.bake) }
}

// Bound shader uniform and texture use even when a light is duplicated many times.
const maxLights = 16
const maxShadows = 4

function pose(light, object) {
  light.position.fromArray(object.position)
  light.rotation.set(...object.rotation)
  if (light.target)
    light.target.position.set(0, 0, -4).applyQuaternion(light.quaternion).add(light.position)
}

function configure(light, settings, quality) {
  const { color, intensity, range, angle, penumbra, shadowExtent: extent } = settings
  light.color.set(color)
  light.intensity = intensity
  if (!light.isDirectionalLight) light.distance = range
  if (light.isSpotLight) {
    light.angle = T.MathUtils.degToRad(angle / 2)
    light.penumbra = penumbra
  }
  const { shadow } = light
  const size = Math.min(settings.shadowSize, quality || settings.shadowSize)
  if (shadow.map && (!light.castShadow || shadow.mapSize.x !== size)) {
    shadow.dispose()
    shadow.map = shadow.mapPass = null
  }
  shadow.mapSize.set(size, size)
  shadow.bias = settings.bias
  shadow.normalBias = settings.normalBias
  if (light.isDirectionalLight) {
    Object.assign(shadow.camera, {
      left: -extent,
      right: extent,
      top: extent,
      bottom: -extent,
      near: -extent,
      far: extent * 2,
    })
  } else {
    shadow.camera.near = 0.05
    shadow.camera.far = range
  }
  shadow.camera.updateProjectionMatrix()
}

function helperFor(light) {
  if (light.isSpotLight) return new T.SpotLightHelper(light)
  if (light.isDirectionalLight) return new T.DirectionalLightHelper(light, 1)
  return new T.PointLightHelper(light, light.distance)
}

function disposeLight({ light, helper }) {
  helper?.removeFromParent()
  helper?.dispose()
  light.target?.removeFromParent()
  light.removeFromParent()
  light.dispose()
}

function lightRig(ctx) {
  let entries = new Map()
  const { world, renderer } = ctx
  let limited = false
  let hasShadows = false
  function sync() {
    const scene = ctx.current()
    const quality = scene.quality?.shadows
    const selected = new Set(ctx.selected().map((object) => object.id))
    // Preserve document order for the bake signature after hide/unhide and undo.
    const remaining = entries
    entries = new Map()
    let count = 0,
      shadows = 0
    for (const object of scene.objects) {
      if (object.hidden || !Object.hasOwn(types, object.kind)) continue
      count++
      if (count > maxLights) break
      const { id, kind } = object
      let entry = remaining.get(id)
      if (entry?.kind !== kind) {
        if (entry) disposeLight(entry)
        const light = new types[kind].Light()
        world.add(light)
        if (light.target) world.add(light.target)
        entry = { light, kind }
      }
      entries.set(id, entry)
      remaining.delete(id)
      const { light, helper } = entry
      const settings = readLight(object.light, kind)
      light.name = object.name
      const wantsShadow = settings.shadows && quality !== 0
      if (wantsShadow) shadows++
      light.castShadow = wantsShadow && shadows <= maxShadows
      pose(light, object)
      configure(light, settings, quality)
      const visible = !ctx.playing() && selected.has(id) && settings.helper
      if (helper && (!visible || (light.isPointLight && entry.range !== settings.range))) {
        helper.removeFromParent()
        helper.dispose()
        entry.helper = null
      }
      if (visible && !entry.helper) {
        entry.helper = helperFor(light)
        world.add(entry.helper)
      }
      entry.helper?.update()
      entry.range = settings.range
    }
    for (const entry of remaining.values()) disposeLight(entry)
    hasShadows = shadows > 0
    limited = count > maxLights || shadows > maxShadows
    renderer.shadowMap.needsUpdate = true
  }
  // Blueprints animate transforms and visibility directly on the Play clone.
  function animate() {
    let count = 0,
      moved = false
    for (const object of ctx.current().objects) {
      if (object.hidden || !Object.hasOwn(types, object.kind)) continue
      if (++count > maxLights) break
      const entry = entries.get(object.id)
      if (!entry) {
        sync()
        return true
      }
      const { light } = entry
      const [x, y, z] = object.position,
        [rx, ry, rz] = object.rotation
      if (
        light.position.x !== x ||
        light.position.y !== y ||
        light.position.z !== z ||
        light.rotation.x !== rx ||
        light.rotation.y !== ry ||
        light.rotation.z !== rz
      ) {
        pose(light, object)
        moved = true
      }
    }
    if (Math.min(count, maxLights) !== entries.size) {
      sync()
      return true
    }
    return moved
  }
  return {
    sync,
    animate,
    capture: () =>
      captureBake(
        ctx,
        Array.from(entries.values(), ({ light }) => light),
      ),
    get limited() {
      return limited
    },
    get shadows() {
      return hasShadows
    },
    dispose() {
      for (const entry of entries.values()) disposeLight(entry)
      entries.clear()
      hasShadows = false
    },
  }
}

function element(tag, textContent, className = '') {
  return Object.assign(document.createElement(tag), { textContent, className })
}

function panel(parent, name, open) {
  const details = element('details', '')
  details.open = open
  const title = element('summary', name)
  const body = element('div', '')
  details.append(title, body)
  parent.append(details)
  return { details, title, body }
}

function field(parent, label, key, values, commit) {
  const value = values[key]
  const row = element('label', label)
  const input = element(key === 'shadowSize' ? 'select' : 'input', '')
  if (key === 'shadowSize') {
    for (const size of shadowSizes) input.append(element('option', String(size)))
  } else if (typeof value === 'boolean') {
    input.type = 'checkbox'
    input.checked = value
  } else if (typeof value === 'number') {
    const [min, max] = limits[key]
    Object.assign(input, { type: 'number', min, max, step: 'any' })
  } else input.type = 'color'
  if (input.type !== 'checkbox') input.value = String(value)
  input.onchange = () => {
    let next = input.value
    if (input.type === 'checkbox') next = input.checked
    else if (typeof value === 'number') {
      if (!next || !Number.isFinite(+next)) {
        input.value = String(value)
        return
      }
      next = limits[key] ? T.MathUtils.clamp(+next, ...limits[key]) : +next
      input.value = String(next)
    }
    if (next !== value) commit({ [key]: next })
  }
  row.append(input)
  parent.append(row)
}

function inspectLight(panel, object, ctx) {
  panel.details.hidden = !object
  if (!object) return
  const { kind } = object
  const settings = readLight(object.light, kind)
  panel.title.textContent = types[kind].name
  panel.body.replaceChildren()
  const add = (label, key) =>
    field(panel.body, label, key, settings, (patch) => {
      const next = { ...object, light: { ...settings, ...patch } }
      ctx.run({ objects: [[object, next]] })
    })
  add('Color', 'color')
  add(kind === 'directional' ? 'Intensity (lx)' : 'Intensity (cd)', 'intensity')
  if (kind !== 'directional') add('Range (m)', 'range')
  if (kind === 'spot') {
    add('Cone (°)', 'angle')
    add('Penumbra', 'penumbra')
  }
  add('Cast shadows', 'shadows')
  if (settings.shadows) {
    add('Map size (px)', 'shadowSize')
    if (kind === 'directional') add('Extent (m)', 'shadowExtent')
    add('Depth bias', 'bias')
    add('Normal bias', 'normalBias')
  }
  add('Selection helper', 'helper')
}

function registerLights(ctx) {
  for (const [kind, type] of Object.entries(types)) {
    ctx.menu(type.name, (point) => {
      const object = {
        id: ctx.id(),
        name: type.name,
        kind,
        position: [point.x, Math.min(16384, point.y + 5), point.z],
        rotation: [kind === 'point' ? 0 : -Math.PI / 2, 0, 0],
        scale: [1, 1, 1],
        light: readLight(undefined, kind),
      }
      ctx.run({ objects: [[null, object]] })
      ctx.select([object.id])
    })
  }
}

// Detect in-place changes on the Play clone without rebuilding all world bounds
// each frame. Once a caster moves, use live lighting until the next refresh.
function watchCasters(scene) {
  const snapshot = scene.entities.map((e) => [...e.position, ...e.rotation, ...e.scale, !!e.hidden])
  return () =>
    scene.entities.length !== snapshot.length ||
    scene.entities.some((entity, i) => {
      const saved = snapshot[i]
      if (!saved || saved[9] !== !!entity.hidden) return true
      for (let axis = 0; axis < 3; axis++)
        if (
          saved[axis] !== entity.position[axis] ||
          saved[axis + 3] !== entity.rotation[axis] ||
          saved[axis + 6] !== entity.scale[axis]
        )
          return true
      return false
    })
}

export function install(ctx) {
  registerLights(ctx)
  const rig = lightRig(ctx)
  const originalFog = ctx.world.fog
  const component = panel(ctx.inspector, 'Light', true)
  const environment = panel(ctx.inspector, 'Lighting', false)
  const fields = element('div', '')
  const scope = element(
    'p',
    'Terrain only · Static diffuse sun, sky and lights. Shadows use tree and model bounding boxes.',
    'sceneEmpty',
  )
  const status = element('p', '', 'sceneEmpty')
  status.setAttribute('role', 'status')
  const controls = element('div', '', 'dockActions')
  const bakeButton = element('button', 'Bake terrain', 'primary')
  const clearButton = element('button', 'Clear')
  bakeButton.type = clearButton.type = 'button'
  controls.append(bakeButton, clearButton)
  environment.body.append(fields, scope, status, controls)
  const warning = element(
    'p',
    'Limited to the first ' + maxLights + ' visible lights and ' + maxShadows + ' custom shadow maps.',
    'sceneEmpty',
  )
  ctx.inspector.append(warning)
  let pass, activeBake, job, savedShadows, moved, daylight
  const defaults = readLighting()
  const lighting = () => ctx.current().lighting ?? defaults
  function change(patch) {
    ctx.run({ settings: { lighting: [ctx.current().lighting, { ...lighting(), ...patch }] } })
  }
  function updateStatus() {
    const { bake } = lighting()
    let text = 'Live lighting'
    if (bake)
      text = pass
        ? 'Baked · ' + bake.resolution + ' × ' + bake.resolution
        : 'Out of date · Live lighting'
    if (job) text = 'Baking · ' + job.progress + '%'
    status.textContent = text
    environment.title.textContent = bake && !pass ? 'Lighting · Out of date' : 'Lighting'
    bakeButton.textContent = job ? 'Cancel' : bake ? 'Rebake terrain' : 'Bake terrain'
    bakeButton.disabled = ctx.playing()
    clearButton.disabled = !!job || !bake || ctx.playing()
  }
  function dropPass() {
    pass?.dispose()
    pass = activeBake = moved = null
  }
  function sunState() {
    const { sun, ambient } = ctx
    return [
      sun.position.x,
      sun.position.y,
      sun.position.z,
      sun.intensity,
      sun.castShadow,
      ambient.intensity,
    ].join(',')
  }
  function refresh() {
    rig.sync()
    const scene = ctx.current()
    const { fog, fogColor, density, bake } = lighting()
    // The sky takes the fog colour, as it does in an exported page.
    ctx.world.background?.set(fogColor)
    ctx.world.fog = fog ? new T.FogExp2(fogColor, density) : null
    const input = bake && rig.capture()
    if (!bake || bake.signature !== input.signature) dropPass()
    else if (bake !== activeBake) {
      dropPass()
      pass = terrainPass(bake, scene.terrain.size)
      activeBake = bake
      daylight = sunState()
      if (ctx.playing() && input.lights.some((light) => light.shadow)) moved = watchCasters(scene)
    }
    const selected = ctx.selected()
    const object = selected.length === 1 && Object.hasOwn(types, selected[0].kind) ? selected[0] : null
    inspectLight(component, object, ctx)
    environment.details.hidden = !ctx.sceneSelected()
    fields.replaceChildren()
    field(fields, 'Fog', 'fog', lighting(), change)
    if (fog) {
      field(fields, 'Fog color', 'fogColor', lighting(), change)
      field(fields, 'Density', 'density', lighting(), change)
    }
    warning.hidden = !rig.limited
    if (ctx.playing()) job = null
    updateStatus()
    ctx.invalidate()
  }
  async function bake() {
    if (job || ctx.playing()) return
    const current = { progress: 0 }
    job = current
    updateStatus()
    try {
      const scene = ctx.current()
      await ctx.ready?.()
      if (job !== current || ctx.playing() || scene !== ctx.current()) return
      const input = rig.capture()
      const result = await bakeTerrain(input, async (progress) => {
        current.progress = Math.round(100 * progress)
        updateStatus()
        await new Promise(requestAnimationFrame)
        return job === current
      })
      if (job !== current || !result || ctx.playing()) return
      if (scene !== ctx.current() || result.signature !== rig.capture().signature) {
        ctx.notify('Lighting inputs changed during the bake. Bake again to update the terrain.')
        return
      }
      const packed = { ...ctx.pack(), lighting: { ...lighting(), bake: result } }
      if (new Blob([JSON.stringify(packed)]).size > ctx.sceneByteLimit)
        throw Error('The lightmap would exceed the scene save limit. Remove assets and try again.')
      change({ bake: result })
      ctx.notify('Baked terrain lighting at ' + result.resolution + ' × ' + result.resolution)
    } catch (error) {
      ctx.notify('Terrain bake failed: ' + error.message)
    } finally {
      if (job === current) {
        job = null
        updateStatus()
      }
    }
  }
  function clear() {
    job = null
    if (lighting().bake && !ctx.playing()) change({ bake: null })
    updateStatus()
  }
  bakeButton.onclick = () => {
    if (!job) return bake()
    job = null
    updateStatus()
  }
  clearButton.onclick = clear
  function afterRender() {
    pass?.restore()
    if (savedShadows !== undefined) ctx.renderer.shadowMap.enabled = savedShadows
    savedShadows = undefined
  }
  return {
    refresh,
    bake,
    clear,
    baked: () => !!pass && daylight === sunState(),
    tick() {
      if (!ctx.playing()) return
      const changed = rig.animate()
      if (pass && (changed || moved?.())) {
        dropPass()
        updateStatus()
      }
      if (changed || rig.shadows) ctx.renderer.shadowMap.needsUpdate = true
    },
    beforeRender() {
      const { shadowMap } = ctx.renderer
      savedShadows = shadowMap.enabled
      if (rig.shadows) shadowMap.enabled = true
      // The sun sliders preview intensity and azimuth before committing history.
      if (pass && daylight === sunState()) pass.apply(ctx.terrain())
    },
    afterRender,
    exit() {
      job = null
      afterRender()
      dropPass()
      rig.dispose()
      ctx.world.fog = originalFog
    },
  }
}
