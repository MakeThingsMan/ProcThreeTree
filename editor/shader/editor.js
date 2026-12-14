import { ThreeJSTreeGen } from '../../src/tree.js'
import {
  shaderGraph,
  shaderStages,
  shaderNodes,
  nodeLimit,
  outputType,
  socketTypes,
  available,
  stageNodes,
  sourceId,
  localId,
  shaderSize,
  passEnabled,
  isLightField,
} from '../../src/shader/schema.js'
import { shaderPresets } from '../../src/shader/presets.js'
import { svg } from '../icons.js'
import { download } from '../export.js'
import { shaderPreview } from './preview.js'
import { graphArchive } from './files.js'
import { graphCanvas } from './canvas.js'
import { titles, ids, workspace } from './workspace.js'
import { sampleGraph } from './samples.js'
import './editor.css'

const ui = (tag, txt, cls) => {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (txt != null) el.textContent = txt
  return el
}
const cap = (t) => t.slice(0, 1).toUpperCase() + t.slice(1)

const brief = {
  sky: 'Measure how much sky is visible through the crown from thirteen directions. Density controls attenuation, radius groups nearby foliage, and grouping blends toward one value per leaf.',
  canopy:
    'Compute ambient exposure from the 3D density of nearby foliage. Adjust the sampling radius, light direction and shadow strength, then feed the result into Cel bands.',
  linear: 'Convert painted sRGB colours to linear multipliers for vertex tint.',
  srgb: 'Convert linear colour to sRGB for use in a base colour map.',
  surface:
    'Unconnected sockets use the original maps. Relief scales the normal map. Opacity can only remove coverage.',
  vertex:
    'Tint replaces the linear vertex colour. Shape uses height and constants. Bend and sweep offset X and Z. Twist uses turns. Spread changes radius.',
  ramp: 'Map a scalar to three sRGB colours. Move the midpoint to shift the middle tone.',
  light: 'Dot product with the original normal. This light direction is baked into the model.',
  foliage: 'Use as a Mix mask to separate bark (0) from foliage (1).',
  texture: 'Original albedo from the model, sampled in sRGB before lighting.',
  height: 'Normalised local Y, from the ground (0) to the highest point (1).',
  tint: 'Original linear vertex colours from the generator.',
  range: 'Smoothly remap the interval to 0–1. Reverse the limits to invert it.',
  edge: 'Sample alpha around the current texel. Use the result as the mask for an ink colour.',
  noise: 'Periodic interference pattern. Integer frequency keeps bark tiles seamless.',
  bands: 'Quantise a scalar into flat tones. Connect the result to a colour ramp.',
  mix: 'Blend A towards B. The mask multiplies the amount. An empty mask uses 1.',
  lines: 'Integer repeats along each UV axis. Use a negative value to reverse the slope.',
  grain: 'Original surface height from the alpha channel of the packed material texture.',
  normalMap: 'Original tangent-space normal as RGB data. Connect to Normal to keep fine detail.',
  normalXY: 'Convert two signed slopes to a unit tangent-space normal. Zero is flat.',
  cel: 'Convert the original texture to luminance, remap the range and quantise the result into flat tones.',
  metal: 'Original metallic channel. A value of 0 is dielectric and 1 is metallic.',
  scale: 'Multiply the input by Scale, then add Bias.',
  radius: 'Local distance to the trunk axis divided by the height of the model.',
  normalY: 'Upward normals return 1, horizontal normals return 0.5.',
}
const exampleNames = {
  anime: 'Anime',
  realism: 'Realism',
  sakura: 'Blossom',
  woodcut: 'Woodcut',
  aurora: 'Aurora',
  ember: 'Ember',
  copper: 'Copper',
  porcelain: 'Porcelain',
  gale: 'Gale',
}
function markup() {
  const button = (id, icon, label = '', hint = label) =>
    '<button id="sg' +
    id +
    '" title="' +
    hint +
    '" aria-label="' +
    hint +
    '">' +
    svg(icon) +
    (label ? '<span>' + label + '</span>' : '') +
    '</button>'
  return `<div class="sg-header">
  <h2 id="sgHeading">${svg('GitFork')} Shader graph</h2>
  <input id="sgName" aria-label="Graph name" maxlength="54">
  <div class="sg-history">${button('Undo', 'Undo2', '', 'Undo graph edit')}${button('Redo', 'Redo2', '', 'Redo graph edit')}</div>
  <div class="sg-file">
  ${button('New', 'RotateCcw', 'New', 'Start an empty graph')}${button('Open', 'FolderOpen', 'Open', 'Open graph or model JSON')}${button('Save', 'Save', 'Save', 'Download graph JSON')}${button('Source', 'Download', 'GLSL', 'Download GLSL and JSON')}
  <input id="sgFile" hidden type="file" accept=".json,application/json">
  </div>
  ${button('Cancel', 'X', '', 'Close without applying')}
 </div>
 <div class="sg-main">
  <div class="sg-work">
    <div class="sg-bar">
     <select id="sgGo" aria-label="Frame a group"><option value="">Go to…</option><option value="leaf">Foliage</option><option value="bark">Bark</option><option value="vertex">Vertices</option><option value="tree">Tree output</option></select>
     <button id="sgAdd" aria-expanded="false">＋ Add node</button>
     <button id="sgLayout" title="Arrange nodes">${svg('Waypoints')}<span>Arrange</span></button>
     <button id="sgAll" title="Show the full graph (Home)">${svg('Scan')}<span>Frame all</span></button>
     <div class="sg-zoom"><button id="sgShelf" aria-label="Show or hide examples" title="Show or hide examples" aria-pressed="true">${svg('GalleryVerticalEnd')}</button><button id="sgMinus" aria-label="Zoom out">−</button><button id="sgFit" title="Fit graph"></button><button id="sgPlus" aria-label="Zoom in">+</button></div>
    </div>
    <div id="sgArea" tabindex="0" aria-label="Shader graph canvas">
      <div class="sg-plane"><svg aria-hidden="true" width="1" height="1"></svg></div>
      <canvas id="sgMap" title="Drag to navigate the graph" aria-label="Graph overview"></canvas>
    </div>
    <div class="sg-hint" id="sgHint" role="status"></div>
    <div class="sg-presets"><div class="sg-kicker">Examples</div><div id="sgExamples"></div></div>
    <section id="sgPalette" hidden>
      <select id="sgScope" aria-label="Node group"><option value="leaf">Foliage</option><option value="bark">Bark</option><option value="vertex">Vertices</option></select>
      <input type="search" id="sgSearch" placeholder="Find a node…" aria-label="Search nodes" autocomplete="off">
      <div id="sgTypes"></div>
    </section>
  </div>
  <div id="sgDivider" role="separator" aria-label="Resize preview" tabindex="0" aria-orientation="vertical"></div>
  <div class="sg-side">
    <div class="sg-render">
      <canvas id="sgTexture" hidden aria-label="Material channel preview"></canvas>
      <canvas id="sgPreview" aria-label="Orbit the model or scroll to zoom"></canvas>
      <div class="sg-model"><strong></strong><small id="sgStatus">Preparing preview…</small></div>
      <div class="sg-before">${button('Before', 'Eye', 'Original', 'Compare with original')}${button('Frame', 'Scan', '', 'Frame model')}</div>
    </div>
    <div class="sg-channels">${svg('Layers2')}<select id="sgChannel" aria-label="Preview channel"><option value="model">3D model</option></select>
      <label class="sg-light" title="Preview lighting only">${svg('Sun')}<select id="sgLight" aria-label="Preview lighting">
        <option value="daylight">Daylight</option>
        <option value="overcast">Overcast</option>
        <option value="backlight">Backlight</option>
        <option value="evening">Low sun</option>
      </select></label>
    </div>
    <section id="sgProps"></section>
  </div>
 </div>
 <div class="sg-footer">
   <div id="sgSummary"></div>
   <button id="sgClear">Remove style</button>
   <button id="sgApply" class="primary">${svg('Check')} Apply style</button>
 </div>`
}

export function shaderEditor(tree, actions) {
  const modal = ui('dialog')
  modal.id = 'shaderDialog'
  modal.setAttribute('aria-labelledby', 'sgHeading')
  modal.innerHTML = markup()
  document.body.append(modal)
  const $ = (k) => modal.querySelector('#sg' + k)
  const empty = () => shaderGraph({ version: 1, name: 'Untitled' })
  const initial = tree.recipe.asset === 'rock' ? 'bark' : 'leaf'
  let graph = shaderGraph(tree.recipe.shader ?? 'anime'),
    selected,
    preview,
    source,
    previewTimer,
    messageTimer,
    addAt,
    dangling,
    original = false
  let activePreset = Object.entries(shaderPresets).find(([, p]) => p.name === graph.name)?.[0]
  const undo = [],
    redo = []
  const state = () => ({ graph, selected, activePreset })
  const stage = () => (selected && selected !== 'tree' ? selected.split(':')[0] : initial)
  const find = (id = selected, value = graph) =>
    id === 'tree' ? value.output : value[id?.split(':')[0]]?.find((n) => n.id === id?.split(':')[1])
  const preferred = (key = initial) =>
    sourceId(
      key,
      (graph[key].find((n) => n.type === 'ramp') ?? graph[key].find((n) => n.type === outputType(key)))
        .id,
    )
  const hasStyle = () =>
    !!graph.output?.unlit || shaderStages.some((k) => graph[k].length > 1 || graph.output?.[k + 'Size'])
  const hint = () => {
    $('Hint').textContent =
      'A   Add node     ·     F   Frame selection     ·     Home   Frame all     ·     Right-click a socket to disconnect'
    $('Hint').classList.remove('error')
  }
  function message(s, error = false) {
    clearTimeout(messageTimer)
    $('Hint').textContent = s
    $('Hint').classList.toggle('error', error)
    messageTimer = setTimeout(hint, error ? 4500 : 2800)
  }
  function output(fn) {
    edit((next) => fn((next.output ??= {})), 'tree')
  }
  function connect(id, key, from) {
    if (id === 'tree') {
      if (from && (!from.startsWith(key + ':') || find(from)?.type !== outputType(key)))
        return message('Connect the ' + titles[key] + ' output here.', true)
      output((o) => (o[key] = !!from))
    } else
      edit((next) => {
        saveLayout(next)
        const n = find(id, next)
        if (from) n.inputs[key] = localId(id.split(':')[0], from)
        else delete n.inputs[key]
      }, id)
  }
  function focus(key) {
    selected = key === 'tree' ? 'tree' : preferred(key)
    render(key)
  }
  const area = graphCanvas($('Area'), {
    shading: (unlit) => output((o) => (o.unlit = unlit)),
    message,
    zoom: (s) => {
      $('Fit').textContent = Math.round(s * 100) + '%'
    },
    select: (id) => {
      selected = id
      properties()
    },
    add: (pos, pin) => palette(pos, pin),
    connect,
    adjust: (id, key, v, commit) => {
      if (selected !== id) return
      const field = $('Props').querySelector('[data-param="' + key + '"]')
      if (!field) return
      field.value = v
      field.dispatchEvent(new Event(commit ? 'change' : 'input'))
    },
    size: (key, v) => output((o) => (o[key + 'Size'] = v)),
    toggle: (key) => output((o) => (o[key] = !passEnabled(graph, key))),
    move: (layout) => edit((next) => saveLayout(next, layout), selected, false, true),
  })
  function saveLayout(next, layout = area.layout) {
    for (const [id, pt] of layout)
      Object.assign(id === 'tree' ? (next.output ??= {}) : find(id, next), pt)
  }
  function refreshPreview() {
    clearTimeout(previewTimer)
    if (!preview) return
    previewTimer = setTimeout(() => {
      try {
        preview.show(graph)
        showChannel()
      } catch (err) {
        message(err.message, true)
      }
    }, 70)
  }
  function showChannel() {
    const value = $('Channel').value
    $('Texture').hidden = value === 'model'
    $('Preview').hidden = value !== 'model'
    $('Light').parentElement.hidden = value !== 'model'
    if (value === 'model' || !source) return
    const [key, channel] = value.split(':')
    const rows = stageNodes(graph, key, original)
    const out = rows.find((n) => n.type === 'surface')
    const canvas = $('Texture')
    canvas.width = canvas.height = Math.min(512, source.maps[key].albedo.image.width)
    sampleGraph(
      key,
      original ? [{ ...out, inputs: {} }] : rows,
      source.maps[key],
      [{ canvas, node: out }],
      channel,
    )
    $('Status').textContent = original ? 'Original map' : 'Map preview · ' + canvas.width + ' px'
  }
  function sync() {
    $('Undo').disabled = !undo.length
    $('Redo').disabled = !redo.length
    const count = shaderStages.reduce((n, key) => n + ids(graph, key).length - 1, 0)
    $('Summary').textContent =
      (count ? count + ' active operations' : 'Original model') +
      '   ·   ' +
      shaderSize({ ...tree.recipe, shader: graph }, 'leaf') +
      ' px foliage   /   ' +
      shaderSize({ ...tree.recipe, shader: graph }, 'bark') +
      ' px bark'
    for (const b of $('Examples').children)
      b.setAttribute('aria-pressed', b.dataset.preset === activePreset)
  }
  function render(fit = false) {
    if (selected !== 'tree' && !find())
      selected = preferred(graph.vertex.some(isLightField) ? 'vertex' : initial)
    $('Name').value = graph.name
    const closeUp = fit && fit !== 'all' && $('Area').clientWidth < 650
    area.set(graph, selected, closeUp ? selected : fit)
    sync()
    properties()
  }
  function push(prev) {
    undo.push(prev)
    if (undo.length > 60) undo.shift()
    redo.length = 0
  }
  function set(next, id, fit = initial, layout = false, preset = null) {
    const clean = next ? shaderGraph(next) : empty()
    push(state())
    graph = clean
    selected = id
    activePreset = preset
    render(fit === initial && !id && graph.vertex.some(isLightField) ? 'vertex' : fit)
    if (!layout) refreshPreview()
  }
  function edit(fn, id = selected, fit = false, layout = false) {
    try {
      const next = structuredClone(graph)
      fn(next)
      set(next, id, fit, layout, layout ? activePreset : null)
    } catch (err) {
      message(err.message, true)
      render()
    }
  }
  function history(from, to) {
    if (!from.length) return
    to.push(state())
    ;({ graph, selected, activePreset } = from.pop())
    render(stage())
    refreshPreview()
  }
  function remove() {
    if (selected === 'tree' || !shaderNodes[find().type].output) return
    const key = stage()
    edit(
      (next) => {
        next[key] = next[key].filter((n) => sourceId(key, n.id) !== selected)
        for (const k of shaderStages)
          for (const row of next[k])
            for (const [port, ref] of Object.entries(row.inputs))
              if (sourceId(k, ref) === selected) delete row.inputs[port]
      },
      sourceId(key, graph[key].find((n) => n.type === outputType(key)).id),
    )
  }
  function insert(type, copy) {
    const key = copy ? stage() : $('Scope').value
    const rows = graph[key]
    if (rows.length >= nodeLimit) return message('Maximum ' + nodeLimit + ' nodes per section.', true)
    let i = 1
    while (rows.some((n) => n.id === type + i)) i++
    const id = type + i
    const next = copy ? { ...structuredClone(copy), id } : { type, id, inputs: {} }
    const prior = selected === 'tree' ? null : find()
    const anchor = area.layout.get(selected)
    let pos = addAt ?? area.centre()
    if (copy) pos = { x: anchor.x + 28, y: anchor.y + 100 }
    const first =
      !dangling &&
      prior &&
      stage() === key &&
      Object.entries(shaderNodes[type].inputs).find(([, t]) => t === shaderNodes[prior.type].output)
    if (dangling && !dangling.port) {
      const match = Object.entries(shaderNodes[type].inputs).find(([, t]) => t === dangling.type)
      if (match) next.inputs[match[0]] = localId(key, dangling.node.id)
    }
    if (first && !copy) {
      next.inputs[first[0]] = prior.id
      if (!addAt) pos = { x: anchor.x + 256, y: anchor.y }
    }
    edit(
      (value) => {
        saveLayout(value)
        if (dangling?.port)
          find(dangling.node.id, value).inputs[dangling.port] = localId(
            dangling.node.stage,
            sourceId(key, id),
          )
        value[key].push({ ...next, ...area.free(pos, type) })
      },
      sourceId(key, id),
      key,
    )
    hidePalette()
  }
  function hidePalette() {
    dangling = null
    addAt = null
    $('Palette').hidden = true
    $('Add').setAttribute('aria-expanded', false)
  }
  function palette(pos, pin) {
    addAt = pos
    dangling = pin
    $('Scope').value = pin?.node.stage ?? stage()
    $('Scope').disabled = !!pin
    $('Palette').hidden = false
    $('Add').setAttribute('aria-expanded', true)
    $('Search').value = ''
    types()
    $('Search').focus()
  }
  function types() {
    const query = $('Search').value.trim().toLowerCase()
    const list = $('Types')
    list.replaceChildren()
    for (const group of new Set(Object.values(shaderNodes).map((n) => n.category))) {
      const nodes = Object.entries(shaderNodes).filter(
        ([type, spec]) =>
          spec.output &&
          (!dangling ||
            (dangling.port
              ? spec.output === dangling.type
              : Object.values(spec.inputs).includes(dangling.type))) &&
          spec.category === group &&
          available(type, $('Scope').value) &&
          (spec.label + ' ' + spec.category + ' ' + type).toLowerCase().includes(query),
      )
      if (!nodes.length) continue
      list.append(ui('div', group, 'sg-kicker'))
      for (const [type, spec] of nodes) {
        const b = ui('button', spec.label, spec.output)
        b.dataset.type = type
        b.onclick = () => insert(type)
        b.title = brief[type] ?? spec.label
        list.append(b)
      }
    }
    if (!list.children.length) list.append(ui('p', 'No matching nodes'))
  }
  function properties() {
    const root = $('Props')
    root.replaceChildren()
    root.scrollTop = 0
    const header = ui('div', null, 'sg-propTitle')
    if (selected === 'tree') {
      root.append(
        ui('div', 'Master', 'sg-kicker'),
        ui('strong', 'Tree output'),
        ui(
          'p',
          'Toggle each input to compare the styled branch with its original. Set each resolution on the output node. Model inherits the material settings.',
        ),
      )
      for (const key of shaderStages) {
        const b = ui(
          'button',
          titles[key] + ' · ' + (passEnabled(graph, key) ? 'Connected' : 'Bypassed'),
        )
        b.onclick = () => focus(key)
        root.append(b)
      }
      root.append(
        ui(
          'p',
          '4K uses about 192 MiB for three raw RGBA maps per material, plus mipmaps and export buffers.',
        ),
      )
      return
    }
    const key = stage(),
      n = find(),
      spec = shaderNodes[n.type]
    root.append(ui('div', titles[key] + '   /   ' + spec.category, 'sg-kicker'))
    const h = ui('input', null, 'sg-label')
    h.setAttribute('aria-label', 'Node label')
    h.value = n.label || spec.label
    h.maxLength = 54
    h.title = 'Rename ' + spec.label
    h.onchange = () => {
      const text = h.value.trim()
      edit(
        (next) => {
          const row = find(selected, next)
          if (text && text !== spec.label) row.label = text
          else delete row.label
        },
        selected,
        false,
        true,
      )
    }
    header.append(h, ui('code', n.id))
    if (spec.output) {
      const clone = ui('button', 'Copy'),
        del = ui('button', 'Delete')
      clone.title = 'Duplicate node'
      clone.onclick = () => insert(n.type, find())
      del.onclick = remove
      header.append(clone, del)
    }
    root.append(header)
    if (brief[n.type]) root.append(ui('p', brief[n.type]))
    if (!workspace(graph).live.has(selected))
      root.append(ui('p', 'Connect this node to an active output to see its effect.', 'sg-muted'))
    for (const [key, p] of Object.entries(spec.params)) {
      const label = ui('label', null, 'sg-control')
      const title = ui('span', cap(key))
      const color = typeof p.value === 'string'
      const bar = ui('input'),
        field = ui('input')
      bar.type = color ? 'color' : 'range'
      field.type = color ? 'text' : 'number'
      if (!color)
        for (const f of [bar, field]) {
          f.min = p.min
          f.max = p.max
          f.step = p.step
        }
      if (color) field.maxLength = 7
      for (const f of [bar, field]) f.value = n.params[key]
      field.dataset.param = key
      bar.setAttribute('aria-label', cap(key))
      field.setAttribute('aria-label', cap(key) + ' value')
      let start,
        accepted = n.params[key]
      function change(el) {
        const value = color ? el.value : Number(el.value)
        if (color ? !/^#[\da-f]{6}$/i.test(value) : !el.value || !el.validity.valid) return
        if (!start) {
          start = state()
          push(start)
          graph = structuredClone(graph)
        }
        const node = find()
        accepted = value
        node.params[key] = value
        activePreset = null
        if (el === bar) field.value = value
        else bar.value = value
        area.update({ ...node, id: selected }, graph)
        sync()
        refreshPreview()
      }
      for (const f of [bar, field]) {
        f.oninput = () => change(f)
        // Changing groups can replace the inspector before blur fires.
        // Restore this control's last valid value, independent of selection.
        f.onchange = f.onblur = () => {
          f.value = accepted
          start = null
        }
      }
      label.append(title, bar, field)
      root.append(label)
    }
    const keyForNode = stage()
    for (const [key, type] of Object.entries(socketTypes(n.type, keyForNode))) {
      const label = ui('label', null, 'sg-link ' + type)
      const control = ui('select')
      control.dataset.input = key
      control.setAttribute('aria-label', n.id + ' ' + key + ' source')
      control.add(new Option(!spec.output ? 'Original' : key === 'mask' ? '1' : '0', ''))
      for (const group of [keyForNode, ...shaderStages.filter((k) => k !== keyForNode)]) {
        for (const item of graph[group]) {
          const def = shaderNodes[item.type]
          if (item === n || def.output !== type || (group !== keyForNode && def.scope !== 'any'))
            continue
          const ref = sourceId(group, item.id)
          control.add(
            new Option(
              (group === keyForNode ? '' : titles[group] + ' / ') +
                (item.label || def.label) +
                ' · ' +
                item.id,
              ref,
            ),
          )
        }
      }
      control.value = n.inputs[key] ? sourceId(keyForNode, n.inputs[key]) : ''
      control.onchange = () => connect(selected, key, control.value)
      label.append(ui('span', cap(key)), control)
      root.append(label)
    }
  }
  function compare() {
    original = !original
    $('Before').setAttribute('aria-pressed', original)
    preview?.compare(original)
    showChannel()
  }
  const file = () => 'treegen-' + graph.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()
  $('Before').onclick = compare
  $('Frame').onclick = () => preview?.reset()
  $('Name').onchange = (e) =>
    edit((next) => {
      next.name = e.target.value
    })
  $('Undo').onclick = () => history(undo, redo)
  $('Redo').onclick = () => history(redo, undo)
  $('Open').onclick = () => $('File').click()
  $('File').onchange = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    try {
      if (f.size > 256 * 1024) throw Error('Choose a graph or model JSON below 256 KB')
      const value = JSON.parse(await f.text())
      if (!value?.shader && !shaderStages.some((k) => Array.isArray(value?.[k])))
        throw Error('No shader graph found')
      set(value.shader ?? value)
    } catch (err) {
      message(err.message, true)
    } finally {
      e.target.value = ''
    }
  }
  $('Save').onclick = () => download(JSON.stringify(graph, null, 2), file() + '.json')
  $('Source').onclick = () => download(graphArchive(graph), file() + '-shader.zip')
  $('New').onclick = () => set(null)
  $('Clear').onclick = () => {
    set(null)
    message('Original materials and shape. Choose Apply style to confirm.')
  }
  $('Cancel').onclick = () => modal.close()
  $('Apply').onclick = async () => {
    const shader = hasStyle() ? shaderGraph(graph) : null
    modal.inert = true
    try {
      await actions.apply(shader)
      modal.close()
    } catch (e) {
      message(e.message, true)
    } finally {
      modal.inert = false
    }
  }
  const divider = $('Divider')
  const resize = (width) => {
    const side = Math.max(316, Math.min(modal.clientWidth * 0.55, width))
    modal.style.setProperty('--sg-side', Math.round(side) + 'px')
    divider.setAttribute('aria-valuenow', Math.round(side))
  }
  divider.onpointerdown = (e) => {
    divider.setPointerCapture(e.pointerId)
  }
  divider.onpointermove = (e) => {
    if (divider.hasPointerCapture(e.pointerId)) resize(modal.getBoundingClientRect().right - e.clientX)
  }
  divider.ondblclick = () => modal.style.removeProperty('--sg-side')
  divider.onkeydown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      resize(modal.querySelector('.sg-side').clientWidth + (e.key === 'ArrowRight' ? -35 : 35))
    }
  }
  $('Shelf').onclick = () => {
    const shelf = modal.querySelector('.sg-presets')
    shelf.hidden = !shelf.hidden
    $('Shelf').setAttribute('aria-pressed', !shelf.hidden)
  }
  $('Go').onchange = (e) => {
    if (e.target.value) focus(e.target.value)
    e.target.value = ''
  }
  $('Scope').onchange = types
  $('All').onclick = () => area.fit()
  for (const key of ['leaf', 'bark'])
    for (const channel of [
      'albedo',
      'normal',
      'roughness',
      'metallic',
      'ao',
      'height',
      ...(key === 'leaf' ? ['opacity'] : []),
    ]) {
      $('Channel').add(
        new Option(titles[key] + ' / ' + (channel === 'ao' ? 'AO' : cap(channel)), key + ':' + channel),
      )
    }
  $('Light').onchange = () => preview?.illuminate($('Light').value)
  $('Channel').onchange = showChannel
  for (const [key, preset] of Object.entries(shaderPresets)) {
    const b = ui('button', null, 'sg-example')
    b.title = preset.name
    b.dataset.preset = key
    const tile = ui('span')
    b.append(tile, ui('small', exampleNames[key]))
    b.onclick = () => set(key, undefined, initial, false, key)
    $('Examples').append(b)
  }
  $('Minus').onclick = () => area.zoom(0.8)
  $('Plus').onclick = () => area.zoom(1.25)
  $('Fit').onclick = () => area.fit(stage())
  $('Layout').onclick = () =>
    edit(
      (value) => {
        for (const n of [...shaderStages.flatMap((k) => value[k]), value.output ?? {}]) {
          delete n.x
          delete n.y
        }
      },
      selected,
      stage(),
      true,
    )
  $('Add').onclick = () => ($('Palette').hidden ? palette() : hidePalette())
  $('Search').oninput = types
  $('Search').onkeydown = (e) => {
    if (e.key === 'Enter') $('Types').querySelector('button')?.click()
  }
  modal.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.target.closest('#sgPalette,#sgAdd')) hidePalette()
    },
    true,
  )
  modal.onkeydown = (e) => {
    e.stopPropagation()
    if (e.key === 'Escape' && !$('Palette').hidden) {
      e.preventDefault()
      hidePalette()
      return
    }
    if (e.target.matches('input,select')) return
    if (e.key === 'Escape' && area.wiring) {
      e.preventDefault()
      area.cancel()
      hint()
      return
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      remove()
    }
    if (e.key.toLowerCase() === 'f') area.fit(selected)
    if (e.key === 'Home') {
      e.preventDefault()
      area.fit()
    }
    if (e.key.toLowerCase() === 'a' && !e.metaKey && !e.ctrlKey) palette()
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      if (e.shiftKey) history(redo, undo)
      else history(undo, redo)
    }
  }
  const resized = new ResizeObserver(() => area.fit($('Area').clientWidth < 650 ? selected : stage()))
  modal.onclose = () => {
    clearTimeout(messageTimer)
    clearTimeout(previewTimer)
    resized.disconnect()
    area.dispose()
    preview?.dispose()
    if (source && source !== tree) source.dispose()
    modal.remove()
    actions.close()
  }
  modal.querySelector('.sg-model strong').textContent = tree.name
  modal.showModal()
  $('Area').focus()
  hint()
  render(graph.vertex.some(isLightField) ? 'vertex' : initial)
  resized.observe($('Area'))
  requestAnimationFrame(() => {
    if (!modal.open) return
    try {
      source = tree.recipe.shader
        ? new ThreeJSTreeGen({
            ...tree.recipe,
            resolution: Math.min(tree.recipe.resolution, 1024),
            ...(tree.recipe.barkResolution && {
              barkResolution: Math.min(tree.recipe.barkResolution, 1024),
            }),
            shader: false,
          })
        : tree
      area.maps(source.maps)
      preview = shaderPreview($('Preview'), source, (s, error) => {
        if ($('Channel').value === 'model') $('Status').textContent = s
        if (error) message(s, true)
      })
      preview.illuminate($('Light').value)
      preview.compare(original)
      preview.show(graph)
    } catch (e) {
      message(e.message, true)
      $('Status').textContent = 'GPU preview unavailable'
    }
  })
  return { read: () => (hasStyle() ? structuredClone(graph) : null), set: (next) => set(next) }
}
