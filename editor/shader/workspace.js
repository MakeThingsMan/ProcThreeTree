import {
  shaderNodes,
  shaderStages,
  socketTypes,
  stageNodes,
  sourceId,
  sortedNodes,
  outputType,
  passEnabled,
} from '../../src/shader/schema.js'

export const titles = { leaf: 'Foliage', bark: 'Bark', vertex: 'Vertices', tree: 'Tree output' }
export const master = {
  label: 'Tree output',
  category: 'Output',
  inputs: { bark: 'bark', leaf: 'leaf', vertex: 'vertex' },
  params: {},
}
export const specs = (n) => (n.type === 'tree' ? master : shaderNodes[n.type])
export const ports = (n) =>
  Object.entries(n.type === 'tree' ? master.inputs : socketTypes(n.type, n.stage))
export const width = 190,
  gap = 66,
  titleHeight = 40,
  rowHeight = 28
export const examples = {
  texture: 112,
  normalMap: 100,
  grain: 96,
  alpha: 96,
  cel: 120,
  surface: 108,
  roughness: 86,
  occlusion: 86,
  lines: 70,
  noise: 82,
}
export const controls = {
  canopy: 'radius',
  sky: 'density',
  value: 'value',
  ramp: 'midpoint',
  bands: 'steps',
  cel: 'steps',
  edge: 'pixels',
  mix: 'amount',
  wave: 'cycles',
  noise: 'frequency',
  lines: 'width',
  power: 'power',
  scale: 'scale',
  grade: 'saturation',
  normalXY: 'strength',
  light: 'elevation',
  range: 'low',
}
export const size = (n) => {
  if (n.type === 'tree') return 290
  const h =
    titleHeight +
    10 +
    ports(n).length * rowHeight +
    (examples[n.type] ?? 0) +
    (controls[n.type] ? 39 : 0) +
    (n.type === 'ramp' ? 79 : n.type === 'color' ? 51 : 0)
  return h === titleHeight + 10 ? h + 28 : h
}
export const ids = (graph, stage) =>
  sortedNodes(stage, stageNodes(graph, stage)).map((n) => sourceId(stage, n.id))

// All stages occupy the same world space. Qualified IDs let the same parameter
// drive the canopy, bark and geometry without duplicating its value.
export function workspace(graph) {
  const rows = [],
    inputs = {},
    live = new Set(['tree'])
  for (const stage of shaderStages) {
    if (passEnabled(graph, stage)) for (const id of ids(graph, stage)) live.add(id)
    for (const node of graph[stage]) {
      const id = sourceId(stage, node.id)
      if (node.type === outputType(stage) && passEnabled(graph, stage)) inputs[stage] = id
      const wires = Object.entries(node.inputs).map(([port, ref]) => [port, sourceId(stage, ref)])
      rows.push({ ...node, id, stage, local: node.id, inputs: Object.fromEntries(wires) })
    }
  }
  rows.push({ id: 'tree', type: 'tree', stage: 'tree', params: {}, ...graph.output, inputs })
  return { rows, live }
}
export function extent(rows, layout) {
  const items = rows.map((n) => ({ ...layout.get(n.id), height: size(n) }))
  const x = Math.min(...items.map((pt) => pt.x)),
    y = Math.min(...items.map((pt) => pt.y))
  const w = Math.max(...items.map((pt) => pt.x)) + width - x,
    h = Math.max(...items.map((pt) => pt.y + pt.height)) - y
  return { x, y, w, h }
}
function branch(stage, rows, layout) {
  const byId = new Map(rows.map((n) => [n.id, n])),
    levels = new Map()
  function walk(n, i) {
    if (!n || (levels.has(n) && levels.get(n) >= i)) return
    levels.set(n, i)
    for (const ref of Object.values(n.inputs)) walk(byId.get(ref), i + 1)
  }
  walk(
    rows.find((n) => n.type === outputType(stage)),
    0,
  )
  const depth = Math.max(...levels.values(), 1),
    cols = new Map()
  for (const n of [...levels.keys(), ...rows.filter((r) => !levels.has(r))]) {
    const column = levels.get(n) ?? depth
    if (!cols.has(column)) cols.set(column, [])
    cols.get(column).push(n)
  }
  for (const [col, nodes] of cols) {
    let y = -(nodes.reduce((h, n) => h + size(n) + 24, 0) - 24) / 2
    for (const n of nodes) {
      layout.set(n.id, { x: -col * (width + gap), y: Math.round(y) })
      y += size(n) + 24
    }
  }
  return extent(rows, layout).h
}
export function arrange(rows) {
  const layout = new Map(),
    heights = {}
  for (const stage of shaderStages)
    heights[stage] = branch(
      stage,
      rows.filter((r) => r.stage === stage),
      layout,
    )
  const centers = {
    leaf: 0,
    vertex: (heights.vertex + heights.leaf) / 2 + 170,
    bark: -(heights.bark + heights.leaf) / 2 - 170,
  }
  layout.set('tree', { x: width + gap + 40, y: -145 })
  for (const n of rows) {
    if (n.type !== 'tree') layout.get(n.id).y += Math.round(centers[n.stage])
    if (n.x !== undefined && n.y !== undefined) layout.set(n.id, { x: n.x, y: n.y })
  }
  return layout
}
export function navigatorMap(canvas, jump) {
  const context = canvas.getContext('2d')
  let factor, left, top
  function travel(e) {
    const box = canvas.getBoundingClientRect()
    jump((e.clientX - box.left - left) / factor, (e.clientY - box.top - top) / factor)
  }
  canvas.onpointerdown = (e) => {
    e.stopPropagation()
    canvas.setPointerCapture(e.pointerId)
    travel(e)
  }
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) travel(e)
  }
  canvas.ondblclick = (e) => e.stopPropagation()
  return (rows, layout, active, view) => {
    const { x, y, w, h } = extent(rows, layout),
      W = canvas.clientWidth,
      H = canvas.clientHeight
    if (!W || !H) return
    if (canvas.width !== 2 * W || canvas.height !== 2 * H) {
      canvas.width = 2 * W
      canvas.height = 2 * H
    }
    factor = Math.min((W - 14) / w, (H - 14) / h)
    left = (W - w * factor) / 2 - x * factor
    top = (H - h * factor) / 2 - y * factor
    context.setTransform(2, 0, 0, 2, 0, 0)
    context.clearRect(0, 0, W, H)
    const palette = { leaf: '#59c59b', bark: '#d9aa78', vertex: '#a996f1', tree: '#78affd' }
    for (const n of rows) {
      const pt = layout.get(n.id)
      context.fillStyle = active === n.id ? 'white' : palette[n.stage]
      context.fillRect(
        left + factor * pt.x,
        top + factor * pt.y,
        width * factor,
        Math.max(2, size(n) * factor),
      )
    }
    context.fillStyle = 'rgba(235,248,255,.1)'
    context.strokeStyle = '#e4ffffb0'
    for (const mode of ['fillRect', 'strokeRect'])
      context[mode](left + factor * view.x, top + factor * view.y, view.w * factor, view.h * factor)
  }
}
