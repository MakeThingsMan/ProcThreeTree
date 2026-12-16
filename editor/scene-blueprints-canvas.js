import { width, gap, titleHeight, rowHeight } from './shader/workspace.js'
import { blueprintNodes } from './scene-blueprints-runtime.js'
import { svg as icon } from './icons.js'

export function element(tag, className = '', text = '') {
  const el = document.createElement(tag)
  el.className = className
  el.textContent = text
  return el
}

const icons = {
  start: 'Power', tick: 'Repeat', keyDown: 'Keyboard', keyUp: 'Keyboard', keyHeld: 'Keyboard',
  onTimer: 'Timer', onEnter: 'LogIn', onExit: 'LogOut', onEvent: 'Radio',
  branch: 'GitBranch', setVariable: 'Variable', setTransform: 'Axis3d', addTransform: 'Move',
  setVisible: 'Eye', toggleVisible: 'ToggleLeft', startTimer: 'Timer', stopTimer: 'TimerOff',
  setState: 'Workflow', sendEvent: 'Send',
  number: 'Hash', time: 'Clock3', delta: 'Triangle', pressed: 'Keyboard', getVariable: 'Variable',
  getTransform: 'Axis3d', visible: 'Eye', math: 'Calculator', unary: 'Spline', compare: 'Scale',
  timerActive: 'Timer', isState: 'Workflow', eventValue: 'Radio', random: 'Dices',
}
export const nodeIcon = (type) => icon(icons[type] ?? 'Box')

export function button(label, action, className = '') {
  const el = element('button', className, label)
  el.type = 'button'
  el.onclick = action
  return el
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const coordinate = (v) => clamp(Math.round(v), -20000, 20000)
export const pathLabel = (node, path) => node.type === 'branch' ? (path === 'then' ? 'True' : 'False') : 'Then'
const spec = (node) => blueprintNodes[node.type]
const height = (node) => titleHeight + rowHeight * ((spec(node).paths?.length ?? 1) + Object.keys(spec(node).inputs ?? {}).length)

function subtitle({ params: p, type }) {
  if (p.field) return p.field + ' · ' + p.axis.toUpperCase()
  if (type === 'number') return String(p.value)
  if (p.machine) return `${p.machine} · ${p.state}`
  if (p.timer) return p.mode ? `${p.timer} · ${p.mode}` : p.timer
  if (p.event) return p.event
  if (type === 'random') return 'Seed ' + p.seed
  if (p.key) return p.key.replace(/^(Key|Digit)(?=.$)/, '')
  return p.variable ?? p.operation ?? ''
}

// As in Shader Graph, keep cards and SVG paths in the same transformed plane.
// A flow wire belongs to its source path, a value wire to its destination input.
export function blueprintCanvas(area, { select, move, connect, message, zoomLabel, search }) {
  const plane = element('div', 'bp-plane')
  const svg = (name) => document.createElementNS('http://www.w3.org/2000/svg', name)
  const links = svg('svg')
  links.setAttribute('aria-hidden', 'true')
  area.append(plane)
  area.tabIndex = 0
  area.setAttribute('aria-label', 'Blueprint canvas')
  const cards = new Map(), pins = new Map()
  let scale = 1, tx = 0, ty = 0, rows = [], active, drag, wire, preview
  const point = (e) => {
    const rect = area.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  const local = ({ x, y }) => ({ x: (x - tx) / scale, y: (y - ty) / scale })
  const centre = () => ({ x: area.clientWidth / 2, y: area.clientHeight / 2 })
  const pinId = (id, port) => id + ':' + port

  function draw() {
    plane.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')'
    const step = (scale < .45 ? 72 : 24) * scale + 'px'
    area.style.backgroundSize = step + ' ' + step
    area.style.backgroundPosition = tx + 'px ' + ty + 'px'
    zoomLabel.textContent = Math.round(scale * 100) + '%'
    const offset = (node) => drag?.node === node && drag.position ? drag.position : node
    for (const node of rows) {
      const card = cards.get(node.id)
      card.classList.toggle('bp-active', node.id === active)
      const { x, y } = offset(node)
      card.style.transform = 'translate(' + x + 'px,' + y + 'px)'
    }

    function end(pin) {
      const { x, y } = offset(pin.node)
      return { x: x + (pin.output ? width : 0), y: y + titleHeight + rowHeight * (pin.index + .5) }
    }
    function line(a, b, kind, hot) {
      const curve = Math.max(36, Math.abs(a.x - b.x) * .48)
      const path = svg('path')
      path.setAttribute('d', ['M', a.x, a.y, 'C', a.x + curve, a.y, b.x - curve, b.y, b.x, b.y].join(' '))
      path.setAttribute('class', 'bp-' + kind + (hot ? ' bp-hot' : ''))
      links.append(path)
    }
    links.replaceChildren()
    for (const pin of pins.values()) {
      pin.el.classList.toggle('bp-armed', pin === wire)
      pin.el.classList.remove('bp-connected')
      pin.el.setAttribute('aria-pressed', String(pin === wire))
    }
    for (const pin of pins.values()) {
      if (!pin.link) continue
      const other = pins.get(pinId(pin.link, pin.output ? 'in' : 'out'))
      pin.el.classList.add('bp-connected')
      other.el.classList.add('bp-connected')
      const [from, to] = pin.output ? [pin, other] : [other, pin]
      line(end(from), end(to), pin.kind, active === from.node.id || active === to.node.id)
    }
    if (wire && preview) {
      const fixed = end(wire)
      line(wire.output ? fixed : preview, wire.output ? preview : fixed, wire.kind, true)
    }
  }

  function zoom(factor, pt = centre()) {
    const next = clamp(scale * factor, .01, 2.2)
    tx = pt.x - (pt.x - tx) * next / scale
    ty = pt.y - (pt.y - ty) * next / scale
    scale = next
    draw()
  }

  function frame(group = rows) {
    if (!group.length) {
      scale = 1
      tx = ty = 0
    } else {
      const x = Math.min(...group.map((n) => n.x)), y = Math.min(...group.map((n) => n.y))
      const w = Math.max(...group.map((n) => n.x)) + width - x
      const h = Math.max(...group.map((n) => n.y + height(n))) - y
      scale = clamp(Math.min(area.clientWidth / (w + 80), area.clientHeight / (h + 80)), .005, 1.12)
      tx = centre().x - (x + w / 2) * scale
      ty = centre().y - (y + h / 2) * scale
    }
    draw()
  }

  function free(type) {
    const pos = local(centre())
    const x = coordinate(pos.x - width / 2)
    let y = coordinate(pos.y - height({ type }) / 2)
    for (let i = 0; i < rows.length; i++) {
      const conflicts = rows.filter((n) =>
        Math.abs(n.x - x) < width + gap / 3 && y + height({ type }) + 20 > n.y && y < n.y + height(n) + 20)
      if (!conflicts.length) break
      y = coordinate(Math.max(...conflicts.map((n) => n.y + height(n) + 24)))
    }
    return { x, y }
  }

  function cancel() {
    wire = preview = drag = null
    area.classList.remove('bp-panning')
    message('')
    draw()
  }

  function choose(pin) {
    if (wire && pin.output !== wire.output) {
      const [source, target] = pin.output ? [pin, wire] : [wire, pin]
      cancel()
      if (source.kind !== target.kind) return message('Connect flow to flow or number to number.')
      if (source.kind === 'flow') connect(source.node.id, 'next', source.port, target.node.id)
      else connect(target.node.id, 'inputs', target.port, source.node.id)
    } else {
      wire = pin === wire ? null : pin
      preview = null
      message(wire ? 'Choose a ' + pin.kind + (pin.output ? ' input.' : ' output.') : '')
      draw()
    }
  }

  function socket(node, index, kind, port, output, label, link) {
    const pin = { node, index, kind, port, output, link }
    const side = output ? 'output' : 'input'
    const el = button('', (e) => {
      if (!e.detail) choose(pin)
    }, 'bp-pin bp-' + kind + ' bp-' + side)
    el.dataset.pin = pinId(node.id, port)
    const description = spec(node).label + ' · ' + label + ' ' + kind + ' ' + side
    el.title = description + (link ? ' · Right-click to disconnect' : '')
    el.setAttribute('aria-label', description)
    el.oncontextmenu = (e) => {
      e.preventDefault()
      cancel()
      if (link) connect(node.id, output ? 'next' : 'inputs', port, null)
    }
    pin.el = el
    pins.set(el.dataset.pin, pin)
    return el
  }

  function pick(id) {
    active = id
    select(id)
    draw()
  }

  function card(node) {
    const { label, kind, paths, inputs } = spec(node)
    const block = element('div', 'bp-card bp-' + kind)
    block.dataset.node = node.id
    block.style.width = width + 'px'
    const title = button(label, (e) => {
      if (!e.detail) pick(node.id)
    }, 'bp-title')
    title.insertAdjacentHTML('afterbegin', nodeIcon(node.type))
    const detail = element('small', '', subtitle(node))
    const { machine, timer, event, key, variable } = node.params
    if (machine || timer || event || key || variable) detail.translate = false
    title.append(detail)
    title.title = 'Select or drag to move · Arrow keys to nudge'
    title.onkeydown = (e) => {
      const step = e.shiftKey ? 32 : 8
      const offsets = { ArrowUp: [0, -step], ArrowDown: [0, step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] }
      if (!Object.hasOwn(offsets, e.key)) return
      e.preventDefault()
      const [x, y] = offsets[e.key]
      move(node.id, { x: coordinate(node.x + x), y: coordinate(node.y + y) })
      cards.get(node.id)?.firstChild.focus({ preventScroll: true })
    }
    block.append(title)
    if (kind === 'Value') {
      const row = element('div', 'bp-port')
      row.append(element('span', '', 'Number'), socket(node, 0, 'number', 'out', true, 'Result'))
      block.append(row)
    } else {
      paths.forEach((path, index) => {
        const row = element('div', 'bp-port')
        const name = pathLabel(node, path)
        if (kind === 'Action' && !index) row.append(socket(node, index, 'flow', 'in', false, 'Run'), 'Run')
        row.append(element('span', '', name), socket(node, index, 'flow', path, true, name, node.next[path]))
        block.append(row)
      })
    }
    for (const name of Object.keys(inputs ?? {})) {
      const source = node.inputs[name]
      const row = element('div', 'bp-port')
      row.append(socket(node, block.childElementCount - 1, 'number', name, false, name, source), name)
      if (!source) row.append(element('output', '', name === 'visible' ? (node.params[name] ? 'Show' : 'Hide') : node.params[name]))
      block.append(row)
    }
    cards.set(node.id, block)
    plane.append(block)
  }

  const pinAt = (el) => pins.get(el?.closest('.bp-pin')?.dataset.pin)
  area.onpointerdown = (e) => {
    if (drag || (e.button !== 0 && e.button !== 1)) return
    const pin = pinAt(e.target)
    const id = e.target.closest('.bp-card')?.dataset.node
    const node = e.button === 0 && rows.find((n) => n.id === id)
    if (pin && wire) return choose(pin)
    if (pin) choose(pin)
    else {
      cancel()
      if (node) pick(id)
      else area.classList.add('bp-panning')
    }
    area.setPointerCapture(e.pointerId)
    drag = { pointer: e.pointerId, pt: point(e), node, pin, tx, ty }
  }
  area.onpointermove = (e) => {
    if (drag?.pointer !== e.pointerId) return
    const pt = point(e), dx = pt.x - drag.pt.x, dy = pt.y - drag.pt.y
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return
    drag.moved = true
    if (drag.pin) preview = local(pt)
    else if (drag.node) {
      drag.position = { x: coordinate(drag.node.x + dx / scale), y: coordinate(drag.node.y + dy / scale) }
    } else {
      tx = drag.tx + dx
      ty = drag.ty + dy
    }
    draw()
  }
  area.onpointerup = (e) => {
    if (drag?.pointer !== e.pointerId) return
    const action = drag
    drag = null
    area.classList.remove('bp-panning')
    if (!action.moved) return
    if (action.pin) {
      const other = pinAt(document.elementFromPoint(e.clientX, e.clientY))
      if (other) choose(other)
      else cancel()
    } else if (action.node) move(action.node.id, action.position)
  }
  area.onpointercancel = cancel
  area.onwheel = (e) => {
    e.preventDefault()
    if (!drag) zoom(Math.exp(-clamp(e.deltaY, -120, 120) * .0017), point(e))
  }
  area.oncontextmenu = (e) => {
    e.preventDefault()
    if (!e.target.closest('.bp-card')) search.focus()
  }
  return {
    zoom, frame, free, cancel,
    get wiring() { return !!wire },
    set(nodes, id, fit) {
      rows = nodes
      active = id
      wire = preview = drag = null
      area.classList.remove('bp-panning')
      cards.clear()
      pins.clear()
      plane.replaceChildren(links)
      rows.forEach(card)
      if (fit) frame()
      else draw()
    },
  }
}
