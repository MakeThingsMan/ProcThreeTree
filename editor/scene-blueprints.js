import { blueprintNodes, readBlueprints } from './scene-blueprints-runtime.js'
import { blueprintCanvas, button, element, nodeIcon, pathLabel } from './scene-blueprints-canvas.js'
import { svg } from './icons.js'
import { t } from './locales/index.js'
export { readBlueprints, createRuntime } from './scene-blueprints-runtime.js'

// Eager CSS stays in the Studio stylesheet (including the standalone HTML build).
// Node can also import this entry point to validate saved projects.
if (import.meta.env) import.meta.glob('./scene-blueprints.css', { eager: true })

const templates = {
  Blank: [],
  Spin: [
    { id: 'tick', type: 'tick', x: 0, y: 0, next: { then: 'spin' } },
    { id: 'delta', type: 'delta', x: 0, y: 108 },
    { id: 'spin', type: 'addTransform', x: 280, y: 0, params: { field: 'rotation', axis: 'y' }, inputs: { value: 'delta' } },
  ],
  'Blink light': [
    { id: 'start', type: 'start', next: { then: 'timer' } },
    { id: 'timer', type: 'startTimer', x: 280, params: { mode: 'repeat', seconds: .5 } },
    { id: 'pulse', type: 'onTimer', y: 148, next: { then: 'blink' } },
    { id: 'blink', type: 'toggleVisible', x: 280, y: 148 },
  ],
  'Timed switch': [
    { id: 'start', type: 'start', next: { then: 'off' } },
    { id: 'timeout', type: 'onTimer', y: 104, next: { then: 'off' } },
    { id: 'off', type: 'setState', x: 280, params: { state: 'Off' } },
    { id: 'hide', type: 'onEnter', y: 208, params: { state: 'Off' }, next: { then: 'hidden' } },
    { id: 'hidden', type: 'setVisible', x: 280, y: 208, params: { visible: 0 } },
    { id: 'space', type: 'keyDown', y: 352, next: { then: 'on' } },
    { id: 'on', type: 'setState', x: 280, y: 352, params: { state: 'On' }, next: { then: 'timer' } },
    { id: 'timer', type: 'startTimer', x: 560, y: 352, params: { seconds: 3 } },
    { id: 'show', type: 'onEnter', y: 464, params: { state: 'On' }, next: { then: 'visible' } },
    { id: 'visible', type: 'setVisible', x: 280, y: 464 },
  ],
  'Random turn': [
    { id: 'press', type: 'keyDown', next: { then: 'send' } },
    { id: 'angle', type: 'random', y: 108, params: { min: -Math.PI, max: Math.PI } },
    { id: 'send', type: 'sendEvent', x: 280, inputs: { value: 'angle' } },
    { id: 'receive', type: 'onEvent', y: 296, next: { then: 'turn' } },
    { id: 'angleValue', type: 'eventValue', y: 404 },
    { id: 'turn', type: 'setTransform', x: 280, y: 296, params: { field: 'rotation', axis: 'y' }, inputs: { value: 'angleValue' } },
  ],
}

export function starterBlueprint(id, name, template = 'Spin') {
  return readBlueprints([{ id, name, nodes: templates[template] }])[0]
}

// One scene history command for both the shared asset and any component changes.
export function blueprintCommand(scene, graphs, selection, id) {
  const command = {}
  if (graphs !== scene.blueprints) {
    command.settings = { blueprints: [scene.blueprints ?? [], readBlueprints(graphs)] }
  }
  const ids = new Set(selection.map((item) => item.id))
  for (const key of ['objects', 'entities']) {
    const changes = []
    for (const before of scene[key] ?? []) {
      if (!ids.has(before.id) || before.blueprintId === id) continue
      const after = { ...before }
      if (id) after.blueprintId = id
      else delete after.blueprintId
      changes.push([before, after])
    }
    if (changes.length) command[key] = changes
  }
  return command
}

function options(select, choices, value) {
  select.replaceChildren()
  for (const [id, name, literal] of choices) {
    const option = new Option(name, id)
    if (literal) option.translate = false
    select.add(option)
  }
  select.value = value
}
function dropdown(label, choices, value, change) {
  const select = element('select')
  select.setAttribute('aria-label', label)
  options(select, choices, value)
  select.onchange = () => change(select.value)
  return select
}
function field(name, input) {
  const label = element('label', '', name)
  label.append(input)
  return label
}

// An icon button keeps its name for assistive technology and the tooltip.
function tool(label, icon, action, className = 'bp-icon') {
  const el = button('', action, className)
  el.innerHTML = svg(icon)
  el.title = label
  el.setAttribute('aria-label', label)
  return el
}

function objects(scene) {
  return [...(scene.objects ?? []), ...(scene.entities ?? [])]
}

function graphEditor(ctx) {
  const dialog = element('dialog', 'bp-editor')
  dialog.setAttribute('aria-label', 'Blueprint editor')
  const toolbar = element('div', 'bp-toolbar')
  const choose = element('select')
  choose.setAttribute('aria-label', 'Blueprint asset')
  const name = element('input', 'bp-name')
  name.maxLength = 100
  name.setAttribute('aria-label', 'Blueprint name')
  const attach = element('input')
  attach.type = 'checkbox'
  const attachLabel = field('Attach to selection', attach)
  const remove = tool('Delete asset', 'Trash2', deleteGraph, 'bp-icon bp-danger')
  const body = element('div', 'bp-body')
  const palette = element('div', 'bp-palette')
  const search = element('input')
  search.type = 'search'
  search.placeholder = 'Find nodes'
  search.setAttribute('aria-label', 'Find nodes')
  const list = element('div', 'bp-list')
  const find = element('div', 'bp-find')
  find.innerHTML = svg('Search')
  find.append(search)
  palette.append(find, list)
  const stage = element('div', 'bp-stage')
  const area = element('div', 'bp-area')
  const inspector = element('div', 'bp-properties')
  body.append(palette, stage, inspector)
  const status = element('span', 'bp-hint')
  status.setAttribute('role', 'status')
  const message = (text) => { status.textContent = text || (graph?.nodes.length ? '' : 'Pick a node on the left to begin') }
  const undo = tool('Undo (Ctrl+Z)', 'Undo2', () => travel(past, future))
  const redo = tool('Redo (Ctrl+Shift+Z)', 'Redo2', () => travel(future, past))
  const zoomLabel = button('100%', () => canvas.frame())
  zoomLabel.title = 'Frame all nodes (Home)'
  const canvas = blueprintCanvas(area, { select, move, connect, message, zoomLabel, search })
  const history = element('div', 'bp-float bp-history')
  history.append(undo, redo)
  const view = element('div', 'bp-float bp-zoom')
  view.append(
    tool('Zoom out', 'Minus', () => canvas.zoom(.8)), zoomLabel, tool('Zoom in', 'Plus', () => canvas.zoom(1.25)),
    tool('Frame all nodes (Home)', 'Scan', () => canvas.frame()),
  )
  area.title = 'Drag to pan · Scroll to zoom · Drag between ports to connect · Right-click a port to unlink'
  stage.append(area, status, history, view)
  const create = dropdown('New blueprint from template', [
    ['', 'New from…'], ...Object.keys(templates).map((key) => [key, key]),
  ], '', (key) => {
    create.value = ''
    if (key && discard()) open(undefined, true, starterBlueprint(ctx.id(), key + ' ' + (library().length + 1), key))
  })
  const mark = element('span', 'bp-mark')
  mark.innerHTML = svg('Workflow')
  toolbar.append(mark, name, element('i'), choose, create, tool('Duplicate', 'Copy', duplicate), remove,
    element('span', 'bp-space'), attachLabel,
    button('Cancel', () => { if (discard()) dialog.close() }, 'bp-cancel'), button('Apply', apply, 'bp-apply'))
  dialog.append(toolbar, body)
  document.body.append(dialog)

  let graph, original, active, selection
  const past = [], future = []
  const library = () => ctx.current().blueprints ?? []
  const selected = () => graph.nodes.find((node) => node.id === active)
  const users = () => objects(ctx.current()).filter((o) => o.blueprintId === graph.id)
  function open(id, attachNew = false, copy) {
    if (ctx.playing()) return
    original = library().find((g) => g.id === id)
    selection = ctx.selected()
    graph = original ? readBlueprints([original])[0] : copy ?? starterBlueprint(ctx.id(), 'Spin ' + (library().length + 1))
    const items = library().map((g) => [g.id, g.name, true])
    if (!original) items.push([graph.id, 'New blueprint'])
    options(choose, items, graph.id)
    name.value = graph.name
    attachLabel.hidden = !selection.length
    attach.checked = !!selection.length && attachNew
    attachLabel.title = 'Replace the Blueprint component on ' + selection.length + ' selected items'
    remove.disabled = !original
    remove.title = 'Delete and detach from ' + users().length + ' items'
    past.length = future.length = 0
    active = graph.nodes[0]?.id
    search.value = ''
    fillPalette()
    if (!dialog.open) dialog.showModal()
    paint(true)
    area.focus()
  }
  function discard() {
    const dirty = !original || past.length || name.value !== graph.name || attach.checked
    return !dirty || window.confirm(t('ui.discard_unapplied_blueprint_changes'))
  }
  function switchGraph(id) {
    if (discard()) open(id, !id)
    else choose.value = graph.id
  }
  choose.onchange = () => switchGraph(choose.value)
  function duplicate() {
    open(undefined, false, { ...graph, name: name.value.slice(0, 95) + ' copy', id: ctx.id() })
  }
  function apply() {
    if (ctx.playing()) return
    const next = { ...graph, name: name.value }
    const graphs = original ? library().map((g) => g.id === graph.id ? next : g) : [...library(), next]
    let command
    try {
      command = blueprintCommand(ctx.current(), graphs, attach.checked ? selection : [], next.id)
    } catch (error) {
      return message(error.message)
    }
    ctx.run(command)
    dialog.close()
  }
  function deleteGraph() {
    if (ctx.playing() || !original) return
    const linked = users()
    if (!window.confirm(t('message.delete_0_and_detach_it_from_1_items', [original.name, linked.length]))) return
    ctx.run(blueprintCommand(ctx.current(), library().filter((g) => g.id !== graph.id), linked))
    dialog.close()
  }
  function fillPalette() {
    list.replaceChildren()
    const term = search.value.trim().toLowerCase()
    for (const group of ['Event', 'Action', 'Value']) {
      const entries = Object.entries(blueprintNodes).filter(([type, spec]) =>
        spec.kind === group && (type + ' ' + spec.label).toLowerCase().includes(term))
      if (!entries.length) continue
      list.append(element('strong', 'bp-' + group, group + 's'))
      for (const [type, spec] of entries) {
        const entry = button(spec.label, () => add(type), 'bp-' + group)
        entry.insertAdjacentHTML('afterbegin', nodeIcon(type))
        list.append(entry)
      }
    }
    if (!list.childElementCount) list.append(element('p', '', 'No matching nodes'))
  }
  search.oninput = fillPalette
  function paint(fit = false, keepFields = false) {
    undo.disabled = !past.length
    redo.disabled = !future.length
    message('')
    canvas.set(graph.nodes, active, fit)
    if (!keepFields) properties()
  }
  function edit(nodes, id, keepFields = false) {
    let next
    try {
      next = readBlueprints([{ ...graph, nodes }])[0]
    } catch (error) {
      message(error.message)
      return false
    }
    past.push({ graph, active })
    if (past.length > 60) past.shift()
    future.length = 0
    active = id
    graph = next
    paint(false, keepFields)
    return true
  }
  function travel(from, to) {
    if (!from.length) return
    to.push({ graph, active })
    const snapshot = from.pop()
    graph = snapshot.graph
    active = snapshot.active
    paint()
  }
  function select(id) {
    active = id
    properties()
  }
  function add(type) {
    const node = { type, id: ctx.id(), ...canvas.free(type) }
    if (edit([...graph.nodes, node], node.id)) {
      canvas.frame()
      area.focus()
    }
  }
  function move(id, point) {
    edit(graph.nodes.map((n) => n.id === id ? { ...n, ...point } : n), id)
  }
  function removeNode() {
    if (!selected()) return
    const unlink = (links) => Object.fromEntries(Object.entries(links).filter(([, id]) => id !== active))
    edit(graph.nodes.filter((n) => n.id !== active).map((n) =>
      ({ ...n, inputs: unlink(n.inputs), next: unlink(n.next) })), undefined)
    area.focus()
  }
  function connect(id, field, port, dest) {
    const nodes = graph.nodes.map((n) => {
      if (n.id !== id) return n
      const links = { ...n[field] }
      if (dest) links[port] = dest
      else delete links[port]
      return { ...n, [field]: links }
    })
    if (!edit(nodes, id)) properties()
  }
  function setParam(key, value) {
    const node = selected()
    const params = { ...node.params, [key]: value }
    return edit(graph.nodes.map((n) => n.id === active ? { ...n, params } : n), active, true)
  }
  function parameter(group, node, key, def) {
    const value = node.params[key]
    const label = key === 'key' ? 'Key code' : key[0].toUpperCase() + key.slice(1)
    let input
    if (key === 'target') {
      const prefabs = new Map((ctx.current().prefabs ?? []).map((p) => [p.id, p.name ?? p.recipe?.species]))
      const choices = objects(ctx.current()).map((o) => [o.id, (o.name ?? prefabs.get(o.prefab) ?? 'Tree') + ' · ' + o.id.slice(-8), true])
      choices.unshift(['', 'Self'])
      if (!choices.some(([id]) => id === value)) choices.push([value, 'Missing · ' + value])
      input = dropdown(label, choices, value, (v) => setParam(key, v))
    } else if (key === 'visible') {
      input = dropdown(label, [[1, 'Show'], [0, 'Hide']], Number(value !== 0), (v) => setParam(key, Number(v)))
    } else if (Array.isArray(def)) {
      input = dropdown(label, def.map((v) => [v, v]), value, (v) => setParam(key, v))
    } else {
      input = element('input')
      input.value = value
      if (typeof def === 'number') {
        input.type = 'number'
        input.step = key === 'seed' ? '1' : 'any'
      }
      input.onchange = () => {
        const v = input.type === 'number' ? input.valueAsNumber : input.value.trim()
        if (!setParam(key, v)) input.value = selected().params[key]
      }
    }
    group.append(field(label, input))
  }
  function group(title) {
    const section = element('section')
    section.append(element('h4', '', title))
    return section
  }
  function properties() {
    inspector.replaceChildren()
    const node = selected()
    if (!node) {
      const empty = element('div', 'bp-empty')
      empty.innerHTML = svg('SquareDashedMousePointer')
      empty.append(element('p', '', 'Select a node to edit its settings and connections.'))
      inspector.append(empty)
      return
    }
    const spec = blueprintNodes[node.type]
    const display = (n) => (graph.nodes.indexOf(n) + 1) + ' · ' + blueprintNodes[n.type].label
    const choices = (kind) => graph.nodes.filter((n) => n !== node && blueprintNodes[n.type].kind === kind)
      .map((n) => [n.id, display(n)])
    const head = element('div', 'bp-head bp-' + spec.kind)
    head.innerHTML = nodeIcon(node.type)
    const heading = element('div')
    heading.append(element('strong', '', spec.label), element('small', '', spec.kind + ' · node ' + (graph.nodes.indexOf(node) + 1)))
    head.append(heading)
    inspector.append(head)
    const settings = group('Settings'), links = group('Connections')
    for (const [key, def] of Object.entries(spec.params)) parameter(settings, node, key, def)
    for (const [key, def] of Object.entries(spec.inputs ?? {})) {
      const label = key.length > 1 ? key[0].toUpperCase() + key.slice(1) + ' from' : key.toUpperCase() + ' from'
      const input = dropdown(label, [['', 'Fixed value'], ...choices('Value')], node.inputs[key] ?? '',
        (v) => connect(node.id, 'inputs', key, v))
      links.append(field(label, input))
      if (!node.inputs[key]) parameter(settings, node, key, def)
    }
    for (const path of spec.paths ?? []) {
      const label = pathLabel(node, path)
      const input = dropdown(label, [['', 'End'], ...choices('Action')], node.next[path] ?? '',
        (v) => connect(node.id, 'next', path, v))
      links.append(field(label, input))
    }
    for (const section of [settings, links]) if (section.childElementCount > 1) inspector.append(section)
    const help = []
    if (node.params.key) help.push('Use a physical key code such as KeyW, ArrowUp or Space.')
    if (node.params.variable) help.push('Variables start at 0 and are local to each component.')
    if (node.params.field) help.push('Metres, radians or scale factor. Use Delta time for rates per second.')
    if (['branch', 'setVisible', 'compare', 'visible', 'pressed'].includes(node.type)) help.push('Zero is false. Any other number is true.')
    if (node.type === 'start') help.push('Runs once on the first frame of Play.')
    if (node.type === 'tick') help.push('Runs once per frame in Play.')
    if (node.params.timer) help.push('Timer names are local to this object. Start replaces an existing timer. Repeat fires at most once per frame. Pause freezes timers.')
    if (node.params.machine) help.push('Each machine starts unset. Set state changes it immediately and queues Exit then Enter after this chain. Setting the same state does nothing.')
    if (node.params.event || node.type === 'eventValue') help.push('Send event runs matching Custom event handlers on the target after this chain. Event value reads the sent number, or 0 outside a handler.')
    if (node.type === 'random') help.push('Draws once per action. Play restarts the sequence. Shared seed matches draws across objects; per object varies them by object ID.')
    if (help.length) inspector.append(element('p', 'bp-help', help.join(' ')))
    const footer = element('div', 'bp-foot')
    footer.append(button('Frame', () => canvas.frame([node])), button('Delete', removeNode, 'bp-danger'))
    inspector.append(footer)
  }
  dialog.oncancel = (e) => {
    if (canvas.wiring) {
      canvas.cancel()
      e.preventDefault()
    } else if (!discard()) e.preventDefault()
  }
  dialog.onkeydown = (e) => {
    e.stopPropagation()
    if (e.target.closest('input, select')) return
    if (e.key === 'Delete' || e.key === 'Backspace') removeNode()
    else if (e.key === 'Home') canvas.frame()
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') (e.shiftKey ? redo : undo).click()
    else if (e.key.toLowerCase() === 'f' && selected()) canvas.frame([selected()])
    else if (e.key.toLowerCase() === 'a') search.focus()
    else return
    e.preventDefault()
  }
  return { open, close: () => dialog.close() }
}

export function install(ctx) {
  const editor = graphEditor(ctx)
  const component = element('details')
  component.open = true
  const select = dropdown('Blueprint component', [], '', (id) => {
    if (!ctx.playing()) ctx.run(blueprintCommand(ctx.current(), ctx.current().blueprints, ctx.selected(), id || undefined))
  })
  const actions = element('div', 'dockActions')
  const edit = button('Edit graph', () => editor.open(select.value))
  actions.append(button('New blueprint', () => editor.open(undefined, true)), edit)
  component.append(element('summary', '', 'Blueprint'), field('Script', select), actions)
  ctx.inspector.append(component)
  const browse = button('Blueprints', () => {
    const id = !edit.disabled ? select.value : ctx.current().blueprints?.[0]?.id
    editor.open(id, !id)
  })
  ctx.toolbar.append(browse)
  ctx.menu('Empty with Blueprint', (point) => {
    if (ctx.playing()) return
    const scene = ctx.current()
    const library = scene.blueprints ?? []
    const graph = starterBlueprint(ctx.id(), 'Spin ' + (library.length + 1))
    const object = { id: ctx.id(), name: 'Blueprint', kind: 'empty', blueprintId: graph.id,
      position: point.toArray(), rotation: [0, 0, 0], scale: [1, 1, 1] }
    let command
    try {
      command = blueprintCommand(scene, [...library, graph], [])
    } catch (error) {
      return ctx.notify(error.message)
    }
    ctx.run({ ...command, objects: [[null, object]] })
    ctx.select([object.id])
    editor.open(graph.id)
  })
  return {
    refresh() {
      const selection = ctx.selected()
      const library = ctx.current().blueprints ?? []
      const current = selection[0]?.blueprintId ?? ''
      const mixed = selection.some((item) => (item.blueprintId ?? '') !== current)
      const choices = [['', 'None'], ...library.map((g) => [g.id, g.name, true])]
      options(select, choices, mixed ? ' ' : current)
      if (mixed) {
        const option = new Option('Mixed', ' ')
        option.disabled = true
        select.add(option)
        select.value = ' '
      }
      component.hidden = !selection.length
      browse.disabled = select.disabled = actions.firstChild.disabled = ctx.playing()
      edit.disabled = ctx.playing() || mixed || !current
      if (ctx.playing()) editor.close()
    },
    exit: editor.close,
  }
}
