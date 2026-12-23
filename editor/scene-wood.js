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
import { svg } from './icons.js'
import { chainsaw } from './wood-saw.js'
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

const passIcons = {
  termites: 'Bug',
  lightning: 'Zap',
  fire: 'Flame',
  moisture: 'Droplets',
  borers: 'Worm',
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
    // Stubs and earlier cuts belong to the wood but keep their own end grain.
    mesh.userData.woodKind = { bark: 'bark', cut: 'cut' }[mesh.name] ?? 'leaves'
    if (mesh.userData.woodKind === 'leaves' && tint) mesh.material.color.multiply(new T.Color(...tint))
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
  // A studio backdrop: the ground fades out before its edge shows.
  world.background = new T.Color(0xdfe7e4)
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
  world.fog = new T.Fog(0xdfe7e4, radius * 0.7, radius * 2.1)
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
  const floor = new T.Mesh(terrain, new T.MeshStandardMaterial({ color: 0x8f9a80, roughness: 1 }))
  floor.receiveShadow = true
  const gizmo = new TransformControls(camera, canvas)
  const orbit = new OrbitControls(camera, canvas)
  const outline = new T.Box3Helper(new T.Box3(), 0xffb455)
  renderer.localClippingEnabled = true
  const blade = chainsaw(world)
  gizmo.setSize(0.85)
  world.add(
    stage,
    light,
    light.target,
    floor,
    outline,
    new T.HemisphereLight(0xfffcf5, 0x868998, 1.85),
    gizmo.getHelper(),
  )
  const dialog = document.createElement('dialog')
  dialog.className = 'wood-editor'
  const section = (icon, title, body) =>
    `<section class="wood-card"><h3>${svg(icon)}${title}</h3>${body}</section>`
  dialog.innerHTML = `<div class="wood-head">
      <span class="wood-mark">${svg('Axe')}</span>
      <div><strong>Wood workshop</strong><small></small></div>
      <span class="wood-gap"></span>
      <button name="undo" class="wood-icon" title="Undo (Ctrl+Z)" aria-label="Undo">${svg('Undo2')}</button>
      <button name="export">${svg('Download')}Export GLB</button>
      <button name="close">Close</button>
      <button name="save">Replace tree &amp; save prefab</button>
    </div>
    <div class="wood-body">
      <div class="wood-view">
        <div class="wood-float wood-tools" role="group" aria-label="Tools">
          <button data-tool="saw">${svg('Axe')}Chainsaw</button>
          <button data-tool="translate" title="W">${svg('Move')}Move</button>
          <button data-tool="rotate" title="E">${svg('Rotate3d')}Rotate</button>
        </div>
        <div class="wood-float wood-camera" role="group" aria-label="View">
          <button name="frame" title="Frame selected piece (F)">${svg('Focus')}Frame</button>
          <button name="all" title="View all pieces">${svg('Scan')}All</button>
        </div>
        <p class="wood-hint" role="status"></p>
        <div class="wood-float wood-timeline">
          <button name="replay">Replay</button>
          <input name="time" type="range" aria-label="Physics frame" min="0" max="0" value="0">
          <output name="clock">0.00 s</output>
        </div>
      </div>
      <aside>
        ${section(
          'Axe',
          'Cut',
          `<button name="fell" class="wood-big">${svg('Axe')}Fell the tree</button>
          <p class="wood-or">or cut it all up</p>
          <div class="wood-tiles wood-two">
            <button name="logs">${svg('Cylinder')}Logs</button>
            <button name="sticks">${svg('AlignJustify')}Sticks</button>
          </div>
          <div class="wood-pair">
            <label>Each piece<span><input name="length" type="number" min=".1" max="20" value="2" step=".1" aria-label="Length in metres">m</span></label>
            <label>At most<span><input name="count" type="number" min="1" max="64" value="12" aria-label="Maximum pieces">pieces</span></label>
          </div>
          <button name="reset" class="wood-quiet">${svg('RotateCcw')}Start again</button>`,
        )}
        ${section(
          'Layers2',
          'Pieces <small class="wood-count"></small>',
          `<select name="pieces" hidden></select>
          <div class="wood-list" role="listbox" aria-label="Wood pieces"></div>
          <div class="wood-row">
            <label class="wood-check"><input type="checkbox" name="fixed">${svg('Pin')}Pin in place</label>
            <button name="delete" class="wood-icon wood-danger" title="Delete piece (Delete)" aria-label="Delete piece">${svg('Trash2')}</button>
          </div>`,
        )}
        ${section(
          'Flame',
          'Add damage',
          `<select name="pass" hidden>${Object.entries(passes)
            .map(([id, label]) => `<option value="${id}">${label}</option>`)
            .join('')}</select>
          <div class="wood-tiles wood-passes" role="group" aria-label="Damage">${Object.entries(passes)
            .map(
              ([id, label]) =>
                `<button data-pass="${id}" title="${label}">${svg(passIcons[id])}${id === 'borers' ? 'Borers' : label.split(' ')[0]}</button>`,
            )
            .join('')}</div>
          <label class="wood-slide">How strong<output name="strength">60%</output>
            <input name="amount" type="range" min="1" max="100" value="60"></label>
          <label class="wood-check"><input type="checkbox" name="whole">Apply to every piece</label>
          <button name="apply" hidden>Apply</button>
          <p name="condition" aria-live="polite"></p>
          <div class="wood-tiles wood-two wood-low">
            <button name="advance" title="Let decay spread for a year">Wait 1 year</button>
            <button name="fall" title="Skip ahead to when the trunk gives way">Until it falls</button>
          </div>`,
        )}
        ${section(
          'Hourglass',
          'Surface age',
          `<label class="wood-slide">Weathering<output name="age">Fresh</output>
            <input name="years" class="wood-years" type="range" aria-label="Years elapsed" min="0" max="50" step=".25" value="0"></label>
          <div class="wood-tiles wood-three wood-low">
            <button name="fresh">Fresh</button><button name="dry">Dry</button><button name="aged">Deadwood</button>
          </div>`,
        )}
        ${section(
          'Settings',
          'Options',
          `<label class="wood-check"><input type="checkbox" name="auto" checked>Let pieces fall after each edit</label>
          <div class="wood-row">
            <label class="wood-inline">Record<span><input name="seconds" type="number" min="0.1" max="15" step=".1" value="6" aria-label="Seconds to record">s</span></label>
            <button name="settle" class="wood-do">Drop again</button>
          </div>`,
        )}
      </aside>
    </div>`
  const el = (name) => dialog.querySelector(`[name="${name}"]`)
  const host = dialog.querySelector('.wood-view')
  const hint = dialog.querySelector('[role=status]')
  host.prepend(canvas)
  dialog.querySelector('.wood-head small').textContent = recipe.species
  document.body.append(dialog)
  dialog.showModal()
  const list = dialog.querySelector('.wood-list')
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
    outline.visible = !!stage.children[selected] && !playing && tool !== 'saw'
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
    for (const [i, row] of [...list.children].entries())
      row.setAttribute('aria-selected', String(i === index))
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
    blade.rest()
    if (tool !== 'saw') gizmo.setMode(tool)
    for (const button of dialog.querySelectorAll('[data-tool]'))
      button.ariaPressed = String(button.dataset.tool === tool)
    canvas.style.cursor = tool === 'saw' ? 'crosshair' : 'default'
    orbit.mouseButtons.LEFT = null
    orbit.mouseButtons.RIGHT = T.MOUSE.ROTATE
    orbit.mouseButtons.MIDDLE = T.MOUSE.PAN
    hint.textContent =
      tool === 'saw'
        ? 'Hold on the wood to saw, or push the saw through it · Right-drag to look around'
        : 'Click a piece, then drag its handles · Right-drag to look around'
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
    list.replaceChildren(
      ...pieces.map((p, i) => {
        const row = document.createElement('button')
        row.setAttribute('role', 'option')
        row.innerHTML = svg(p.fixed ? 'Pin' : 'Cylinder')
        const size = p.halfSize ? Math.max(...p.halfSize.toArray()) * 2 : 0
        const length = document.createElement('small')
        length.textContent = size ? size.toFixed(1) + ' m' : ''
        row.append(`${p.name} ${i + 1}`, length)
        row.onclick = () => select(i)
        return row
      }),
    )
    dialog.querySelector('.wood-count').textContent = pieces.length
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
  // Ease back far enough to keep the whole fall in view, unless the user takes the camera.
  let steering = false
  orbit.addEventListener('start', () => (steering = true))
  function chase() {
    steering = false
    const bounds = new T.Box3(),
      box = new T.Box3(),
      matrix = new T.Matrix4()
    for (const i of [0, Math.floor(frames.length / 4), frames.length - 1])
      frames[i].forEach(({ position, quaternion }, j) => {
        box.makeEmpty()
        for (const mesh of stage.children[j].children) {
          mesh.geometry.boundingBox ?? mesh.geometry.computeBoundingBox()
          box.union(mesh.geometry.boundingBox)
        }
        matrix.compose(
          new T.Vector3(...position),
          new T.Quaternion(...quaternion),
          new T.Vector3(1, 1, 1),
        )
        bounds.union(box.applyMatrix4(matrix))
      })
    const ball = bounds.getBoundingSphere(new T.Sphere())
    const from = orbit.target.clone(),
      offset = camera.position.clone().sub(from)
    const near = offset.length(),
      fit = ball.radius / Math.sin(T.MathUtils.degToRad(camera.fov / 2)) / Math.min(1, camera.aspect)
    const far = Math.max(near, fit * 0.56)
    return (seconds) => {
      if (steering) return
      const t = T.MathUtils.smoothstep(seconds, 0, 1.1)
      orbit.target.lerpVectors(from, ball.center, t)
      camera.position.copy(offset).setLength(T.MathUtils.lerp(near, far, t)).add(orbit.target)
      orbit.update()
    }
  }
  function replay() {
    if (playing) {
      stop()
      select(selected)
      return
    }
    if (!frames.length) return
    playing = true
    const track = chase()
    gizmo.detach()
    el('replay').textContent = 'Pause'
    const start = performance.now()
    function advance() {
      const i = Math.min(frames.length - 1, Math.floor((performance.now() - start) * 0.03))
      track(i / 30)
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
    for (const button of dialog.querySelectorAll('[data-pass]')) {
      button.disabled = !item
      button.setAttribute('aria-pressed', String(!!d?.[button.dataset.pass]))
    }
    el('fell').disabled = !intact()
    el('condition').textContent = labels.join(' · ') || (item ? 'Healthy wood' : 'Pick a piece first')
    el('condition').hidden = !labels.length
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
        (...local) => {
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
  const passButtons = [...dialog.querySelectorAll('[data-pass]')]
  for (const button of passButtons)
    button.onclick = () => {
      el('pass').value = button.dataset.pass
      damageStep(0)
    }
  el('amount').oninput = () => (el('strength').value = el('amount').value + '%')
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
  // One stroke of the saw. Hold to let it work, push to lean on it, release to let it finish.
  let stroke, loop, lastTick
  // Middle of the standing trunk at a height, ignoring branches and spreading roots.
  function heart(height) {
    const bark = stage.children[0].children.find((m) => m.userData.woodKind === 'bark')
    const { position } = bark.geometry.attributes,
      v = new T.Vector3(),
      middle = new T.Vector3()
    let count = 0
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(bark.matrixWorld)
      if (Math.abs(v.y - height) > 0.2 || Math.hypot(v.x - trunkAt.x, v.z - trunkAt.z) > 1.6) continue
      middle.add(v)
      count++
    }
    if (count) middle.divideScalar(count)
    else middle.copy(trunkAt)
    return middle.setY(height)
  }
  const trunkAt = new T.Vector3()
  function limb(h) {
    const standing = h.object.parent === stage.children[0] && intact()
    const floor = ground(h.point.x, h.point.z)
    if (standing && h.point.y - floor < 1.1) {
      // Roots flare out near the ground. Cut square through the trunk, not across a root.
      const middle = heart(h.point.y)
      const side = middle.clone().sub(h.point).setY(0)
      if (side.length() < 1.6)
        return {
          ...h,
          thickness: Math.max(0.1, 2 * side.dot(ray.ray.direction.clone().setY(0).normalize())),
          way: new T.Vector3(0, 1, 0),
          item: pieces[0],
        }
    }
    // Find the way the wood runs around the cut, so a branch is cut across the branch.
    const { geometry } = h.object,
      object = h.object.parent
    const local = object.worldToLocal(h.point.clone()),
      view = ray.ray.direction.clone().applyQuaternion(object.quaternion.clone().invert())
    const through = ray
      .intersectObject(object)
      .find((x) => x.object.userData.woodKind !== 'leaves' && x.distance > h.distance + 0.015)
    h.thickness = Math.min(2.4, through ? through.distance - h.distance : 0.25)
    const centre = local.addScaledVector(view, h.thickness / 2)
    const reach = Math.max(0.14, h.thickness * 1.7)
    const { position } = geometry.attributes,
      v = new T.Vector3(),
      sum = new Float64Array(6)
    let count = 0
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).sub(centre)
      if (v.lengthSq() > reach * reach) continue
      count++
      sum[0] += v.x * v.x
      sum[1] += v.x * v.y
      sum[2] += v.x * v.z
      sum[3] += v.y * v.y
      sum[4] += v.y * v.z
      sum[5] += v.z * v.z
    }
    const item = pieces[stage.children.indexOf(object)]
    const size = item.halfSize.toArray()
    const leafy = object.children.some((m) => m.userData.woodKind === 'leaves')
    const way = new T.Vector3().setComponent(leafy ? 1 : size.indexOf(Math.max(...size)), 1)
    if (count > 12) {
      const guess = way.clone().addScaledVector(new T.Vector3(0.31, 0.2, 0.17), 1)
      for (let i = 0; i < 24; i++)
        guess
          .set(
            sum[0] * guess.x + sum[1] * guess.y + sum[2] * guess.z,
            sum[1] * guess.x + sum[3] * guess.y + sum[4] * guess.z,
            sum[2] * guess.x + sum[4] * guess.y + sum[5] * guess.z,
          )
          .normalize()
      const along =
        sum[0] * guess.x ** 2 +
        sum[3] * guess.y ** 2 +
        sum[5] * guess.z ** 2 +
        2 * (sum[1] * guess.x * guess.y + sum[2] * guess.x * guess.z + sum[4] * guess.y * guess.z)
      const across = (sum[0] + sum[3] + sum[5] - along) / 2
      // A stubby section has no clear direction. Keep the longest side of the piece then.
      if (along > across * 1.5) way.copy(guess)
    }
    return { ...h, way: way.applyQuaternion(object.quaternion), item }
  }
  // The piece may still be falling. Carry the cut along with it.
  function follow({ cut, from, object }) {
    const turn = object.quaternion.clone().multiply(from.quaternion.clone().invert())
    const move = (v) => v.clone().applyQuaternion(turn)
    return {
      ...cut,
      normal: move(cut.normal),
      way: move(cut.way),
      travel: move(cut.travel),
      depth: move(cut.depth),
      centre: move(cut.centre.clone().sub(from.position)).add(object.position),
    }
  }
  function begin(h, drag) {
    const object = h.object.parent
    return {
      hit: h,
      object,
      item: h.item,
      from: { position: object.position.clone(), quaternion: object.quaternion.clone() },
      cut: blade.aim(h, camera, drag),
    }
  }
  function hover(e) {
    const h = hit(e)
    if (h) blade.hover(begin(limb(h)).cut, h.distance)
    else blade.rest()
    draw()
  }
  function run(now) {
    const dt = Math.min(0.05, (now - (lastTick ?? now)) / 1000)
    lastTick = now
    if (stroke) {
      const { cut } = stroke
      // Thick wood takes longer. Leaning on the saw helps.
      const pace = 1 / Math.min(1.5, 0.42 + cut.width * 1.15)
      const push = stroke.held ? (stroke.lean > stroke.progress ? 1.5 : 0.7) : 1.15
      stroke.progress += dt * pace * push
      if (stroke.progress >= 1) finishCut()
      else blade.cut(follow(stroke), stroke.progress, stroke.hit.distance, dt)
    }
    const dusty = blade.settle(dt, ground)
    if (!playing) draw()
    if (stroke || dusty) loop = requestAnimationFrame(run)
    else loop = lastTick = undefined
  }
  function startSaw(h, held) {
    stroke = { ...begin(limb(h)), progress: 0, held, lean: 0 }
    selected = pieces.indexOf(stroke.item)
    select(selected)
    loop ??= requestAnimationFrame(run)
  }
  function cancelSaw() {
    stroke = undefined
    blade.rest()
    draw()
  }
  // Velocities at this moment, so cutting a falling tree does not freeze the rest.
  function motions() {
    const i = +el('time').value
    if (!playing || !frames[i - 1]) return
    const turn = new T.Quaternion()
    return frames[i].map((now, j) => {
      const before = frames[i - 1][j]
      turn.fromArray(now.quaternion).multiply(new T.Quaternion().fromArray(before.quaternion).invert())
      if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w)
      const angle = 2 * Math.acos(Math.min(1, turn.w)),
        sine = Math.sqrt(Math.max(0, 1 - turn.w ** 2))
      const spin = sine < 1e-6 ? [0, 0, 0] : [turn.x, turn.y, turn.z].map((v) => (v / sine) * angle * 30)
      return { velocity: now.position.map((v, k) => (v - before.position[k]) * 30), spin }
    })
  }
  function finishCut() {
    const { item } = stroke,
      { centre, normal, way } = follow(stroke)
    stroke = undefined
    blade.rest()
    selected = pieces.indexOf(item)
    if (pieces.length >= 64)
      return (hint.textContent = 'That is the limit of 64 pieces. Delete one first.')
    if (cuts.length >= 128) return (hint.textContent = 'That is the limit of 128 cuts.')
    let plane
    const parts = saw(item, centre, normal, (...local) => {
      plane = local
    })
    if (!parts) return (hint.textContent = 'The saw missed. Try a thicker part of the wood.')
    const moving = motions()
    checkpoint()
    moving?.forEach((motion, i) => {
      if (!pieces[i].fixed) pieces[i].motion = motion
    })
    for (const part of parts) {
      if (part.fixed) continue
      const { motion } = item
      if (motion) {
        const spin = new T.Vector3(...motion.spin)
        const velocity = part.position.clone().sub(item.position).cross(spin).negate()
        part.motion = {
          spin: motion.spin,
          velocity: velocity.add(new T.Vector3(...motion.velocity)).toArray(),
        }
      } else part.fall = way.toArray()
    }
    recordCut(parts, plane)
    for (const p of pieces) (delete p.motion, delete p.fall)
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || gizmo.dragging || busy || stroke) return
    if (playing && tool !== 'saw') return
    const h = hit(e)
    if (!h) return
    if (tool === 'saw') {
      if (e.isTrusted) canvas.setPointerCapture(e.pointerId)
      startSaw(h, true)
      stroke.x = e.clientX
      stroke.y = e.clientY
    } else select(stage.children.indexOf(h.object.parent))
  })
  canvas.addEventListener('pointermove', (e) => {
    if (tool !== 'saw' || busy) return
    if (!stroke?.held) {
      if (!stroke && !e.buttons) hover(e)
      return
    }
    const x = e.clientX - stroke.x,
      y = e.clientY - stroke.y,
      far = Math.hypot(x, y)
    if (!stroke.steered && far > 9) {
      stroke.steered = true
      // The first movement steers the saw, before it has bitten.
      if (stroke.progress < 0.2) {
        stage.updateMatrixWorld(true)
        stroke.cut = blade.aim(stroke.hit.way ? stroke.hit : limb(stroke.hit), camera, { x, y })
        stroke.from = {
          position: stroke.object.position.clone(),
          quaternion: stroke.object.quaternion.clone(),
        }
      }
    }
    const pixels =
      canvas.clientHeight / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) / stroke.hit.distance
    stroke.lean = far / Math.max(50, 2 * stroke.cut.width * pixels)
  })
  canvas.addEventListener('pointerleave', () => {
    if (stroke) return
    blade.rest()
    draw()
  })
  canvas.addEventListener('pointercancel', cancelSaw)
  canvas.addEventListener('pointerup', (e) => {
    if (stroke && e.button === 0) stroke.held = false
  })
  // Fell the whole tree from the side the camera is on.
  el('fell').onclick = () => {
    if (stroke || !intact()) return
    mode('saw')
    const box = new T.Box3().setFromObject(stage.children[0], true)
    const height = Math.min(0.9, (box.max.y - Math.max(0, box.min.y)) * 0.07)
    const from = camera.position.clone().setY(height)
    const middle = heart(height)
    ray.set(from, middle.sub(from).normalize())
    const h = pickWood(ray, stage, 'saw')
    if (h) startSaw(h, false)
    else hint.textContent = 'Turn the view so the trunk is clear, then try again.'
  }
  function recordCut(parts, [plane, at], fractured = false) {
    parts.forEach((part, side) => {
      part.index = base.count + 2 * cuts.length + side
    })
    cuts = [
      ...cuts,
      { ...woodSource(pieces[selected]), plane, ...(at && { at }), ...(fractured && { fractured }) },
    ]
    pieces.splice(selected, 1, ...parts)
    rebuild()
    if (fractured || el('auto').checked) bake()
  }
  for (const button of dialog.querySelectorAll('[data-tool]'))
    button.onclick = () => mode(button.dataset.tool)
  dialog.onkeydown = (e) => {
    e.stopPropagation()
    if (e.target.matches('input:not([type=range],[type=checkbox]),select') || busy || stroke) return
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
    else if (stroke) {
      e.preventDefault()
      cancelSaw()
    }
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
    cancelAnimationFrame(loop)
    blade.dispose()
    for (const obj of [floor, outline]) {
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
