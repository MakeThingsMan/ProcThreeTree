import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { ThreeJSTreeGen, createMeshLOD } from '../src/index.js'
import { download, exportGroup } from './export.js'
import { exportCutout } from './preferences.js'
import { sampleStep, terrainSample } from './scene-terrain.js'
import { piece, pickWood, harvest, saw, separate, showAge, simulate, woodGLB } from './wood-pieces.js'
import { advanceDamage, applyDamage, breakPlane, condition, passes } from './wood-damage.js'
import { woodTextures } from './wood-textures.js'
import { placePiece, restoreWood, saveWood, woodSource } from './wood-session.js'
import './scene-wood.css'

export function install(ctx) {
  const button = document.createElement('button')
  button.textContent = 'Cut into wood…'
  button.id = 'cutWood'
  document.getElementById('sceneMakePrefab').parentElement.append(button)
  function source() {
    const [item, other] = ctx.selected()
    if (other || !item?.prefab || !ctx.editable()) return
    const prefab = ctx.current().prefabs.find((p) => p.id === item.prefab)
    if (prefab?.recipe || prefab?.wood) return item
  }
  button.onclick = async () => {
    const entity = source()
    if (!entity) return
    button.disabled = true
    let textures
    try {
      await ctx.ready()
      textures = await woodTextures()
      if (entity !== source()) throw Error('Select one procedural tree or editable wood prefab.')
      workshop(ctx, entity, textures)
    } catch (error) {
      textures?.dispose()
      ctx.notify(error.message)
    } finally {
      button.disabled = false
    }
  }
  return {
    refresh() {
      const item = source()
      button.hidden = !item
      if (item)
        button.textContent = ctx.current().prefabs.find((p) => p.id === item.prefab).wood
          ? 'Edit wood…'
          : 'Cut into wood…'
    },
  }
}

function workshop(ctx, entity, textures) {
  const scene = ctx.current()
  const saved = scene.prefabs.find((p) => p.id === entity.prefab).wood
  const { scale: size, rotation, tint } = saved ?? entity
  const recipe = saved?.recipe ?? ctx.treeRecipe(entity)
  const cutout = saved?.cutout ?? exportCutout()
  const scale = new T.Vector3(...size)
  const origin = new T.Vector3(...entity.position)
  const ground = (x, z) => terrainSample(scene.terrain, x + origin.x, z + origin.z) - origin.y
  const tree = new ThreeJSTreeGen({ ...recipe, resolution: 512 })
  const reduced = createMeshLOD(tree, 0.25)
  const source = exportGroup(reduced, null, true, cutout)
  const bark = source.children.find((m) => m.name === 'bark')
  if (!bark) {
    reduced.dispose()
    tree.dispose()
    throw Error('This tree has no cuttable trunk.')
  }
  for (const mesh of source.children) {
    mesh.userData.woodKind = mesh === bark ? 'bark' : 'leaves'
    if (mesh !== bark && tint) mesh.material.color.multiply(new T.Color(...tint))
    for (const name of Object.keys(mesh.geometry.attributes))
      if (!['position', 'normal', 'uv', 'color'].includes(name)) mesh.geometry.deleteAttribute(name)
    mesh.geometry.scale(...size)
    mesh.geometry.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)))
  }
  const original = piece(source, 'Standing tree', true)
  original.index = 0
  const standing = { kind: 'tree', count: 1, length: 2 }
  let base = saved?.base ?? standing
  let cuts = saved?.cuts ?? []
  let pieces
  try {
    pieces = saved ? restoreWood(saved, original, tree, bark.material, entity) : [{ ...original }]
  } catch (error) {
    reduced.dispose()
    tree.dispose()
    throw error
  }
  const renderer = new T.WebGLRenderer({ antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const canvas = renderer.domElement
  const camera = new T.PerspectiveCamera(42, 1, 0.01, 20000)
  const world = new T.Scene()
  world.background = new T.Color(0xbecfd5)
  const light = new T.DirectionalLight(0xfff3d8, 2.65)
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  light.shadow.bias = -0.0003
  const stage = new T.Group()
  const radius = Math.max(
    10,
    original.halfSize.length() * 3,
    ...pieces.map((p) => p.position.length() + p.halfSize.length() + 2),
  )
  // Use the same grid lines and diagonals as terrainSample, including
  // narrow ridges that would disappear on a uniformly resampled floor.
  const step = sampleStep(scene.terrain)
  const axis = (center) => {
    const coords = [-radius]
    for (let i = 0; i < scene.terrain.resolution; i++) {
      const value = i * step - scene.terrain.size / 2 - center
      if (value > -radius && value < radius) coords.push(value)
    }
    coords.push(radius)
    return coords
  }
  const xs = axis(origin.x),
    zs = axis(origin.z)
  const terrain = new T.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1)
  const vertices = terrain.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const x = xs[i % xs.length],
      z = zs[Math.floor(i / xs.length)]
    vertices.setXYZ(i, x, ground(x, z), z)
  }
  terrain.computeVertexNormals()
  const floor = new T.Mesh(terrain, new T.MeshStandardMaterial({ color: 0x737d63, roughness: 1 }))
  floor.receiveShadow = true
  const gizmo = new TransformControls(camera, canvas)
  const orbit = new OrbitControls(camera, canvas)
  const outline = new T.Box3Helper(new T.Box3(), 0xffb455)
  const blade = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: 0xff912a,
      transparent: true,
      opacity: 0.45,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  blade.visible = false
  blade.renderOrder = 10
  gizmo.setSize(0.85)
  world.add(
    stage,
    light,
    light.target,
    floor,
    outline,
    blade,
    new T.HemisphereLight(0xfffcf5, 0x868998, 1.85),
    gizmo.getHelper(),
  )
  const dialog = document.createElement('dialog')
  dialog.className = 'wood-editor'
  dialog.innerHTML = `<header>
    <strong>Wood workshop</strong>
    <button data-tool="saw">Chainsaw</button>
    <button data-tool="translate">Move · W</button>
    <button data-tool="rotate">Rotate · E</button>
    <button name="frame" title="Frame selected piece">Frame · F</button>
    <button name="all">View all</button>
    <button name="undo">Undo</button>
    <button name="close">Close</button></header>
    <section><div class="wood-view"></div>
    <aside>
    <h3>Cut from tree</h3>
    <label>Length (m)<input name="length" type="number" min=".1" max="20" value="2" step=".1"></label>
    <label>Max pieces<input name="count" type="number" min="1" max="64" value="12"></label>
    <div><button name="logs">Logs</button><button name="sticks">Sticks</button></div>
    <button name="reset">Restore standing tree</button>
    <h3>Pieces</h3>
    <select size="4" name="pieces" aria-label="Wood pieces"></select>
    <div><label><input type="checkbox" name="fixed"> Pin</label><button name="delete">Delete</button></div>
    <h3>Environmental damage</h3>
    <select name="pass" aria-label="Damage pass">
      ${Object.entries(passes)
        .map(([id, label]) => `<option value="${id}">${label}</option>`)
        .join('')}
    </select>
    <label>Intensity (%)<input name="amount" type="number" min="1" max="100" value="60" required></label>
    <label><input type="checkbox" name="whole"> Apply to all pieces</label>
    <button name="apply">Apply pass</button>
    <p name="condition" aria-live="polite"></p>
    <div><button name="advance" title="Advance decay on all pieces">+1 year</button>
    <button name="fall">Skip to fall</button></div>
    <h3>Physics</h3>
    <label><input type="checkbox" name="auto" checked> Settle after cuts &amp; edits</label>
    <label>Seconds<input name="seconds" type="number" min="0.1" max="15" step=".1" value="6"></label>
    <div><button name="settle">Bake physics</button><button name="replay">Replay</button></div>
    <input name="time" type="range" aria-label="Physics frame" min="0" max="0" value="0">
    <label>Frame time<output name="clock">0.00 s</output></label>
    <h3>Surface weathering</h3>
    <label>Surface age<output name="age">Fresh</output></label>
    <input name="years" type="range" aria-label="Years elapsed" min="0" max="50" step=".25" value="0">
    <div><button name="fresh">Fresh</button><button name="dry">Dry</button><button name="aged">Deadwood</button></div>
    </aside></section>
    <footer><span role="status"></span><button name="export">Export GLB</button>
    <button name="save">Replace tree &amp; save prefab</button></footer>`
  const el = (name) => dialog.querySelector(`[name="${name}"]`)
  const host = dialog.querySelector('.wood-view')
  const hint = dialog.querySelector('[role=status]')
  host.append(canvas)
  document.body.append(dialog)
  dialog.showModal()
  const undo = []
  if (saved) {
    el('save').textContent = scene.entities.some((e) => e !== entity && e.prefab === entity.prefab)
      ? 'Save selection as new prefab'
      : 'Update wood prefab'
    el('years').value = saved.years
    el('length').value = base.length
    el('count').value = base.kind === 'tree' ? 12 : base.count
    showYears()
  }
  let selected = 0,
    tool = 'saw',
    frames = [],
    raf,
    playing = false,
    busy = false
  const draw = () => {
    if (!dialog.open) return
    const p = camera.position
    const minHeight = ground(p.x, p.z) + 0.05
    if (p.y < minHeight) {
      p.y = minHeight
      camera.lookAt(orbit.target)
    }
    outline.visible = !!stage.children[selected] && !playing
    if (outline.visible) outline.box.setFromObject(stage.children[selected], true)
    renderer.render(world, camera)
  }
  let firstSize = true
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (firstSize) frame()
    firstSize = false
    draw()
  })
  resize.observe(host)
  orbit.addEventListener('change', draw)
  function frame(node = stage) {
    if (!pieces.length) return
    const bounds = new T.Box3().setFromObject(node, true)
    bounds.getCenter(orbit.target)
    const size = bounds.getSize(new T.Vector3())
    const d = Math.max(0.3, Math.max(size.y, Math.hypot(size.x, size.z) / camera.aspect) * 1.7)
    if (node !== stage && size.x > size.y) camera.position.set(1, 0.42, 0.76)
    else if (size.z > size.y * 1.3) camera.position.set(1, 0.8, 0.4)
    else camera.position.set(0.55, 0.32, 1)
    camera.position.normalize().multiplyScalar(d).add(orbit.target)
    orbit.update()
    draw()
  }
  function select(index) {
    selected = index
    el('pieces').selectedIndex = index
    const item = pieces[index]
    el('fixed').checked = !!item?.fixed
    el('fixed').disabled = el('delete').disabled = !item
    showDamage(item)
    gizmo.detach()
    gizmo.enabled = tool !== 'saw' && !!item && !playing
    if (gizmo.enabled) gizmo.attach(stage.children[selected])
    draw()
  }
  function mode(next) {
    tool = next
    blade.visible = false
    if (tool !== 'saw') gizmo.setMode(tool)
    for (const button of dialog.querySelectorAll('[data-tool]'))
      button.ariaPressed = String(button.dataset.tool === tool)
    canvas.style.cursor = tool === 'saw' ? 'crosshair' : 'default'
    orbit.mouseButtons.LEFT = null
    orbit.mouseButtons.RIGHT = T.MOUSE.ROTATE
    orbit.mouseButtons.MIDDLE = T.MOUSE.PAN
    hint.textContent =
      tool === 'saw'
        ? 'Click wood to crosscut or drag a cut line · Right-drag to orbit'
        : 'Click a piece, then drag its handles · Right-drag to orbit'
    select(selected)
  }
  function releaseView() {
    for (const group of stage.children)
      for (const mesh of group.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    stage.clear()
  }
  function rebuild() {
    gizmo.detach()
    releaseView()
    pieces.forEach((p) => stage.add(showAge(p, +el('years').value, recipe.seed)))
    textures.apply(stage, +el('years').value, recipe.seed)
    stage.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = obj.receiveShadow = true
    })
    const bounds = new T.Box3().setFromObject(stage)
    const r = Math.max(1, bounds.getSize(new T.Vector3()).length())
    bounds.getCenter(light.target.position)
    light.position.set(1, 1.5, 0.8).multiplyScalar(r).add(light.target.position)
    Object.assign(light.shadow.camera, { left: -r, right: r, bottom: -r, top: r, far: r * 5 })
    light.shadow.camera.updateProjectionMatrix()
    light.shadow.normalBias = r * 0.001
    el('pieces').replaceChildren(
      ...pieces.map((p, i) => new Option(`${i + 1} · ${p.name}${p.fixed ? ' · pinned' : ''}`, i)),
    )
    el('save').disabled = el('export').disabled = el('settle').disabled = !pieces.length
    el('undo').disabled = !undo.length
    select(Math.min(selected, pieces.length - 1))
  }
  function stop() {
    cancelAnimationFrame(raf)
    playing = false
    el('replay').textContent = 'Replay'
  }
  function clearBake() {
    stop()
    frames = []
    el('time').max = 0
    el('clock').value = '0.00 s'
    el('replay').disabled = el('time').disabled = true
  }
  function checkpoint(keepBake = false) {
    undo.push({
      base,
      cuts,
      pieces: pieces.map((p) => ({
        ...p,
        position: p.position.clone(),
        quaternion: p.quaternion.clone(),
      })),
      selected,
      years: el('years').value,
      frameIndex: keepBake && frames.length ? +el('time').value : null,
    })
    if (undo.length > 12) undo.shift()
    if (keepBake) stop()
    else clearBake()
    el('undo').disabled = false
  }
  function seek(i) {
    el('time').value = i
    el('clock').value = `${(i / 30).toFixed(2)} s`
    frames[i].forEach(({ position, quaternion }, j) => {
      const p = pieces[j]
      stage.children[j].position.copy(p.position.fromArray(position))
      stage.children[j].quaternion.copy(p.quaternion.fromArray(quaternion))
    })
    draw()
  }
  function replay() {
    if (playing) {
      stop()
      select(selected)
      return
    }
    if (!frames.length) return
    playing = true
    gizmo.detach()
    el('replay').textContent = 'Pause'
    const start = performance.now()
    function advance() {
      const i = Math.min(frames.length - 1, Math.floor((performance.now() - start) * 0.03))
      seek(i)
      if (i < frames.length - 1) raf = requestAnimationFrame(advance)
      else {
        stop()
        select(selected)
      }
    }
    advance()
  }
  function bake(animate = true) {
    stop()
    const seconds = T.MathUtils.clamp(+el('seconds').value, 0.1, 15)
    frames = simulate(pieces, { ground, seconds, seed: recipe.seed })
    el('time').max = frames.length - 1
    el('replay').disabled = el('time').disabled = false
    if (animate) replay()
    else {
      seek(frames.length - 1)
      select(selected)
    }
  }
  function replace(items, kind, length) {
    checkpoint()
    const automatic = kind !== 'tree'
    base = { kind, length, count: items.length }
    cuts = []
    items.forEach((item, i) => {
      item.index = i
      if (automatic && pieces[selected]?.damage) item.damage = pieces[selected].damage
    })
    pieces = saved && !automatic ? items.map((item) => placePiece(item, entity)) : items
    selected = 0
    rebuild()
    mode(automatic ? 'translate' : 'saw')
    frame()
    if (automatic && el('auto').checked) bake()
  }
  for (const name of ['logs', 'sticks'])
    el(name).onclick = () => {
      try {
        const length = T.MathUtils.clamp(+el('length').value, 0.1, 20)
        const items = harvest(
          tree,
          bark.material,
          scale,
          name === 'sticks',
          length,
          T.MathUtils.clamp(Math.floor(+el('count').value), 1, 64),
          ground,
          saved ? (item) => placePiece(item, entity) : undefined,
        )
        replace(items, name, length)
      } catch (error) {
        hint.textContent = error.message
      }
    }
  el('reset').onclick = () =>
    replace(
      [{ ...original, position: initial.clone(), quaternion: new T.Quaternion(), fixed: true }],
      'tree',
      2,
    )
  const initial = original.position.clone()
  const intact = () => base.kind === 'tree' && cuts.length === 0 && pieces.length === 1
  function showDamage(item) {
    const d = item?.damage
    const { strength, years } = condition(d)
    el('apply').disabled = !item
    el('advance').disabled = !pieces.some((p) => p.damage && p.damage.decay < 1)
    el('fall').disabled = !intact() || !Number.isFinite(years)
    const labels = Object.entries(passes)
      .filter(([key]) => d?.[key])
      .map(([key, label]) => `${label} ${Math.round(d[key] * 100)}%`)
    if (d) {
      labels.push(`Strength ${Math.round(strength * 100)}%`)
      if (intact()) labels.push(`Fall in ${years} yr`)
    }
    el('condition').textContent = labels.join(' · ') || (item ? 'No damage' : 'No piece selected')
  }
  function damageStep(years) {
    if (!pieces.length) return
    const amount = +el('amount').value / 100
    if (!years && !el('amount').checkValidity()) return el('amount').reportValidity()
    if (playing) seek(frames.length - 1)
    const next = pieces.map((p, i) => {
      if (years) return p.damage ? advanceDamage(p.damage, years) : undefined
      if (!el('whole').checked && i !== selected) return p.damage
      return applyDamage(p.damage, el('pass').value, amount)
    })
    let parts, plane
    if (intact() && condition(next[0]).strength === 0) {
      const tree = { ...pieces[0], damage: next[0] }
      const surface = breakPlane(tree, initial, recipe, rotation, size)
      parts = separate(
        tree,
        surface,
        (local) => {
          plane = local
        },
        true,
      )
      if (!parts) {
        hint.textContent = 'No trunk at the break point. Cut manually with the chainsaw.'
        return
      }
    }
    checkpoint(!parts)
    if (parts) {
      recordCut(parts, plane, true)
      hint.textContent = 'Trunk fractured. Replay the fall or cut the pieces again.'
    } else {
      pieces.forEach((p, i) => {
        p.damage = next[i]
      })
      rebuild()
      hint.textContent = years
        ? `Decay advanced by ${years} yr on all pieces.`
        : `${passes[el('pass').value]} applied.`
    }
  }
  el('apply').onclick = () => damageStep(0)
  el('advance').onclick = () => damageStep(1)
  el('fall').onclick = () => damageStep(condition(pieces[0].damage).years)
  el('frame').onclick = () => frame(stage.children[selected])
  el('all').onclick = () => frame()
  el('pieces').onchange = () => select(el('pieces').selectedIndex)
  el('fixed').onchange = () => {
    checkpoint()
    pieces[selected].fixed = el('fixed').checked
    rebuild()
    if (el('auto').checked && !pieces[selected].fixed) bake(false)
  }
  el('delete').onclick = () => {
    checkpoint()
    pieces.splice(selected, 1)
    rebuild()
    if (pieces.length && el('auto').checked) bake(false)
  }
  el('settle').onclick = () => {
    checkpoint()
    bake()
  }
  el('replay').onclick = replay
  el('time').oninput = () => {
    stop()
    seek(+el('time').value)
    select(selected)
  }
  function showYears() {
    el('age').value = +el('years').value ? `${el('years').value} yr` : 'Fresh'
  }
  el('years').oninput = showYears
  el('years').onchange = () => {
    showYears()
    rebuild()
  }
  for (const [key, value] of [
    ['fresh', 0],
    ['dry', 5],
    ['aged', 50],
  ])
    el(key).onclick = () => {
      el('years').value = value
      el('years').onchange()
    }
  el('undo').onclick = () => {
    if (!undo.length) return
    const state = undo.pop()
    if (state.frameIndex !== null) stop()
    else clearBake()
    base = state.base
    cuts = state.cuts
    pieces = state.pieces
    selected = state.selected
    el('years').value = state.years
    showYears()
    rebuild()
    if (state.frameIndex !== null && frames.length) seek(state.frameIndex)
    frame()
  }
  gizmo.addEventListener('change', draw)
  gizmo.addEventListener('mouseDown', () => {
    checkpoint()
    orbit.enabled = false
  })
  gizmo.addEventListener('mouseUp', () => {
    orbit.enabled = true
    // TransformControls finishes its own pointer-up before we detach for replay.
    if (el('auto').checked && !pieces[selected].fixed) queueMicrotask(() => bake(false))
  })
  gizmo.addEventListener('objectChange', () => {
    const obj = stage.children[selected]
    pieces[selected].position.copy(obj.position)
    pieces[selected].quaternion.copy(obj.quaternion)
    draw()
  })
  const ray = new T.Raycaster()
  function hit(e) {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height),
      camera,
    )
    return pickWood(ray, stage, tool)
  }
  let startCut
  function aim(e) {
    const h = startCut?.hit ?? hit(e)
    blade.visible = !!h
    const normal = new T.Vector3(0, 1, 0)
    if (h) {
      normal.applyQuaternion(h.object.parent.quaternion)
      const dx = e.clientX - (startCut?.x ?? e.clientX),
        dy = e.clientY - (startCut?.y ?? e.clientY)
      if (Math.hypot(dx, dy) > 5) normal.set(dy, dx, 0).normalize().applyQuaternion(camera.quaternion)
      blade.position.copy(h.point)
      blade.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal)
      blade.scale.setScalar(Math.max(0.25, h.distance * 0.3))
    }
    draw()
    return normal
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || playing || gizmo.dragging || busy) return
    const h = hit(e)
    if (!h) return
    select(stage.children.indexOf(h.object.parent))
    if (tool === 'saw') {
      startCut = { hit: h, x: e.clientX, y: e.clientY }
      if (e.isTrusted) canvas.setPointerCapture(e.pointerId)
      aim(e)
    }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (tool === 'saw' && !playing && !busy && (!e.buttons || startCut)) aim(e)
  })
  canvas.addEventListener('pointerleave', () => {
    blade.visible = false
    draw()
  })
  canvas.addEventListener('pointercancel', () => {
    startCut = null
    blade.visible = false
    draw()
  })
  canvas.addEventListener('pointerup', (e) => {
    if (!startCut || e.button !== 0) return
    const normal = aim(e),
      point = startCut.hit.point
    startCut = null
    blade.visible = false
    draw()
    if (pieces.length >= 64) {
      hint.textContent = 'Maximum 64 pieces. Delete a piece first.'
      return
    }
    if (cuts.length >= 128) {
      hint.textContent = 'Maximum 128 cuts per prefab.'
      return
    }
    let plane
    const parts = saw(pieces[selected], point, normal, (local) => {
      plane = local
    })
    if (!parts) {
      hint.textContent = 'No cross-section. Cut through a thicker part of the wood.'
      return
    }
    checkpoint()
    recordCut(parts, plane)
  })
  function recordCut(parts, plane, fractured = false) {
    parts.forEach((part, side) => {
      part.index = base.count + 2 * cuts.length + side
    })
    cuts = [...cuts, { ...woodSource(pieces[selected]), plane, ...(fractured && { fractured }) }]
    pieces.splice(selected, 1, ...parts)
    rebuild()
    if (fractured || el('auto').checked) bake()
  }
  for (const button of dialog.querySelectorAll('[data-tool]'))
    button.onclick = () => mode(button.dataset.tool)
  dialog.onkeydown = (e) => {
    e.stopPropagation()
    if (e.target.matches('input,select') || busy || startCut) return
    const key = e.key.toLowerCase()
    if (key === 'w' || key === 'e') mode(key === 'w' ? 'translate' : 'rotate')
    if (key === 'f') frame(stage.children[selected])
    if (key === 'delete' || key === 'backspace') el('delete').click()
    if ((e.metaKey || e.ctrlKey) && key === 'z') el('undo').click()
  }
  async function save(place) {
    if (busy) return
    if (playing) seek(frames.length - 1)
    stop()
    select(selected)
    busy = dialog.inert = true
    try {
      const placement = saved && place ? entity : undefined
      const bytes = await woodGLB(stage.children, placement)
      const name = recipe.species + ' · Wood'
      if (!place) return download(bytes, name + '.glb')
      if (ctx.current() !== scene) throw Error('Scene changed. Export the model instead.')
      await ctx.placeProp({
        name,
        bytes,
        wood: saveWood(
          { version: 1, recipe, rotation, scale: size, tint, cutout, base, cuts },
          pieces,
          +el('years').value,
          placement,
        ),
        replace: entity,
        placements: [placement ?? { position: entity.position, rotation: [0, 0, 0], scale: 1 }],
      })
      dialog.close()
    } catch (error) {
      hint.textContent = error.message
    } finally {
      busy = dialog.inert = false
    }
  }
  el('export').onclick = () => save(false)
  el('save').onclick = () => save(true)
  el('close').onclick = () => dialog.close()
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault()
  }
  dialog.onclose = () => {
    stop()
    resize.disconnect()
    orbit.dispose()
    gizmo.dispose()
    releaseView()
    textures.dispose()
    for (const mesh of source.children) {
      for (const value of Object.values(mesh.material)) if (value?.isTexture) value.dispose()
      mesh.material.dispose()
    }
    for (const obj of [floor, blade, outline]) {
      obj.geometry.dispose()
      obj.material.dispose()
    }
    light.shadow.dispose()
    reduced.dispose()
    tree.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    dialog.remove()
  }
  clearBake()
  rebuild()
  mode(saved ? 'translate' : 'saw')
  frame()
}
