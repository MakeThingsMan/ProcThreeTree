import * as T from 'three'
import { clamp, sampleStep, terrainSample } from './scene-terrain.js'
import {
  bakeRootNetwork,
  inspectRootNetwork,
  readRootNetwork,
  rootAngle,
} from './scene-root-network-bake.js'

export { readRootNetwork }

const wood = new T.Color(0xffb478)
const graftColor = new T.Color(0xffe35a)
const hyphaColor = new T.Color(0x4be7ff)

// One indexed mesh per occupied tile. Triangular sections keep thin roots
// visible from the side as well as from above, without per-root scene nodes.
export function rootTileGeometry(state, baked) {
  const {
    terrain,
    trees,
    settings: { reach, depth },
  } = state
  const steps = 2 * clamp(Math.ceil(reach / sampleStep(terrain)), 3, 8)
  const links = baked.rows.reduce((n, [, , graft, fungus]) => n + !!graft + !!fungus, 0)
  const paths = baked.rows.length * 4 + links
  const segments = baked.rows.length * (3 * steps + steps / 2) + links * steps * 2
  const vertices = (segments + paths) * 3
  const positions = new Float32Array(vertices * 3)
  const colors = new Uint8Array(vertices * 3)
  const indices = vertices > 65535 ? new Uint32Array(segments * 18) : new Uint16Array(segments * 18)
  let vertex = 0,
    index = 0

  function ring(x, z, burial, nx, nz, radius, color, first) {
    const start = vertex
    for (let side = 0; side < 3; side++) {
      const offset = [0, 0.866, -0.866][side] * radius
      const px = x + nx * offset,
        pz = z + nz * offset
      const y = terrainSample(terrain, px, pz) - burial - radius * (side ? 1.5 : 0)
      const p = vertex * 3
      positions[p] = px
      positions[p + 1] = y
      positions[p + 2] = pz
      const light = side ? 155 : 255
      colors[p] = color.r * light
      colors[p + 1] = color.g * light
      colors[p + 2] = color.b * light
      if (!first) {
        const next = start + ((side + 1) % 3)
        indices[index++] = vertex - 3
        indices[index++] = next - 3
        indices[index++] = vertex
        indices[index++] = vertex
        indices[index++] = next - 3
        indices[index++] = next
      }
      vertex++
    }
  }

  function root(x, z, angle, length, radius, branch) {
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    const count = branch ? steps / 2 : steps
    for (let i = 0; i <= count; i++) {
      const t = i / count
      const bend = Math.sin(Math.PI * t) * length * 0.1
      const px = x + dx * t * length - dz * bend
      const pz = z + dz * t * length + dx * bend
      const burial = depth * (branch ? 0.75 + t * 0.55 : 0.5 + t * 0.5)
      ring(px, pz, burial, -dz, dx, radius * (1 - t * 0.91), wood, i === 0)
    }
  }

  function link(a, b, fungus) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      length = Math.hypot(dx, dz)
    const nx = -dz / length,
      nz = dx / length
    for (let i = 0; i <= steps * 2; i++) {
      const t = i / (steps * 2)
      const middle = 2 * Math.min(t, 1 - t)
      const bend = Math.sin(Math.PI * t * (fungus ? 3 : 1)) * length * 0.075
      const x = a.x + dx * t + nx * bend,
        z = a.z + dz * t + nz * bend
      // The fine filament joins two tapering feeder roots. Grafts have
      // continuous woody tissue with a slight swelling at contact.
      const filament = fungus && middle >= 0.5
      const radius = fungus
        ? Math.max(0.026, 0.095 - middle * 0.15)
        : 0.135 - 0.08 * middle + (i === steps ? 0.035 : 0)
      ring(
        x,
        z,
        depth * (0.5 + middle * 0.5),
        nx,
        nz,
        radius,
        filament ? hyphaColor : fungus ? wood : graftColor,
        i === 0,
      )
    }
  }

  for (const [id, fan, graft, fungus] of baked.rows) {
    const tree = trees.get(id)
    const radius = clamp(tree.radius * 0.45, 0.065, 0.2)
    for (let i = 0; i < 3; i++) {
      const angle = rootAngle(fan, i)
      const length = reach * (0.25 + ((fan >>> (8 * (i + 1))) & 255) / 340)
      root(tree.x, tree.z, angle, length, radius, false)
      if (i === 0) {
        const dx = Math.cos(angle),
          dz = Math.sin(angle)
        root(
          tree.x + (dx * 0.5 - dz * 0.1) * length,
          tree.z + (dz * 0.5 + dx * 0.1) * length,
          angle - 0.8,
          length * 0.55,
          radius * 0.38,
          true,
        )
      }
    }
    if (graft) link(tree, trees.get(graft), false)
    if (fungus) link(tree, trees.get(fungus), true)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3, true))
  geometry.setIndex(new T.BufferAttribute(indices, 1))
  return geometry
}

function overlay(world) {
  const meshes = new Map()
  let material
  return function sync(state) {
    const visible = new Set()
    if (state?.settings.xray) {
      for (const tile of state.tiles.values()) if (tile.cached) visible.add(tile.cached)
    }
    for (const [tile, mesh] of meshes) {
      if (visible.has(tile)) continue
      world.remove(mesh)
      mesh.geometry.dispose()
      meshes.delete(tile)
    }
    if (!visible.size) {
      material?.dispose()
      material = null
      return
    }
    material ??= new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
    for (const tile of visible) {
      if (meshes.has(tile)) continue
      const mesh = new T.Mesh(rootTileGeometry(state, tile), material)
      mesh.name = 'Root network X-ray'
      mesh.renderOrder = 5
      meshes.set(tile, mesh)
      world.add(mesh)
    }
  }
}

export function install(ctx) {
  const panel = document.createElement('details')
  panel.innerHTML = `<summary>Root network</summary>
    <div class="dockActions"><button type="button" data-add>Add root network</button></div>
    <div data-settings>
      <label>Root reach (m)<input name="reach" type="number" min="0.5" max="4" step="any"></label>
      <label>Burial depth (m)<input name="depth" type="number" min="0.1" max="2" step="any"></label>
      <label>Same-species grafts<input name="grafts" type="checkbox"></label>
      <label>Mycorrhizal links<input name="mycorrhiza" type="checkbox"></label>
      <label>X-ray roots<input name="xray" type="checkbox"></label>
      <p class="sceneEmpty">Gold shows potential grafts. Cyan shows illustrative fungal links.</p>
      <p class="sceneEmpty" role="status"></p>
      <div class="dockActions"><button type="button" data-bake>Bake</button><button type="button" data-remove>Remove</button></div>
    </div>`
  ctx.inspector.append(panel)
  const add = panel.querySelector('[data-add]'),
    remove = panel.querySelector('[data-remove]')
  const controls = panel.querySelector('[data-settings]'),
    bake = panel.querySelector('[data-bake]')
  const status = panel.querySelector('[role=status]'),
    title = panel.querySelector('summary')
  const inputs = panel.querySelectorAll('input')
  const sync = overlay(ctx.world)
  let last, state
  function change(next) {
    if (!ctx.playing()) ctx.run({ settings: { rootNetwork: [ctx.current().rootNetwork ?? null, next] } })
  }
  add.onclick = () => change(readRootNetwork({}))
  remove.onclick = () => change(null)
  for (const input of inputs)
    input.onchange = () => {
      if (!input.checkValidity() || !input.value) return refresh()
      const value = input.type === 'checkbox' ? input.checked : +input.value
      change({ ...ctx.current().rootNetwork, [input.name]: value })
    }
  bake.onclick = () => {
    if (ctx.playing()) return
    const scene = ctx.current()
    const { network, stats } = bakeRootNetwork(state ?? inspectRootNetwork(scene))
    if (network === scene.rootNetwork) return
    if (
      ctx.sceneByteLimit &&
      new Blob([JSON.stringify({ ...ctx.pack(), rootNetwork: network })]).size > ctx.sceneByteLimit
    )
      return ctx.notify('Root network exceeds the scene save limit. Remove assets and try again.')
    change(network)
    ctx.notify(
      `Root tiles · ${stats.updated} updated · ${stats.reused} reused · ${stats.removed} removed`,
    )
  }
  function exit() {
    last = state = null
    sync(null)
  }
  function refresh() {
    const scene = ctx.current(),
      settings = scene.rootNetwork
    panel.hidden = ctx.playing()
    add.parentElement.hidden = !!settings
    controls.hidden = !settings
    title.textContent = 'Root network'
    if (!settings || panel.hidden) return exit()
    for (const input of inputs) {
      if (input.type === 'checkbox') input.checked = settings[input.name]
      else input.value = settings[input.name]
    }
    if (
      last?.entities !== scene.entities ||
      last.prefabs !== scene.prefabs ||
      last.terrain !== scene.terrain ||
      last.rootNetwork !== settings
    ) {
      state = inspectRootNetwork(scene)
      sync(state)
      last = scene
    }
    const stale = state.dirty + state.removed
    bake.textContent = settings.bake ? 'Update' : 'Bake'
    bake.disabled = settings.bake ? stale === 0 : !state.trees.size
    if (settings.bake && stale) title.textContent += ' · Out of date'
    status.textContent = settings.bake
      ? `${state.bakedTrees} of ${state.trees.size} trees · ${state.graftCount} grafts · ${state.fungusCount} fungal links · ${stale} stale tiles`
      : `${state.trees.size} visible trees · Ready to bake`
  }
  return { refresh, exit }
}
