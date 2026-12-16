import { shaderNodes, stageNodes, shaderStages, mapSizes } from '../../src/shader/schema.js'
import { svg } from '../icons.js'
import { sampleGraph } from './samples.js'
import {
  specs,
  ports as inputs,
  width,
  examples,
  controls,
  titleHeight,
  rowHeight,
  size,
  arrange,
  navigatorMap,
  extent,
  workspace,
  titles,
} from './workspace.js'
const display = {
  blade: 'Leaf scale',
  x: 'Value',
  y: 'Y',
  a: 'A',
  b: 'B',
  ao: 'AO',
  color: 'Colour',
  albedo: 'Base colour',
  tint: 'Vertex tint',
  ...titles,
}
const icons = {
  Inputs: 'Layers2',
  Math: 'Hash',
  Pattern: 'Grid3x3',
  Colour: 'Palette',
  Material: 'Hexagon',
  Constants: 'SlidersHorizontal',
  Output: 'Box',
}
const hasSwatch = (n) => n.type === 'ramp' || n.type === 'color'
const limit = (v, min, max) => Math.max(min, Math.min(v, max))
const el = (type, cls, text) => {
  const e = document.createElement(type)
  e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
export function graphCanvas(area, callbacks) {
  const plane = area.querySelector('.sg-plane'),
    links = area.querySelector('svg')
  let maps,
    tiles = [],
    pending = 0,
    graph,
    rows,
    layout,
    active,
    scale = 1,
    tx = 0,
    ty = 0,
    drag,
    wire,
    extra
  const cards = new Map(),
    groups = new Map()
  const navigator = navigatorMap(area.querySelector('canvas'), (x, y) => {
    tx = area.clientWidth / 2 - x * scale
    ty = area.clientHeight / 2 - y * scale
    draw()
  })
  for (const key of shaderStages) {
    const group = el('div', 'sg-frame ' + key),
      button = el('button', '', titles[key])
    button.title = 'Frame ' + titles[key].toLowerCase() + ' nodes'
    button.onclick = () => fit(key)
    group.append(button)
    plane.insertBefore(group, links)
    groups.set(key, group)
  }
  const where = (e) => {
    const rect = area.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  const local = ({ x, y }) => ({ x: Math.round((x - tx) / scale), y: Math.round((y - ty) / scale) })
  const offset = (n, port) => {
    const { x, y } = layout.get(n.id)
    if (!port) return { x: x + width, y: y + titleHeight / 2 }
    return {
      x,
      y: y + titleHeight + rowHeight / 2 + rowHeight * inputs(n).findIndex(([k]) => k === port),
    }
  }
  function draw() {
    plane.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')'
    const grid = scale < 0.45 ? 72 : scale < 0.7 ? 36 : 24
    area.style.backgroundSize = grid * scale + 'px ' + grid * scale + 'px'
    area.style.backgroundPosition = tx + 'px ' + ty + 'px'
    callbacks.zoom(scale)
    navigator(rows, layout, active, {
      x: -tx / scale,
      y: -ty / scale,
      w: area.clientWidth / scale,
      h: area.clientHeight / scale,
    })
    for (const [key, group] of groups) {
      const { x, y, w, h } = extent(
        rows.filter((n) => n.stage === key),
        layout,
      )
      Object.assign(group.style, {
        left: x - 28 + 'px',
        top: y - 65 + 'px',
        width: w + 56 + 'px',
        height: h + 94 + 'px',
      })
    }
    const wires = []
    function link(a, b, t, hot) {
      const curve = Math.max(36, Math.abs(a.x - b.x) * 0.48)
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute(
        'd',
        'M' +
          a.x +
          ' ' +
          a.y +
          ' C' +
          (a.x + curve) +
          ' ' +
          a.y +
          ' ' +
          (b.x - curve) +
          ' ' +
          b.y +
          ' ' +
          b.x +
          ' ' +
          b.y,
      )
      path.setAttribute('class', t + (hot ? ' hot' : ''))
      wires.push(path)
    }
    for (const n of rows) {
      const { x, y } = layout.get(n.id)
      const card = cards.get(n.id)
      card.style.left = x + 'px'
      card.style.top = y + 'px'
      card.classList.toggle('selected', active === n.id)
      for (const [key, type] of inputs(n)) {
        const source = rows.find((r) => r.id === n.inputs[key])
        if (source) link(offset(source), offset(n, key), type, [source.id, n.id].includes(active))
      }
    }
    if (wire && extra) {
      const pt = offset(wire.node, wire.port)
      link(wire.port ? extra : pt, wire.port ? pt : extra, wire.type, true)
    }
    links.replaceChildren(...wires)
  }
  function fit(focus = 'all') {
    if (!rows || !area.clientWidth) return
    const group =
      focus === 'all'
        ? rows
        : rows.filter(
            (n) => n.stage === focus || n.id === focus || (n.stage === 'tree' && focus === 'leaf'),
          )
    if (!group.length) return
    const { x, y, w, h } = extent(group, layout)
    const single = group.length === 1,
      all = focus === 'all'
    const W = area.clientWidth,
      H = area.clientHeight
    scale = limit(
      Math.min(W / (w + 96), H / (h + (single ? 54 : 118))),
      all ? 0.045 : single ? 0.35 : 0.12,
      1.14,
    )
    tx = W / 2 - (x + w / 2) * scale
    ty = H / 2 - (y + h / 2 - (single ? 0 : 17)) * scale
    draw()
  }
  function zoom(factor, pt = { x: area.clientWidth / 2, y: area.clientHeight / 2 }) {
    const next = limit(scale * factor, 0.045, 2.2)
    tx = pt.x - ((pt.x - tx) * next) / scale
    ty = pt.y - ((pt.y - ty) * next) / scale
    scale = next
    draw()
  }
  function repaint() {
    if (pending) return
    pending = requestAnimationFrame(() => {
      pending = 0
      for (const key of ['leaf', 'bark'])
        sampleGraph(
          key,
          stageNodes(graph, key, true),
          maps?.[key],
          tiles.filter((t) => t.stage === key),
        )
    })
  }
  function swatch(n, bar) {
    const c = n.params
    const gradient = bar.querySelector('.sg-gradient')
    if (gradient)
      gradient.style.background =
        'linear-gradient(90deg,' +
        c.shadows +
        ',' +
        c.midtones +
        ' ' +
        c.midpoint * 100 +
        '%,' +
        c.lights +
        ')'
    for (const f of bar.querySelectorAll('input')) f.value = c[f.dataset.key]
  }
  function inline(input, n, key) {
    input.dataset.key = key
    input.setAttribute('aria-label', n.id + ' ' + key)
    input.title = key
    input.onpointerdown = () => {
      if (n.id !== active) select(n.id)
    }
    input.oninput = () => {
      if (n.id !== active) select(n.id)
      callbacks.adjust(n.id, key, input.value, false)
    }
    input.onchange = () => callbacks.adjust(n.id, key, input.value, true)
    return input
  }
  function slider(n, key) {
    const p = shaderNodes[n.type].params[key],
      line = el('label', 'sg-slider')
    const input = inline(el('input'), n, key)
    input.type = 'range'
    input.min = p.min
    input.max = p.max
    input.step = p.step
    input.value = n.params[key]
    line.append(input, el('output', '', n.params[key]))
    return line
  }
  function socket(n, type, port) {
    const pin = el('button', 'sg-pin ' + type + (port ? ' input' : ' output'))
    const connected = port ? n.inputs[port] : rows.some((r) => Object.values(r.inputs).includes(n.id))
    pin.classList.toggle('connected', !!connected)
    pin.dataset.id = n.id
    pin.dataset.port = port ?? ''
    pin.dataset.kind = type
    pin.title =
      (port ? (connected ? 'Right-click to disconnect · ' : '') + port : 'Output') + ' / ' + type
    pin.setAttribute('aria-label', n.id + ' ' + (port || 'output') + ' ' + type)
    pin.oncontextmenu = (e) => {
      e.preventDefault()
      cancel()
      if (port && connected) callbacks.connect(n.id, port, null)
    }
    pin.onclick = (e) => {
      if (!e.detail) {
        e.stopPropagation()
        choose({ node: n, type, port })
      }
    }
    return pin
  }
  function card(n, live) {
    const def = specs(n),
      out = def.output ?? (n.type === 'tree' ? null : n.stage)
    const block = el(
      'div',
      'sg-node ' + (def.output ?? 'sink') + ' sg-' + n.stage + (live ? '' : ' unused'),
    )
    block.dataset.node = n.id
    block.style.height = size(n) + 'px'
    block.style.width = width + 'px'
    const title = el('button', 'sg-title')
    if (n.label) title.translate = false
    title.innerHTML = svg(n.type === 'tree' ? 'TreeDeciduous' : icons[def.category])
    title.append(
      el('span', '', n.label || (n.type === 'surface' ? titles[n.stage] + ' PBR' : def.label)),
    )
    title.title = (n.label ?? def.label) + ' · ' + n.id
    title.onclick = (e) => {
      if (!e.detail) select(n.id)
    }
    block.append(title)
    if (out) block.append(socket(n, out))
    const ports = inputs(n)
    for (const [key, type] of ports) {
      const line = el('div', 'sg-socketRow')
      line.append(socket(n, type, key), el('span', '', display[key] ?? key))
      if (n.type === 'tree') {
        const toggle = el('button', 'sg-switch')
        toggle.title = 'Toggle ' + titles[key]
        toggle.setAttribute('aria-pressed', !!n.inputs[key])
        toggle.onclick = () => callbacks.toggle(key)
        line.append(toggle)
      } else if (!n.inputs[key])
        line.append(el('small', '', !def.output ? 'Original' : key === 'mask' ? '1' : '0'))
      block.append(line)
    }
    if (examples[n.type]) {
      const tile = el('div', 'sg-sample')
      tile.style.height = examples[n.type] + 'px'
      const canvas = el('canvas')
      canvas.width = canvas.height = 128
      tile.append(canvas)
      block.append(tile)
      tiles.push({ node: { ...n, id: n.local }, stage: n.stage, canvas })
    }
    if (n.type === 'tree') {
      const mode = el('select')
      mode.add(new Option('PBR lighting', 'pbr'))
      mode.add(new Option('Unlit colour', 'unlit'))
      mode.setAttribute('aria-label', 'Tree shading')
      mode.value = graph.output?.unlit ? 'unlit' : 'pbr'
      mode.onchange = () => callbacks.shading(mode.value === 'unlit')
      const option = el('div', 'sg-mode')
      option.append(mode)
      block.append(option)
      block.append(el('div', 'sg-outputLabel', 'Texture size'))
      for (const key of ['leaf', 'bark']) {
        const label = el('label', 'sg-size', titles[key]),
          select = el('select')
        select.setAttribute('aria-label', titles[key] + ' texture size')
        select.add(new Option('Model', '0'))
        for (const v of mapSizes) select.add(new Option(String(v), v))
        select.value = graph.output?.[key + 'Size'] ?? 0
        select.onchange = () => callbacks.size(key, +select.value)
        label.append(select)
        block.append(label)
      }
    }
    if (hasSwatch(n)) {
      const bar = el('div', 'sg-swatch')
      if (n.type === 'ramp') bar.append(el('div', 'sg-gradient'))
      for (const key of n.type === 'ramp' ? ['shadows', 'midtones', 'lights'] : ['color']) {
        const input = inline(el('input'), n, key)
        input.type = 'color'
        bar.append(input)
      }
      swatch(n, bar)
      block.append(bar)
    }
    if (controls[n.type]) block.append(slider(n, controls[n.type]))
    if (!ports.length && !hasSwatch(n) && !controls[n.type] && !examples[n.type]) {
      block.append(
        el(
          'div',
          'sg-summary',
          {
            height: 'Root → tip',
            tint: 'Linear RGB',
            foliage: '0 bark · 1 leaf',
            radius: 'Local XZ',
            normalY: 'Up axis',
          }[n.type] ?? '0 – 1',
        ),
      )
    }
    cards.set(n.id, block)
    plane.append(block)
  }
  function select(id) {
    active = id
    draw()
    callbacks.select(id)
  }
  function cancel() {
    wire = null
    extra = null
    area.removeAttribute('data-wire')
    area.querySelectorAll('.armed').forEach((e) => e.classList.remove('armed'))
    if (rows) draw()
  }
  function choose(pin) {
    if (wire && !!wire.port !== !!pin.port) {
      const [source, target] = wire.port ? [pin, wire] : [wire, pin]
      cancel()
      callbacks.connect(target.node.id, target.port, source.node.id)
    } else {
      cancel()
      wire = pin
      area.dataset.wire = pin.type
      const node = cards.get(pin.node.id)
      node.querySelector('[data-port="' + (pin.port ?? '') + '"]').classList.add('armed')
      callbacks.message(pin.port ? 'Pick a matching output.' : 'Pick a matching input.')
    }
  }
  const asPin = (e) => ({
    node: rows.find((n) => n.id === e.dataset.id),
    type: e.dataset.kind,
    port: e.dataset.port || undefined,
  })
  area.onpointerdown = (e) => {
    if (e.target.closest('input,select,.sg-slider,.sg-switch,.sg-frame,#sgMap')) return
    if (drag || (e.button !== 0 && e.button !== 1)) return
    const pt = where(e),
      pin = e.target.closest('.sg-pin'),
      id = e.target.closest('.sg-node')?.dataset.node
    area.setPointerCapture(e.pointerId)
    if (pin && wire) {
      choose(asPin(pin))
      return
    }
    if (!pin) cancel()
    drag = { ...pt, i: e.pointerId, tx, ty, id, pt: layout.get(id), pin: pin && asPin(pin) }
    if (pin) choose(drag.pin)
    else if (id) select(id)
    else area.classList.add('panning')
  }
  area.onpointermove = (e) => {
    if (!drag || drag.i !== e.pointerId) return
    const pt = where(e),
      x = pt.x - drag.x,
      y = pt.y - drag.y
    if (!drag.moved && Math.abs(x) + Math.abs(y) < 4) return
    drag.moved = true
    if (drag.pin) extra = local(pt)
    else if (drag.id)
      layout.set(drag.id, {
        x: limit(Math.round(drag.pt.x + x / scale), -20000, 20000),
        y: limit(Math.round(drag.pt.y + y / scale), -20000, 20000),
      })
    else {
      tx = drag.tx + x
      ty = drag.ty + y
    }
    draw()
  }
  function end(e) {
    if (!drag || e.pointerId !== drag.i) return
    const action = drag
    drag = null
    area.classList.remove('panning')
    if (e.type === 'pointercancel') {
      if (action.id) layout.set(action.id, action.pt)
      cancel()
      return
    }
    if (!action.moved) return
    if (action.pin) {
      const pin = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sg-pin')
      if (pin) choose(asPin(pin))
      else {
        const end = local(where(e))
        cancel()
        if (['float', 'color'].includes(action.pin.type)) {
          if (action.pin.port) end.x -= width
          callbacks.add(end, action.pin)
        }
      }
    } else if (action.id) callbacks.move(layout)
  }
  area.onpointerup = end
  area.onpointercancel = end
  area.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(-limit(e.deltaY, -120, 120) * 0.0017), where(e))
  }
  area.oncontextmenu = (e) => {
    e.preventDefault()
    if (!e.target.closest('.sg-node')) callbacks.add(local(where(e)))
  }
  return {
    fit,
    zoom,
    cancel,
    get layout() {
      return layout
    },
    get wiring() {
      return !!wire
    },
    centre() {
      return local({ x: area.clientWidth / 2 - (width * scale) / 2, y: area.clientHeight / 2 - 50 })
    },
    maps(data) {
      maps = data
      repaint()
    },
    dispose() {
      cancelAnimationFrame(pending)
    },
    free(pos, type) {
      const height = size({ type })
      const pt = { ...pos }
      for (let i = 0; i < rows.length + 1; i++) {
        const conflicts = rows.filter((n) => {
          const q = layout.get(n.id)
          return (
            Math.abs(q.x - pt.x) < width + 22 && pt.y + height + 20 > q.y && pt.y < q.y + size(n) + 20
          )
        })
        if (!conflicts.length) break
        pt.y = Math.max(...conflicts.map((n) => layout.get(n.id).y + size(n) + 24))
      }
      return pt
    },
    update(n, value) {
      graph = value
      rows = workspace(value).rows
      const card = cards.get(n.id)
      const bar = card.querySelector('.sg-swatch'),
        slider = card.querySelector('.sg-slider')
      if (bar) swatch(n, bar)
      if (slider) {
        const v = n.params[controls[n.type]]
        slider.querySelector('input').value = v
        slider.querySelector('output').textContent = v
      }
      repaint()
    },
    set(value, id, focus) {
      drag = null
      wire = null
      extra = null
      area.removeAttribute('data-wire')
      graph = value
      active = id
      const flat = workspace(graph)
      rows = flat.rows
      layout = arrange(rows)
      for (const el of cards.values()) el.remove()
      cards.clear()
      tiles = []
      for (const n of rows) card(n, flat.live.has(n.id))
      if (focus) fit(focus)
      else draw()
      repaint()
    },
  }
}
