import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { createHangingPlants } from '../src/hanging/index.js'
import { createSurface } from '../src/hanging/surface.js'
import { hangingPicture } from '../src/hanging/texture.js'
import {
  hangingDefaults,
  hangingLimits,
  hangingPlant,
  hangingPlants,
  hangingStyles,
  maxHangingDabs,
  maxHangingPlants,
} from '../src/hanging/plants.js'
import { canvasMaterial } from './export.js'
import { packGLB } from './scene-pack.js'
import { sampleStep, terrainSample } from './scene-terrain.js'
import './scene-hanging.css'

const $ = (id) => document.getElementById(id)
const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v))

// World-space triangles of a geometry, kept with a search tree for picking.
const searches = new WeakMap()
function triangles(geometry) {
  const { index } = geometry,
    { position } = geometry.attributes
  const count = index?.count ?? position.count
  const out = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const v = index ? index.getX(i) : i
    out[3 * i] = position.getX(v)
    out[3 * i + 1] = position.getY(v)
    out[3 * i + 2] = position.getZ(v)
  }
  return out
}
function search(geometry) {
  if (!searches.has(geometry)) {
    const list = triangles(geometry)
    searches.set(geometry, { list, surface: createSurface(list) })
  }
  return searches.get(geometry)
}

const inverse = new T.Matrix4(),
  local = new T.Ray(),
  at = new T.Vector3()
// The ray keeps its length in local space, so distances of different parts compare directly.
function hitPart(ray, geometry, matrix, far) {
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  inverse.copy(matrix).invert()
  local.origin.copy(ray.origin).applyMatrix4(inverse)
  local.direction.copy(ray.direction).transformDirection(inverse)
  if (!local.intersectBox(geometry.boundingBox, at)) return null
  const e = inverse.elements,
    { x, y, z } = ray.direction
  const hit = search(geometry).surface.raycast(
    ...local.origin.toArray(),
    e[0] * x + e[4] * y + e[8] * z,
    e[1] * x + e[5] * y + e[9] * z,
    e[2] * x + e[6] * y + e[10] * z,
    far,
  )
  if (!hit) return null
  const normal = new T.Vector3(hit.nx, hit.ny, hit.nz).applyNormalMatrix(
    new T.Matrix3().getNormalMatrix(matrix),
  )
  if (normal.dot(ray.direction) > 0) normal.negate()
  return { distance: hit.distance, point: ray.at(hit.distance, new T.Vector3()), normal }
}

export function toWorld(entity, area) {
  const pose = new T.Object3D()
  pose.position.fromArray(entity.position)
  pose.rotation.set(...entity.rotation)
  pose.scale.fromArray(entity.scale)
  pose.updateMatrix()
  const turn = new T.Matrix3().getNormalMatrix(pose.matrix),
    size = Math.cbrt(Math.abs(pose.matrix.determinant()))
  return area.map(([x, y, z, nx, ny, nz, r]) => [
    ...new T.Vector3(x, y, z).applyMatrix4(pose.matrix).toArray(),
    ...new T.Vector3(nx, ny, nz).applyNormalMatrix(turn).toArray(),
    clamp(r * size, hangingLimits.brush),
  ])
}

async function encode(mesh) {
  const copy = new T.Mesh(mesh.geometry, canvasMaterial(mesh.material))
  copy.name = mesh.name
  try {
    return await packGLB(new Uint8Array(await new GLTFExporter().parseAsync(copy, { binary: true })))
  } finally {
    for (const key of ['map', 'normalMap', 'roughnessMap']) copy.material[key].dispose()
    copy.material.dispose()
  }
}

// Draws a short strand of the plant for its button.
function portrait(canvas, plant, colour) {
  const size = canvas.width
  const ctx = canvas.getContext('2d')
  const image = (tile) => {
    const data = hangingPicture(plant.name, tile, 48, colour)
    if (!data) return
    const part = document.createElement('canvas')
    part.width = part.height = 48
    part.getContext('2d').putImageData(new ImageData(data.data, 48, 48), 0, 0)
    return part
  }
  const leaf = image(0),
    flower = image(2)
  const stamp = (part, x, y, turn, scale) => {
    ctx.save()
    ctx.translate(x * size, y * size)
    ctx.rotate(turn)
    ctx.scale(scale, scale)
    ctx.shadowColor = '#0006'
    ctx.shadowBlur = 3
    ctx.drawImage(part, -24, -48)
    ctx.restore()
  }
  ctx.clearRect(0, 0, size, size)
  const small = plant.size < 0.03
  for (const [x, y, turn, scale] of small
    ? [[0.2, 0.3, 2.4, 0.5], [0.55, 0.3, -2.5, 0.5], [0.8, 0.4, 2.6, 0.5], [0.3, 0.55, 2.7, 0.5], [0.62, 0.62, -2.7, 0.5], [0.45, 0.42, 3.1, 0.5]]
    : [[0.3, 0.12, 2.5, 0.85], [0.72, 0.16, -2.6, 0.85], [0.5, 0.34, 3.1, 0.95]])
    stamp(leaf, x, y, turn, (scale * size) / 72)
  if (!flower) return
  const bloom = plant.flower.form === 'bracts' ? [[0.5, 0.74, 0, 0.6], [0.5, 0.74, 2.1, 0.6], [0.5, 0.74, -2.1, 0.6]] : [[0.64, 0.92, 0, 0.72]]
  for (const [x, y, turn, scale] of bloom) stamp(flower, x, y, turn, (scale * size) / 72)
}

export function install(ctx) {
  const host = $('hangingPanel')
  const settings = { ...hangingDefaults, plants: [{ name: hangingPlants[0].name, amount: 1 }] }
  let current = null,
    stroke = null,
    serial = 0,
    running = null,
    thinned = false,
    wanted = null
  const inspector = document.createElement('button')
  inspector.id = 'editHanging'
  inspector.textContent = 'Edit hanging plants…'
  inspector.hidden = true
  $('sceneMakePrefab').parentElement.append(inspector)

  const prefabOf = (entity) => ctx.current().prefabs.find((p) => p.id === entity?.prefab)
  const entityOf = (id) => ctx.current().entities.find((e) => e.id === id)
  const plantings = () => ctx.current().entities.filter((e) => !e.hidden && prefabOf(e)?.hanging)

  // Picking and collision ------------------------------------------------------
  function* parts() {
    const matrix = new T.Matrix4()
    for (const mesh of ctx.props().children) {
      if (!mesh.isInstancedMesh) continue
      const hanging = !!mesh.geometry.attributes._hang
      mesh.updateMatrixWorld()
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        yield { geometry: mesh.geometry, matrix: matrix.premultiply(mesh.matrixWorld), hanging, id: mesh.userData.entityIds[i] }
      }
    }
    const forest = ctx.forest(),
      pose = new T.Object3D()
    for (const item of forest?.plan.instances ?? []) {
      const bark = forest.models[item.model]?.children[0]
      if (!bark?.geometry?.attributes.position) continue
      pose.position.set(item.x, item.y ?? 0, item.z)
      pose.rotation.set(...(item.rotation ?? [0, item.yaw, 0]))
      pose.scale.set(item.width, item.height, item.depth)
      pose.updateMatrix()
      yield { geometry: bark.geometry, matrix: pose.matrix, hanging: false, id: item.id }
    }
  }
  function hit(ray, plants = false) {
    let best = null
    const ground = ctx.landHit(ray)
    if (ground) {
      const t = ctx.current().terrain,
        d = sampleStep(t) / 2,
        { x, z } = ground
      const normal = new T.Vector3(
        terrainSample(t, x - d, z) - terrainSample(t, x + d, z),
        2 * d,
        terrainSample(t, x, z - d) - terrainSample(t, x, z + d),
      ).normalize()
      best = { distance: ray.origin.distanceTo(ground), point: ground, normal }
    }
    for (const part of parts()) {
      if (part.hanging !== plants && part.hanging) continue
      const next = hitPart(ray, part.geometry, part.matrix, best?.distance ?? Infinity)
      if (next) best = { ...next, id: part.id, hanging: part.hanging }
    }
    return best
  }
  // Clicks go through the gaps of a curtain to the wall behind it.
  function touches(entity, ray) {
    for (const part of parts())
      if (part.id === entity.id && hitPart(ray, part.geometry, part.matrix, Infinity)) return true
    return false
  }

  // Everything the plants can meet: props, trunks and the ground around the painted area.
  function surroundings(area, length) {
    const box = new T.Box3(),
      p = new T.Vector3()
    for (const [x, y, z, , , , r] of area) {
      box.expandByPoint(p.set(x - r, y - r, z - r))
      box.expandByPoint(p.set(x + r, y + r, z + r))
    }
    box.min.x -= 1.2
    box.min.z -= 1.2
    box.max.x += 1.2
    box.max.z += 1.2
    box.max.y += 1
    box.min.y -= length + 0.3
    const lists = [],
      bounds = new T.Box3()
    let total = 0
    const keep = (list) => {
      lists.push(list)
      total += list.length
    }
    for (const { geometry, matrix, hanging } of parts()) {
      if (hanging) continue
      if (!geometry.boundingBox) geometry.computeBoundingBox()
      if (!bounds.copy(geometry.boundingBox).applyMatrix4(matrix).intersectsBox(box)) continue
      const source = search(geometry).list,
        e = matrix.elements,
        out = []
      const v = new Float64Array(9)
      for (let i = 0; i < source.length; i += 9) {
        for (let k = 0; k < 9; k += 3) {
          const x = source[i + k],
            y = source[i + k + 1],
            z = source[i + k + 2]
          v[k] = e[0] * x + e[4] * y + e[8] * z + e[12]
          v[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]
          v[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
        }
        if (
          Math.max(v[0], v[3], v[6]) < box.min.x || Math.min(v[0], v[3], v[6]) > box.max.x ||
          Math.max(v[1], v[4], v[7]) < box.min.y || Math.min(v[1], v[4], v[7]) > box.max.y ||
          Math.max(v[2], v[5], v[8]) < box.min.z || Math.min(v[2], v[5], v[8]) > box.max.z
        )
          continue
        for (let k = 0; k < 9; k++) out.push(v[k])
      }
      keep(out)
    }
    const t = ctx.current().terrain,
      half = t.size / 2,
      height = (x, z) => terrainSample(t, x, z)
    const low = [Math.max(-half, box.min.x), Math.max(-half, box.min.z)],
      high = [Math.min(half, box.max.x), Math.min(half, box.max.z)]
    if (low[0] < high[0] && low[1] < high[1]) {
      const cells = [0, 1].map((k) => Math.min(160, Math.max(1, Math.ceil((high[k] - low[k]) / sampleStep(t)))))
      const list = []
      const point = (i, j) => {
        const x = low[0] + ((high[0] - low[0]) * i) / cells[0],
          z = low[1] + ((high[1] - low[1]) * j) / cells[1]
        return [x, height(x, z), z]
      }
      for (let j = 0; j < cells[1]; j++)
        for (let i = 0; i < cells[0]; i++) {
          const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i, j + 1), point(i + 1, j + 1)]
          list.push(...a, ...c, ...b, ...b, ...c, ...d)
        }
      keep(list)
    }
    const all = new Float32Array(total)
    let offset = 0
    for (const list of lists) {
      all.set(list, offset)
      offset += list.length
    }
    return { surface: createSurface(all), height }
  }

  // Growing ----------------------------------------------------------------------
  function title(plants) {
    const [first, ...others] = plants
    return others.length ? `${first.name} + ${others.length}` : first.name
  }
  // Only the latest request matters while an earlier one still grows.
  function grow(request) {
    wanted = request
    running ??= (async () => {
      try {
        while (wanted) {
          const next = wanted
          wanted = null
          await plant(next)
        }
      } finally {
        running = null
        status()
      }
    })()
    return running
  }
  async function plant({ area, entity: id, options }) {
    const turn = ++serial
    status('Growing…')
    // Let the painted area and this message appear first.
    await new Promise((done) => setTimeout(done, 20))
    let mesh
    try {
      const { surface, height } = surroundings(area, options.length)
      mesh = createHangingPlants({ ...options, area }, surface, height)
      if (!mesh) return ctx.notify('No room for plants here. Paint a larger area or raise the thickness.')
      const bytes = await encode(mesh)
      if (!ctx.editable()) return
      const replace = id && entityOf(id)
      const [entity] = (await ctx.placeProp({
        name: title(options.plants),
        bytes,
        placements: [{ position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 }],
        ...(replace && { replace }),
        hanging: { ...options, area },
        quiet: true,
        cancelled: () => turn !== serial,
      })) ?? []
      if (!entity) return
      current = entity.id
      // A second stroke may already wait. It belongs to the same plants.
      if (wanted && !wanted.fresh) wanted.entity = current
      thinned = mesh.stats.thinned
    } catch (error) {
      ctx.notify(error.message)
    } finally {
      mesh?.dispose()
      if (!wanted) dots([])
      ctx.invalidate()
    }
  }
  const snapshot = () => structuredClone(settings)
  function area() {
    const entity = entityOf(current)
    const saved = prefabOf(entity)?.hanging
    return saved ? toWorld(entity, saved.area) : null
  }
  // A new setting regrows the plants that are being edited.
  function changed() {
    draw()
    const painted = wanted?.area ?? area()
    if (painted) grow({ area: painted, entity: current, options: snapshot() })
  }

  // Painting ----------------------------------------------------------------------
  const material = new T.MeshBasicMaterial({ color: 0x8fe06a, transparent: true, opacity: 0.28, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
  const spots = new T.InstancedMesh(new T.CircleGeometry(1, 24), material, maxHangingDabs)
  spots.count = 0
  spots.frustumCulled = false
  spots.name = 'Hanging plant area'
  const ring = new T.Mesh(
    new T.RingGeometry(0.94, 1, 48),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false, side: T.DoubleSide }),
  )
  ring.renderOrder = 11
  ring.visible = false
  ctx.world.add(spots, ring)
  const forward = new T.Vector3(0, 0, 1),
    pose = new T.Object3D()
  function lay(object, [x, y, z, nx, ny, nz, r]) {
    const normal = new T.Vector3(nx, ny, nz)
    object.position.set(x, y, z).addScaledVector(normal, 0.01)
    object.quaternion.setFromUnitVectors(forward, normal)
    object.scale.setScalar(r)
  }
  function dots(list) {
    spots.count = list.length
    list.forEach((dab, i) => {
      lay(pose, dab)
      pose.updateMatrix()
      spots.setMatrixAt(i, pose.matrix)
    })
    spots.instanceMatrix.needsUpdate = true
  }
  const radius = () => +fields.brush.value
  const dabOf = ({ point, normal }) => [...point.toArray(), ...normal.toArray(), radius()]

  function start(tool, ray) {
    if (tool === 'hang' && !settings.plants.length) return ctx.notify('Pick at least one plant first.')
    stroke = { tool, dabs: [], gone: new Map(), last: null }
    move(ray)
  }
  function move(ray, tool = stroke?.tool) {
    const found = ray && hit(ray, tool === 'trim')
    ring.visible = !!found
    if (found) {
      lay(ring, dabOf(found))
      ring.material.color.set(tool === 'trim' ? 0xff8a6a : 0xffffff)
    }
    ctx.invalidate()
    if (!stroke) return
    if (!found) return void (stroke.last = null)
    // A fast drag still paints one continuous band.
    const from = stroke.last,
      steps = from ? Math.min(24, Math.ceil(from.point.distanceTo(found.point) / (radius() * 0.6))) : 1
    for (let i = 1; i <= steps; i++) {
      let next = found
      if (i < steps) {
        const direction = from.ray.direction.clone().lerp(ray.direction, i / steps).normalize()
        next = hit(new T.Ray(ray.origin, direction), stroke.tool === 'trim')
      }
      if (next) dab(next)
    }
    stroke.last = { point: found.point.clone(), ray: ray.clone() }
  }
  function dab(found) {
    const next = dabOf(found)
    if (stroke.tool === 'trim') return trim(next)
    const near = (d) =>
      Math.hypot(d[0] - next[0], d[1] - next[1], d[2] - next[2]) < radius() * 0.5 &&
      d[3] * next[3] + d[4] * next[4] + d[5] * next[5] > 0.5
    if (stroke.dabs.length < maxHangingDabs && !stroke.dabs.some(near)) {
      stroke.dabs.push(next)
      dots(stroke.dabs)
    }
  }
  // Touching a strand removes the place it grows from.
  function trim([x, y, z, , , , r]) {
    for (const entity of plantings()) {
      const { hanging } = prefabOf(entity)
      if (!stroke.gone.has(entity)) stroke.gone.set(entity, { all: toWorld(entity, hanging.area), hanging })
      const item = stroke.gone.get(entity)
      const falls = hanging.style === 'Climb' ? 0 : hanging.length * 0.8
      item.left = (item.left ?? item.all).filter(([a, b, c]) => {
        const height = Math.max(b - falls, Math.min(b, y))
        return Math.hypot(a - x, height - y, c - z) > r
      })
    }
    dots([...stroke.gone.values()].flatMap((item) => item.all.filter((d) => !item.left.includes(d))).slice(0, maxHangingDabs))
  }
  async function finish(commit) {
    const done = stroke
    stroke = null
    if (!done) return
    if (!commit) return dots([])
    if (done.tool === 'trim') {
      const cut = [...done.gone].filter(([, { all, left }]) => left.length < all.length)
      dots([])
      if (running) await running
      const empty = cut.filter(([, { left }]) => !left.length).map(([e]) => entityOf(e.id)).filter(Boolean)
      if (empty.length) ctx.run({ entities: empty.map((e) => [e, null]) })
      for (const [entity, { left, hanging }] of cut) {
        if (!left.length || !entityOf(entity.id)) continue
        const { area: _, ...options } = hanging
        await grow({ area: left, entity: entity.id, options })
      }
      return status()
    }
    if (!done.dabs.length) return
    // Paint close to the plants that are being edited to extend them. Elsewhere, start new ones.
    const before = wanted?.area ?? pending ?? area()
    const joins = !thinned && before?.some((a) => done.dabs.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1.5))
    const full = joins && before.length + done.dabs.length > maxHangingDabs
    const painted = joins && !full ? [...before, ...done.dabs] : done.dabs
    const fresh = !joins || full
    if (fresh) {
      if (running) await running
      current = null
      thinned = false
    }
    pending = painted
    await grow({ area: painted, entity: current, options: snapshot(), fresh })
    pending = null
  }
  let pending = null

  // Panel --------------------------------------------------------------------------
  const fields = {}
  const units = {
    brush: (v) => `${v < 1 ? Math.round(v * 100) + ' cm' : v.toFixed(1) + ' m'}`,
    length: (v) => `${v.toFixed(1)} m`,
    density: (v) => `${Math.round(v * 100)}%`,
    size: (v) => `${Math.round(v * 100)}%`,
    flowers: (v) => (v ? `${Math.round(v * 100)}%` : 'None'),
    uneven: (v) => `${Math.round(v * 100)}%`,
  }
  // Short lengths and small brushes need most of the slider's travel.
  function slider(parent, name, label, step, max = hangingLimits[name][1]) {
    const row = document.createElement('label'),
      input = document.createElement('input'),
      output = document.createElement('output')
    Object.assign(input, { type: 'range', min: hangingLimits[name][0], max, step, name: 'hanging-' + name })
    input.value = name === 'brush' ? 0.25 : settings[name]
    row.append(label, input, output)
    parent.append(row)
    const show = () => (output.value = units[name](+input.value))
    input.addEventListener('input', () => {
      show()
      if (name === 'brush') ring.visible = false
    })
    if (name !== 'brush')
      input.addEventListener('change', () => {
        settings[name] = +input.value
        changed()
      })
    fields[name] = input
    fields[name].show = show
    show()
  }
  host.innerHTML = `<div id="hangingPlants" role="group" aria-label="Hanging plants"></div><div id="hangingMix"></div><div id="hangingSliders"></div>
    <details><summary>More options</summary><div id="hangingMore"></div></details>
    <div class="dockActions"><button id="hangingShuffle" title="Grow the same plants another way">New shape</button><button id="hangingNew" title="Keep these plants and start others">Start new plants</button></div>
    <p class="sceneEmpty" id="hangingStatus" aria-live="polite"></p>`
  const cards = new Map()
  for (const plant of hangingPlants) {
    const card = document.createElement('button'),
      picture = document.createElement('canvas'),
      label = document.createElement('span')
    card.type = 'button'
    card.title = plant.latin
    card.dataset.plant = plant.name
    picture.width = picture.height = 72
    label.textContent = plant.name
    card.append(picture, label)
    card.onclick = () => {
      const list = settings.plants,
        i = list.findIndex((p) => p.name === plant.name)
      if (i >= 0) {
        if (list.length === 1) return ctx.notify('Keep at least one plant.')
        list.splice(i, 1)
      } else {
        if (list.length >= maxHangingPlants) return ctx.notify('Pick up to six plants at once.')
        list.push({ name: plant.name, amount: plant.flower ? 0.5 : 1 })
      }
      changed()
    }
    cards.set(plant.name, { card, picture, plant })
    $('hangingPlants').append(card)
  }
  slider($('hangingSliders'), 'brush', 'Brush size', 0.05, 2)
  slider($('hangingSliders'), 'length', 'Length', 0.1, 6)
  slider($('hangingSliders'), 'density', 'Thickness', 0.05)
  slider($('hangingSliders'), 'flowers', 'Flowers', 0.05)
  slider($('hangingMore'), 'size', 'Leaf size', 0.05)
  slider($('hangingMore'), 'uneven', 'Uneven ends', 0.05)
  const style = document.createElement('select')
  for (const name of hangingStyles) style.add(new Option(name, name))
  const styleRow = document.createElement('label')
  styleRow.append('Growth', style)
  $('hangingMore').append(styleRow)
  style.onchange = () => {
    settings.style = style.value
    changed()
  }
  $('hangingShuffle').onclick = () => {
    settings.seed = Math.floor(Math.random() * 1000000)
    changed()
  }
  $('hangingNew').onclick = () => {
    current = null
    status()
  }
  function picture(name) {
    const card = cards.get(name)
    portrait(card.picture, card.plant, settings.plants.find((p) => p.name === name)?.colour)
  }
  function draw() {
    for (const [name, { card }] of cards)
      card.ariaPressed = String(settings.plants.some((p) => p.name === name))
    const mix = $('hangingMix')
    mix.replaceChildren()
    for (const item of settings.plants) {
      const { flower } = hangingPlant.get(item.name)
      if (settings.plants.length < 2 && !flower) continue
      const row = document.createElement('div'),
        name = document.createElement('span')
      name.textContent = item.name
      row.append(name)
      if (flower) {
        const colour = Object.assign(document.createElement('input'), { type: 'color', value: item.colour ?? flower.colour })
        colour.title = 'Flower colour'
        colour.setAttribute('aria-label', 'Flower colour')
        colour.onchange = () => {
          item.colour = colour.value
          picture(item.name)
          changed()
        }
        row.append(colour)
      }
      if (settings.plants.length > 1) {
        const amount = Object.assign(document.createElement('input'), { type: 'range', min: 0.05, max: 1, step: 0.05 })
        amount.value = item.amount
        amount.title = 'Amount'
        amount.setAttribute('aria-label', 'Amount')
        amount.onchange = () => {
          item.amount = +amount.value
          changed()
        }
        row.append(amount)
      }
      mix.append(row)
    }
    mix.hidden = !mix.childElementCount
    for (const [name, input] of Object.entries(fields)) {
      if (name !== 'brush') input.value = settings[name]
      input.show()
    }
    fields.flowers.parentElement.hidden = !settings.plants.some((p) => hangingPlant.get(p.name).flower)
    fields.length.parentElement.hidden =
      settings.style === 'Climb' ||
      (settings.style === 'Automatic' && settings.plants.every((p) => hangingPlant.get(p.name).habit === 'climb'))
    style.value = settings.style
  }
  function status(text) {
    const editing = entityOf(current)
    $('hangingNew').disabled = !editing
    $('hangingStatus').textContent =
      text ??
      (editing
        ? thinned
          ? 'These plants are full. Your next stroke starts new ones.'
          : 'Paint more, or change any setting. The plants grow again.'
        : 'Pick plants, then drag over a wall, railing, ledge, tree trunk or the ground.')
  }
  function edit(entity) {
    const saved = prefabOf(entity)?.hanging
    if (!saved) return
    const { area: _, ...options } = structuredClone(saved)
    Object.assign(settings, options)
    current = entity.id
    for (const p of settings.plants) picture(p.name)
    draw()
    status()
  }
  const selection = () => {
    const [item, other] = ctx.selected()
    return !other && prefabOf(item)?.hanging ? item : null
  }
  inspector.onclick = () => {
    const entity = selection()
    if (!entity || !ctx.editable()) return
    edit(entity)
    ctx.paint('hang')
  }
  let pictured = false
  draw()
  status()

  return {
    hit,
    touches,
    start,
    move,
    finish,
    // Opening the tool with plants selected edits those plants.
    open() {
      const entity = selection()
      if (entity && entity.id !== current) edit(entity)
      if (!pictured) {
        pictured = true
        for (const name of cards.keys()) setTimeout(() => picture(name))
      }
      status()
    },
    resize(factor) {
      fields.brush.value = clamp(radius() * factor, hangingLimits.brush)
      fields.brush.show()
      ring.scale.setScalar(radius())
      ctx.invalidate()
    },
    hide() {
      stroke = null
      dots([])
      ring.visible = false
    },
    refresh() {
      inspector.hidden = !selection() || !ctx.editable()
      if (current && !entityOf(current) && !running) current = null
      if (!running) status()
    },
    exit() {
      serial++
      wanted = null
      current = null
      this.hide()
    },
    idle: () => running ?? Promise.resolve(),
  }
}
