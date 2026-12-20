import { svg } from '../icons.js'
import { t } from '../locales/index.js'
import { syncPicker } from '../picker.js'
import { canvasFrom, download, png } from '../export.js'
import { capture, projection } from './projection.js'
import { blends, limit, savePaint, sheet, size } from './sheets.js'
import { stroke } from './brush.js'
import { gpuBrush } from './gpu-brush.js'
import { flatten } from './wrap.js'
import { textureBoard } from './board.js'
import './style.css'

const $ = (id) => document.getElementById(id)
const tools = {
  Brush: ['Paintbrush', 'B'],
  Airbrush: ['SprayCan', 'A'],
  Mixer: ['Blend', 'M'],
  Smudge: ['Fingerprint', 'S'],
  Blur: ['Droplets', 'U'],
  Eraser: ['Eraser', 'E'],
  Sample: ['Pipette', 'I'],
  Orbit: ['Hand', 'H'],
}
const palette = [
  '#243445',
  '#405e63',
  '#508254',
  '#9ab953',
  '#ffdb82',
  '#fff7ce',
  '#392d37',
  '#835145',
  '#cf7046',
  '#e9aa98',
  '#8294c2',
  '#ffffff',
]
const label = (target) => (target === 'bark' ? 'Bark' : 'Leaves')
const button = (id, icon, title, text = '') =>
  `<button id="paint${id}" title="${title}" aria-label="${title}">${svg(icon)}${text}</button>`
const range = (name, value, max = 100) =>
  `<label>${name}<input id="paint${name}" type="range" min="${name === 'Size' ? 1 : 0}" max="${max}" value="${value}"><output></output></label>`
const image = (data) => ({ width: size, height: size, data })

function workspace() {
  $('stage').insertAdjacentHTML(
    'beforeend',
    `
    <div id="paintRing"></div>
    <div id="paintBar">
      ${svg('Paintbrush')}<strong>Paint</strong>
      <select id="paintMode" aria-label="Paint surface">
        <option value="">3D Mesh</option><option value="bark">2D Bark</option><option value="leaf">2D Leaves</option>
      </select><span id="paintHint"></span>
      ${button('Undo', 'Undo2', 'Undo (Ctrl Z)')}${button('Redo', 'Redo2', 'Redo (Ctrl Shift Z)')}
      ${button('Frame', 'Scan', 'Frame tree (F)')}${button('Fold', 'Layers2', 'Show or hide panel')}
      ${button('Cancel', 'X', 'Discard session')}${button('Done', 'Check', 'Apply paint (Esc)', 'Done')}
    </div>
    <div id="paintRail">${Object.entries(tools)
      .map(([name, [icon, key]]) => button(name, icon, `${name} (${key})`))
      .join('')}
      <input type="color" id="paintColour" aria-label="Foreground colour" value="#ffdb82">
    </div>
    <div id="paintPanel">
      <section><h3><span id="paintTool">Brush</span><small>Pressure sensitive</small></h3>
      ${range('Size', 68, 450)}${range('Hardness', 80)}${range('Flow', 88)}
      <div id="paintPalette">${palette.map((c) => `<button title="${c}" style="background:${c}"></button>`).join('')}</div>
      </section>
      <section><h3>Layers <small id="paintCount"></small></h3>
      <div class="paintRow" id="paintTargets">
        ${button('Bark', 'Plus', 'New bark layer', 'Bark')}${button('Leaf', 'Plus', 'New leaf layer', 'Leaves')}
      </div>
      <div class="paintRow" id="paintNewTexture">${button('Add', 'Plus', 'New texture layer', 'New layer')}</div>
      <div id="paintLayers"></div>
      <div class="paintRow" id="paintActions">
        ${button('Recall', 'Camera', 'Return to this projection')}${button('Up', 'ArrowUp', 'Raise layer')}
        ${button('Down', 'ArrowDown', 'Lower layer')}${button('Duplicate', 'Copy', 'Duplicate layer')}
        ${button('Delete', 'Trash2', 'Delete layer')}
      </div>
      <div id="paintOptions">
        <input type="text" id="paintName" aria-label="Layer name" maxlength="64">
        <select aria-label="Blend mode" id="paintBlend">${blends.map((x) => `<option value="${x}">${x === 'Normal' ? 'Normal blend' : x}</option>`).join('')}</select>
      </div>
      ${range('Opacity', 100)}
      </section>
      <section id="paintPBR"><h3>Auto material <small>Light = raised</small></h3>
        ${range('Relief', 100, 200)}
        <div class="paintRow"><select id="paintChannel" aria-label="Material map">
          <option value="albedo">Colour</option><option value="normal">Normal</option><option value="height">Height</option>
          <option value="roughness">Roughness</option><option value="ao">Occlusion</option><option value="orm">Packed ORM</option>
        </select>${button('PNG', 'Download', 'Save selected map', 'PNG')}</div>
        <small>Paint colour to update the other maps. Switch to 3D Mesh to see the result. Right drag pans · Scroll zooms · F fits.</small>
      </section>
      <section id="paintExport"><h3>Export override</h3>
      <div class="paintRow">${button('Flatten', 'Layers2', 'Flatten visible paint and optimize UVs', 'Flatten & optimize UVs')}</div>
      <small id="paintStatus">GLB / glTF bake visible layers on export.</small>
      <div id="paintMaps"></div></section>
      <section id="paintTips"><small>Drag to paint · Hold Space to orbit · Right drag to pan · Scroll to zoom · [ ] resize<br>Painting from a new angle adds a projection. Use the camera button to edit a previous view.</small></section>
    </div>`,
  )
  $('paintDone').classList.add('primary')
}

export function paintEditor({
  renderer,
  camera,
  controls,
  ready,
  enter,
  exit,
  model,
  notify,
  invalidate,
}) {
  workspace()
  const canvas = renderer.domElement
  const board = textureBoard(canvas.parentNode)
  let mode = '',
    stacks,
    indices
  const drawing = () => (mode ? board.canvas : canvas)
  const textures = () => [...stacks.bark, ...stacks.leaf]
  // A transparent sheet keeps dragging independent of the triangle count.
  // Replace it with the material projection once the stroke is complete.
  const paper = document.createElement('canvas')
  paper.width = paper.height = size
  paper.style.pointerEvents = 'none'
  paper.hidden = true
  const context = paper.getContext('2d')
  let gpu
  let sample
  let active = false,
    layers = [],
    index = 0,
    tool = 'Brush',
    drag,
    space = false,
    optimized = false
  let undo = [],
    redo = [],
    surface,
    dirty = false,
    upload = 0,
    revision = 0,
    damping
  const current = () => layers[index]
  function remember() {
    stacks = { ...stacks, [mode]: layers }
    indices = { ...indices, [mode]: index }
  }
  const snapshot = () => {
    remember()
    return { stacks, indices, mode, optimized }
  }
  function history() {
    $('paintUndo').disabled = !undo.length
    $('paintRedo').disabled = !redo.length
  }
  function record() {
    undo.push(snapshot())
    if (undo.length > 20) undo.shift()
    redo = []
    dirty = true
    optimized = false
    revision++
    $('paintMaps').replaceChildren()
    $('paintStatus').textContent = 'GLB / glTF bake visible layers on export.'
    history()
  }
  function step(from, to) {
    if (!from.length || drag) return
    to.push(snapshot())
    ;({ stacks, indices, mode, optimized } = from.pop())
    layers = stacks[mode]
    index = indices[mode]
    revision++
    $('paintMaps').replaceChildren()
    $('paintStatus').textContent = optimized
      ? 'UV override ready for export.'
      : 'GLB / glTF bake visible layers on export.'
    refresh()
  }
  const thumbs = new WeakMap()
  function thumbnail(ink) {
    const thumb = document.createElement('canvas')
    thumb.width = thumb.height = 64
    thumb.getContext('2d').drawImage(thumbs.get(ink) ?? canvasFrom(image(ink)), 0, 0, 64, 64)
    if (!thumbs.has(ink)) thumbs.set(ink, thumb)
    return thumb
  }
  function list() {
    const parent = $('paintLayers')
    parent.replaceChildren()
    layers.forEach((layer, i) => {
      const row = document.createElement('div')
      row.className = 'paintLayer'
      row.classList.toggle('selected', i === index)
      row.innerHTML = `<button title="Toggle visibility">${svg(layer.visible ? 'Eye' : 'EyeOff')}</button>
        <button><span></span><small>${label(layer.target)}</small></button>`
      const name = row.querySelector('span')
      name.translate = /^(Bark|Leaves) \d+$/.test(layer.name)
      name.textContent = layer.name
      row.firstElementChild.onclick = () => change({ visible: !layer.visible }, i)
      row.lastElementChild.prepend(thumbnail(layer.ink))
      row.lastElementChild.onclick = () => {
        index = i
        list()
      }
      parent.prepend(row)
    })
    const layer = current()
    $('paintCount').textContent = `${mode ? textures().length : layers.length} / ${limit}`
    $('paintHint').textContent = layer ? `${label(layer.target)} · ${tool}` : 'Add a layer'
    $('paintName').value = layer?.name ?? ''
    $('paintBlend').selectedIndex = layer?.blend ?? 0
    syncPicker($('paintBlend'))
    $('paintOpacity').value = (layer?.opacity ?? 1) * 100
    $('paintOpacity').oninput()
    $('paintRelief').value = (layer?.relief ?? 1) * 100
    $('paintRelief').oninput()
    $('paintRelief').disabled = !layer
    for (const id of ['Delete', 'Name', 'Blend', 'Opacity', 'Duplicate'])
      $('paint' + id).disabled = !layer
    $('paintRecall').disabled = !layer?.view
    $('paintUp').disabled = index >= layers.length - 1
    $('paintDown').disabled = index <= 0
    $('paintFlatten').disabled = !layers.some((l) => l.visible && l.matrix)
    history()
  }
  function refresh() {
    remember()
    $('paintMode').value = mode
    $('paintChannel').value = 'albedo'
    syncPicker($('paintMode'))
    syncPicker($('paintChannel'))
    for (const id of ['Targets', 'Recall', 'Export', 'Tips']) $('paint' + id).hidden = !!mode
    for (const id of ['NewTexture', 'PBR']) $('paint' + id).hidden = !mode
    board.show(mode, surface.base[mode]?.albedo.image, layers)
    if (!mode) {
      surface.materials(textures())
      surface.sync(layers)
      invalidate()
    }
    list()
  }
  $('paintMode').onchange = (e) => {
    remember()
    mode = e.target.value
    layers = stacks[mode]
    index = indices[mode]
    if (mode && !layers.length && textures().length < limit) {
      layers = [sheet(mode, label(mode) + ' 1')]
      index = 0
    }
    refresh()
  }
  function maps() {
    remember()
    surface.materials(textures())
    return model().maps[mode]
  }
  $('paintChannel').onchange = (e) => {
    const channel = e.target.value
    if (channel === 'albedo') return refresh()
    const preview = board.preview(maps(), channel)
    const ctx = board.canvas.getContext('2d')
    ctx.clearRect(0, 0, size, size)
    ctx.drawImage(preview, 0, 0, size, size)
  }
  $('paintPNG').onclick = () => board.save(mode, maps(), $('paintChannel').value)
  function change(props, i = index) {
    record()
    layers = layers.map((l, j) => (i === j ? { ...l, ...props } : l))
    refresh()
  }
  function add(target, copy = false) {
    if ((mode ? textures() : layers).length >= limit) {
      notify(`Maximum ${limit} layers. Delete a layer first.`)
      return false
    }
    record()
    const n = layers.filter((l) => l.target === target).length + 1
    const layer = copy
      ? { ...current(), name: current().name.slice(0, 59) + ' copy' }
      : sheet(target, `${label(target)} ${n}`)
    layers = [...layers, layer]
    index = layers.length - 1
    refresh()
    return true
  }
  function move(dir) {
    record()
    layers = layers.slice()
    const [l] = layers.splice(index, 1)
    index += dir
    layers.splice(index, 0, l)
    refresh()
  }
  function select(name) {
    tool = name
    for (const id in tools) $('paint' + id).setAttribute('aria-pressed', id === name)
    $('paintTool').textContent = name
    $('paintRing').hidden = true
    $('stage').classList.toggle('orbitPaint', tool === 'Orbit' || space)
    list()
  }
  for (const name in tools) $('paint' + name).onclick = () => select(name)
  for (const b of $('paintPalette').children)
    b.onclick = () => {
      $('paintColour').value = b.title
    }
  for (const id of ['Size', 'Hardness', 'Flow', 'Opacity', 'Relief']) {
    const input = $('paint' + id)
    input.oninput = () => {
      input.style.setProperty('--pct', (100 * input.value) / input.max + '%')
      input.nextElementSibling.textContent = input.value + (id === 'Size' ? ' px' : '%')
    }
    input.oninput()
  }
  $('paintOpacity').onchange = (e) => change({ opacity: e.target.value / 100 })
  $('paintRelief').onchange = (e) => change({ relief: e.target.value / 100 })
  $('paintAdd').onclick = () => add(mode)
  $('paintBlend').onchange = (e) => change({ blend: e.target.selectedIndex })
  $('paintName').onchange = (e) => change({ name: e.target.value.trim() || current().name })
  $('paintBark').onclick = () => add('bark')
  $('paintLeaf').onclick = () => add('leaf')
  $('paintDuplicate').onclick = () => add(current().target, true)
  $('paintUp').onclick = () => move(1)
  $('paintDown').onclick = () => move(-1)
  $('paintDelete').onclick = () => {
    record()
    layers = layers.filter((_, i) => i !== index)
    index = Math.max(0, index - 1)
    refresh()
  }
  $('paintUndo').onclick = () => step(undo, redo)
  $('paintRedo').onclick = () => step(redo, undo)
  $('paintFrame').onclick = () => (mode ? board.frame() : $('frame').click())
  $('paintPanel').onpointerdown = (e) => e.stopPropagation()
  $('paintFold').onclick = () => $('stage').classList.toggle('foldPaint')
  $('paintRecall').onclick = () => {
    camera.position.fromArray(current().view)
    controls.target.fromArray(current().view, 3)
    controls.update()
    invalidate()
  }
  $('paintFlatten').onclick = async () => {
    const version = revision
    const status = $('paintStatus'),
      maps = $('paintMaps')
    status.textContent = 'Packing visible surfaces…'
    maps.replaceChildren()
    await new Promise((resolve) => setTimeout(resolve, 30))
    if (!active || mode || revision !== version) return
    try {
      const results = flatten(model(), layers)
      if (!results.length) throw Error('No visible paint. Try a stroke on the selected surface.')
      for (const { target, overlay } of results) {
        const preview = canvasFrom(overlay, true)
        const save = document.createElement('button')
        save.innerHTML = svg('Download') + `${label(target)} · ${overlay.width}² PNG`
        save.onclick = async () => download(await png(preview), `${target}-paint.png`)
        maps.append(preview, save)
      }
      optimized = dirty = true
      status.textContent = 'Flattened for export. Your layers stay editable.'
    } catch (error) {
      status.textContent = error.message
    }
  }
  function cursor(e) {
    const ring = $('paintRing')
    ring.hidden = space || tool === 'Orbit'
    ring.style.left = e.clientX + 'px'
    ring.style.top = e.clientY + 'px'
    ring.style.width = ring.style.height = (tool === 'Sample' ? 8 : $('paintSize').value) + 'px'
  }
  function update() {
    if (upload) return
    upload = requestAnimationFrame(() => {
      upload = 0
      if (drag) {
        flush()
        const preview = drag.gpu?.preview()
        const { left, top, right, bottom } = drag
        const rect = [left, top, Math.max(0, right - left), Math.max(0, bottom - top)]
        drag.left = drag.top = size
        drag.right = drag.bottom = 0
        if (mode) board.draw(drag.image, preview, rect)
        else if (preview) {
          context.globalCompositeOperation = 'copy'
          context.drawImage(preview, 0, 0)
        } else context.putImageData(drag.image, 0, 0, ...rect)
      }
    })
  }
  function point(e, { left, top, width, height } = drawing().getBoundingClientRect()) {
    const sheetWidth = drag?.width ?? width
    return {
      x: e.clientX - left + (sheetWidth - width) * 0.5,
      y: e.clientY - top,
      width: sheetWidth,
      height,
      pressure: e.pointerType === 'pen' ? Math.max(0.05, e.pressure) : 1,
    }
  }
  function flush() {
    const p = drag.pending
    if (!p) return
    const prev = drag.stamped ?? p,
      r = drag.spacing * 2 + 1
    drag.left = Math.min(drag.left, Math.floor(((Math.min(p.x, prev.x) - r) * size) / p.width))
    drag.right = Math.max(drag.right, Math.ceil(((Math.max(p.x, prev.x) + r) * size) / p.width))
    drag.top = Math.min(drag.top, Math.floor(((Math.min(p.y, prev.y) - r) * size) / p.height))
    drag.bottom = Math.max(drag.bottom, Math.ceil(((Math.max(p.y, prev.y) + r) * size) / p.height))
    drag.stamped = p
    drag.draw(p.x, p.y, p.pressure)
    drag.pending = null
  }
  function applyPoint(p) {
    // Cap repeated stamps from high-polling pens at the display cadence.
    // Preserve intermediate points when travelling more than half a tip.
    const last = drag.pending
    if (last && Math.hypot(p.x - last.x, p.y - last.y) > drag.spacing) flush()
    drag.last = p
    drag.pending = p
    update()
  }
  function pick(rgb) {
    if (!rgb[3]) return notify('Sample a visible part of the tree.')
    $('paintColour').value =
      '#' + Array.from(rgb.slice(0, 3), (v) => v.toString(16).padStart(2, '0')).join('')
  }
  function rendered() {
    if (!sample) return
    const gl = renderer.getContext(),
      rgb = new Uint8Array(4)
    gl.readPixels(
      Math.floor(sample.u * canvas.width),
      canvas.height - 1 - Math.floor(sample.v * canvas.height),
      1,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      rgb,
    )
    sample = null
    pick(rgb)
  }
  function down(e) {
    if (!active || space || tool === 'Orbit' || e.button !== 0) return
    e.stopImmediatePropagation()
    e.preventDefault()
    if (drag) return
    const p = point(e)
    if (tool === 'Sample' || e.altKey) {
      const u = p.x / p.width,
        v = p.y / p.height
      if (mode) pick(board.sample(u * size, v * size))
      else {
        sample = { u, v }
        invalidate()
      }
      return
    }
    let layer = current()
    if (!layer?.visible) return notify('Select a visible layer to paint.')
    if (mode && $('paintChannel').value !== 'albedo') refresh()
    const matrix = mode ? null : projection(camera, model())
    // Frame changes clip Z, but paint uses screen XY and eye distance W.
    // Centre the original sheet at its saved aspect ratio after a resize.
    const span = (m) => Math.hypot(m[0], m[4], m[8])
    const ratio = layer.matrix ? span(matrix) / span(layer.matrix) : 1
    const same =
      !layer.matrix ||
      (Number.isFinite(ratio) &&
        ratio > 0 &&
        matrix.every(
          (x, i) => i % 4 === 2 || Math.abs(x - layer.matrix[i] * (i % 4 === 0 ? ratio : 1)) < 1e-5,
        ))
    if (same && layer.matrix) {
      p.x += (p.width * (ratio - 1)) / 2
      p.width *= ratio
      if (p.x < 0 || p.x >= p.width)
        return notify('Outside this projection. Add a layer for a wider view.')
    }
    if (!same && ['Blur', 'Smudge', 'Eraser'].includes(tool))
      return notify('Use the layer camera to return to this stroke.')
    if (!same && !add(layer.target)) return
    layer = current()
    const fresh = !layer.matrix
    if (same) record()
    if (!mode && fresh)
      layer = {
        ...layer,
        ...capture(renderer, camera, model(), layer.target),
        view: [...camera.position.toArray(), ...controls.target.toArray()],
      }
    layer = { ...layer, ink: layer.ink.slice() }
    layers = layers.slice()
    layers[index] = layer
    if (!fresh) {
      surface.sync(surface.layers, index)
      invalidate()
    }
    paper.style.mixBlendMode = blends[layer.blend].toLowerCase()
    paper.style.opacity = layer.opacity
    paper.style.width = p.width + 'px'
    paper.style.left = '50%'
    paper.style.transform = 'translateX(-50%)'
    paper.hidden = !!mode
    if (mode) board.show(mode, surface.base[mode].albedo.image, layers)
    context.clearRect(0, 0, size, size)
    const brush = {
      tool,
      radius: $('paintSize').value / 2,
      flow: $('paintFlow').value / 100,
      hardness: $('paintHardness').value / 100,
      colour: $('paintColour')
        .value.slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16)),
    }
    const accelerated = gpu && gpu.start(layer, brush, p.width, p.height)
    drag = {
      id: e.pointerId,
      width: p.width,
      spacing: Math.max(1, brush.radius * 0.5),
      gpu: accelerated,
      left: 0,
      top: 0,
      right: size,
      bottom: size,
      draw: accelerated?.draw ?? stroke(layer, brush, p.width, p.height),
      image: new ImageData(layer.ink, size, size),
    }
    controls.enabled = false
    drawing().setPointerCapture(e.pointerId)
    applyPoint(p)
    flush()
    if (tool === 'Airbrush') drag.timer = setInterval(() => applyPoint(drag.last), 30)
  }
  function finish(e) {
    if (!drag || (e && drag.id !== e.pointerId)) return
    clearInterval(drag.timer)
    flush()
    drag.gpu?.finish()
    const id = drag.id
    if (mode) board.draw(drag.image)
    drag = null
    paper.hidden = true
    remember()
    if (!mode) {
      surface.sync(layers)
      invalidate()
    }
    controls.enabled = true
    if (drawing().hasPointerCapture(id)) drawing().releasePointerCapture(id)
    list()
  }
  for (const target of [canvas, board.canvas]) {
    target.addEventListener('pointerdown', down, true)
    target.addEventListener(
      'pointermove',
      (e) => {
        if (!active) return
        cursor(e)
        if (drag?.id !== e.pointerId) return
        const rect = target.getBoundingClientRect()
        const samples = e.getCoalescedEvents?.()
        if (samples?.length) {
          for (const sample of samples) applyPoint(point(sample, rect))
        } else applyPoint(point(e, rect))
      },
      true,
    )
    target.addEventListener('pointerleave', () => {
      $('paintRing').hidden = true
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      target.addEventListener(type, finish, true)
  }
  window.addEventListener('blur', () => {
    finish()
    space = false
  })
  window.addEventListener(
    'keydown',
    (e) => {
      if (!active || document.querySelector('dialog[open]')) return
      e.stopImmediatePropagation()
      if (e.target.matches('input[type=text], select')) return
      const key = e.key.toLowerCase()
      if (drag) return
      if (e.ctrlKey || e.metaKey) {
        if (key !== 'z') return
        $(e.shiftKey ? 'paintRedo' : 'paintUndo').click()
      } else if (key === 'escape') done(true)
      else if (key === 'f') $('paintFrame').click()
      else if (key === ' ') {
        space = true
        $('paintRing').hidden = true
        $('stage').classList.add('orbitPaint')
      } else if (key === '[' || key === ']') {
        const input = $('paintSize')
        input.value = +input.value + (key === '[' ? -5 : 5)
        input.oninput()
      } else {
        const name = Object.keys(tools).find((n) => tools[n][1] === key.toUpperCase())
        if (!name) return
        select(name)
      }
      e.preventDefault()
    },
    true,
  )
  window.addEventListener(
    'keyup',
    (e) => {
      if (active && e.key === ' ') {
        space = false
        $('stage').classList.toggle('orbitPaint', tool === 'Orbit')
      }
    },
    true,
  )
  async function start() {
    if (active || !(await ready()) || model().recipe.asset || document.body.inert) return
    enter()
    active = true
    // Software WebGL is slower than the typed-array path for large tips.
    if (gpu === undefined) gpu = gpuBrush(renderer) ?? null
    canvas.parentNode.append(paper)
    document.body.classList.add('painting')
    damping = controls.enableDamping
    controls.enableDamping = false
    controls.update()
    surface = model().paintSurface
    mode = ''
    stacks = { bark: [], leaf: [] }
    for (const layer of surface.textures) stacks[layer.target].push(layer)
    indices = { bark: Math.max(0, stacks.bark.length - 1), leaf: Math.max(0, stacks.leaf.length - 1) }
    layers = surface.layers.slice()
    optimized = !!model().recipe.paint?.optimized
    $('paintStatus').textContent = optimized
      ? 'UV override ready for export.'
      : 'GLB / glTF bake visible layers on export.'
    if (!layers.length)
      for (const mesh of model().children) {
        if (mesh.geometry.index.count) layers.unshift(sheet(mesh.name, label(mesh.name) + ' 1'))
      }
    index = Math.max(0, layers.length - 1)
    for (const [i, id] of ['Bark', 'Leaf'].entries())
      $('paintMode').options[i + 1].disabled = $('paint' + id).disabled =
        !model().children[i].geometry.index.count
    dirty = space = false
    select('Brush')
    refresh()
  }
  function done(apply) {
    if (!active) return
    finish()
    const previous = model().recipe.paint
    remember()
    const paint = apply && dirty
      ? savePaint(stacks[''], optimized, textures(), model().recipe.legacyBranchCards)
      : previous
    if (paint && JSON.stringify(paint).length > 28 * 1024 * 1024)
      return notify('Paint exceeds 28 MiB. Remove some layers before applying.', true)
    if (!apply || !dirty) surface.restore(previous)
    else {
      surface.materials(textures())
      surface.sync(stacks[''])
      surface.commit(paint)
    }
    active = false
    sample = null
    paper.remove()
    board.show('')
    stacks = null
    revision++
    undo = []
    redo = []
    layers = []
    $('paintMaps').replaceChildren()
    $('paintLayers').replaceChildren()
    document.body.classList.remove('painting')
    $('stage').classList.remove('foldPaint', 'orbitPaint')
    controls.enableDamping = damping
    exit(paint, apply && dirty)
  }
  $('paintMesh').onclick = start
  $('paintDone').onclick = () => done(true)
  $('paintCancel').onclick = () => {
    if (!dirty || confirm(t('ui.discard_this_paint_session'))) done(false)
  }
  return {
    start,
    rendered,
    get active() {
      return active
    },
  }
}
