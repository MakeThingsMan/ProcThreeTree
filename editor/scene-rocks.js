import * as T from 'three'
import { createMeshLOD, createRock, rockCatalog } from '../src/index.js'
import { glb } from './export.js'
import { plantStroke, terrainSample } from './scene-terrain.js'
import { containsGround } from './scene-chunks.js'

const up = new T.Vector3(0, 1, 0)
const maxCount = 128

// Estimate the slope over each scaled footprint, then spin around its local up.
function fit(terrain, size, x, z, scale, yaw) {
  const half = terrain.size / 2
  const slope = (center, radius, sample) => {
    const a = Math.max(-half, center - radius)
    const b = Math.min(half, center + radius)
    return (sample(b) - sample(a)) / (b - a)
  }
  const c = Math.cos(yaw) * scale * 0.5
  const s = Math.sin(yaw) * scale * 0.5
  const dx = slope(x, Math.hypot(size.x * c, size.z * s), (u) => terrainSample(terrain, u, z))
  const dz = slope(z, Math.hypot(size.x * s, size.z * c), (v) => terrainSample(terrain, x, v))
  const tilt = new T.Quaternion().setFromUnitVectors(up, new T.Vector3(-dx, 1, -dz).normalize())
  tilt.multiply(new T.Quaternion().setFromAxisAngle(up, yaw))
  const rotation = new T.Euler().setFromQuaternion(tilt).toArray().slice(0, 3)
  const y = terrainSample(terrain, x, z) - size.y * scale * 0.12
  return { position: [x, y, z], rotation, scale }
}

export function rockPlacements({ terrain, entities }, point, size, settings) {
  const { scale, yaw, count, radius, spacing, variation, seed, species } = settings
  if (entities.length >= 20000) return []
  if (!settings.scatter) {
    if (!containsGround(terrain,point.x,point.z)) return []
    return [fit(terrain, size, point.x, point.z, scale, T.MathUtils.degToRad(yaw))]
  }
  // Reuse the planting brush's seeded disk sampling, spacing grid and scene limits.
  const brush = {
    palette: [{ prefab: species, weight: 1 }],
    density: count * 16,
    spacing,
    radius,
    layer: -1,
    minHeight: -4096,
    maxHeight: 4096,
    minSlope: 0,
    maxSlope: 90,
    yaw: 180,
    minScale: Math.max(0.01, scale * (1 - variation / 100)),
    maxScale: Math.min(100, scale * (1 + variation / 100)),
  }
  return plantStroke(terrain, entities, brush, [point], seed, () => null)
    .slice(0, count)
    .map(({ position: [x, , z], scale: [factor], rotation }) =>
      fit(terrain, size, x, z, factor, rotation[1]),
    )
}

function specimen({ species, variant, seed }) {
  const source = createRock({ species, variant, seed, resolution: 256 })
  const model = createMeshLOD(source, 0.12)
  const { geometry, material } = model.children[0]
  // Reduction can drop an extremum. Put the GLB origin at its actual bottom centre.
  geometry.computeBoundingBox()
  const box = geometry.boundingBox
  const size = box.getSize(new T.Vector3())
  const center = box.getCenter(new T.Vector3())
  geometry.translate(-center.x, -box.min.y, -center.z)
  const preview = new T.InstancedMesh(geometry, material, maxCount)
  return {
    model,
    size,
    preview,
    dispose() {
      preview.removeFromParent()
      preview.dispose()
      model.dispose()
      source.dispose()
    },
  }
}

export function install(ctx) {
  const panel = document.createElement('details')
  panel.innerHTML = '<summary>Rocks</summary>'
  ctx.inspector.append(panel)
  const fields = {}
  function field(name, label, value, min, max, step = 'any') {
    const row = document.createElement('label')
    const select = Array.isArray(value)
    const input = document.createElement(select ? 'select' : 'input')
    input.name = name
    if (select) {
      for (const item of value) input.add(new Option(item, item))
    } else Object.assign(input, { type: 'number', required: true, value, min, max, step })
    row.append(label, input)
    panel.append(row)
    fields[name] = input
    return row
  }
  field('mode', 'Placement', ['Single', 'Scatter'])
  field(
    'species',
    'Rock',
    rockCatalog.map((item) => item.name),
  )
  field('variant', 'Finish', rockCatalog[0].variants)
  field('seed', 'Seed', 42, 0, 999999, 1)
  field('scale', 'Scale', 1, 0.01, 100)
  const single = field('yaw', 'Yaw (°)', 0, -360, 360)
  const scatter = [
    field('count', 'Count', 12, 1, maxCount, 1),
    field('radius', 'Radius (m)', 8, 0.01, 8192),
    field('spacing', 'Spacing (m)', 2, 0.01, 8192),
    field('variation', 'Size ± (%)', 35, 0, 99),
  ]
  const actions = document.createElement('div')
  actions.className = 'dockActions'
  const place = document.createElement('button')
  const cancel = document.createElement('button')
  cancel.textContent = 'Cancel'
  actions.append(place, cancel)
  panel.append(actions)

  let point,
    rock,
    placements,
    busy = false
  function clear() {
    rock?.dispose()
    rock = null
    placements = []
    ctx.invalidate()
  }
  function exit() {
    panel.open = false
    point = null
    clear()
  }
  function refresh() {
    if (!panel.open) return
    if (!ctx.editable() || ctx.inspector.hidden) return exit()
    if (busy) return
    point ??= ctx.controls.target.clone()
    const settings = { scatter: fields.mode.value === 'Scatter' }
    single.hidden = settings.scatter
    for (const row of scatter) row.hidden = !settings.scatter
    place.disabled = true
    for (const input of Object.values(fields)) {
      if (input.parentElement.hidden) continue
      if (!input.checkValidity()) {
        place.textContent = 'Check values'
        return clear()
      }
      settings[input.name] = input.type === 'number' ? input.valueAsNumber : input.value
    }
    const { species, seed, variant } = settings
    const recipe = rock?.model.recipe
    if (recipe?.species !== species || recipe.seed !== seed || recipe.variant !== variant) {
      clear()
      rock = specimen(settings)
      ctx.world.add(rock.preview)
    }
    placements = rockPlacements(ctx.current(), point, rock.size, settings)
    const { preview } = rock
    const transform = new T.Object3D()
    placements.forEach(({ position, rotation, scale }, index) => {
      transform.position.fromArray(position)
      transform.rotation.set(...rotation)
      transform.scale.setScalar(scale)
      transform.updateMatrix()
      preview.setMatrixAt(index, transform.matrix)
    })
    preview.count = placements.length
    preview.instanceMatrix.needsUpdate = true
    preview.computeBoundingSphere()
    place.disabled = !preview.count
    place.textContent = settings.scatter ? `Place ${preview.count} / ${settings.count}` : 'Place rock'
    if (!preview.count) place.textContent = 'No room'
    ctx.invalidate()
  }
  place.onclick = async () => {
    if (busy || !ctx.editable() || !panel.open || !placements?.length) return
    const scene = ctx.current()
    const current = rock
    busy = place.disabled = true
    place.textContent = 'Placing…'
    for (const input of Object.values(fields)) input.disabled = true
    try {
      const bytes = new Uint8Array(await glb(current.model))
      if (current !== rock || !panel.open || !ctx.editable()) return
      if (scene !== ctx.current()) throw Error('Scene changed. Try placing rocks again.')
      await ctx.placeRocks({
        name: current.model.name,
        bytes,
        placements,
        cancelled: () => current !== rock || !panel.open,
      })
      exit()
    } catch (error) {
      ctx.notify(error.message)
    } finally {
      busy = false
      for (const input of Object.values(fields)) input.disabled = false
      refresh()
    }
  }
  cancel.onclick = exit
  panel.oninput = refresh
  panel.ontoggle = () => (panel.open ? refresh() : exit())
  for (const mode of ['Single', 'Scatter']) {
    ctx.menu(mode === 'Single' ? 'Rock…' : 'Scatter rocks…', (position) => {
      if (busy) return
      ctx.select?.([])
      point = position
      fields.mode.value = mode
      panel.open = true
      panel.closest('main')?.classList.remove('hide-right', 'maximized')
      refresh()
      panel.scrollIntoView({ block: 'nearest' })
    })
  }
  return {
    refresh,
    exit,
    tick() {
      if (rock) rock.preview.visible = ctx.editable()
    },
  }
}
