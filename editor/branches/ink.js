import { along } from './space.js'

export function drawingOverlay(canvas) {
  const ink = document.createElement('canvas')
  ink.id = 'branchInk'
  ink.setAttribute('aria-hidden', 'true')
  const c = ink.getContext('2d')
  const teal = '#00785f',
    white = '#fbfffc',
    gold = '#ffbd52'
  function resize() {
    const scale = Math.min(devicePixelRatio, 2)
    ink.width = Math.round(canvas.clientWidth * scale)
    ink.height = Math.round(canvas.clientHeight * scale)
    c.scale(scale, scale)
    c.lineCap = 'round'
    c.lineJoin = 'round'
  }
  function dot(p, r, fill, edge = white) {
    c.beginPath()
    c.arc(p.x, p.y, r, 0, 2 * Math.PI)
    c.fillStyle = fill
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = edge
    c.stroke()
  }
  function line(points, width, stroke) {
    c.beginPath()
    for (const p of points) c.lineTo(p.x, p.y)
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
  function mark(points, active = true, root = false) {
    line(points, active ? 4.6 : 3, active ? '#f6fff6d9' : '#ffffff91')
    line(points, active ? 2.2 : 1.5, active ? teal : '#317669ad')
    if (active) {
      if (!root) dot(points[0], 6, white, teal)
      dot(along(points, 0.5), 5, gold, white)
      dot(points.at(-1), 6, teal)
    }
  }
  function tip(p) {
    dot(p, 9, '#00785fc0')
    line(
      [
        { x: p.x - 4, y: p.y },
        { x: p.x + 4, y: p.y },
      ],
      1.6,
      white,
    )
    line(
      [
        { x: p.x, y: p.y - 4 },
        { x: p.x, y: p.y + 4 },
      ],
      1.6,
      white,
    )
  }
  function preview(points, brush) {
    const n = points.length - 1
    if (!n) return dot(points[0], 5, teal)
    for (let i = 0; i < n; i++) {
      const f = (1 - i / n) * (1 - brush.taper) + brush.taper
      line([points[i], points[i + 1]], 2 + brush.width * 5 * f, teal)
    }
    const m = brush.shoots
    for (let i = 0; i < m; i++) {
      const t = 0.19 + (0.79 * (i + 0.5)) / m,
        base = along(points, t),
        p = along(points, t + 0.01)
      const theta = Math.atan2(p.y - base.y, p.x - base.x) + (i % 2 ? -0.87 : 0.87)
      const extent =
        Math.min(50, points[0].distanceTo(points.at(-1)) * 0.21) * (1 - 0.47 * t) * brush.reach
      const end = base.clone()
      end.x += extent * Math.cos(theta)
      end.y += extent * Math.sin(theta)
      line([base, end], 1.8, teal)
      if (brush.foliage) dot(end, 3, '#86c966', teal)
    }
    dot(points[0], 5, white, teal)
    dot(points[n], 5, teal)
  }
  function paint({ blank, origin, shape, axes, id, hover, ghost, brush, drawn }) {
    c.clearRect(0, 0, ink.width, ink.height)
    if (blank && !ghost) {
      const { x, y } = origin
      c.save()
      c.beginPath()
      c.ellipse(x, y, 33, 10, 0, 0, 2 * Math.PI)
      c.fillStyle = '#0774571c'
      c.fill()
      c.strokeStyle = '#086953ad'
      c.lineWidth = 1.6
      c.stroke()
      c.setLineDash([4, 5])
      line([origin, { x, y: y - 75 }], 2, teal)
      c.restore()
      line(
        [
          { x: x - 6, y: y - 68 },
          { x, y: y - 75 },
          { x: x + 6, y: y - 68 },
        ],
        2,
        teal,
      )
      tip(origin)
      return
    }
    if (shape) {
      for (const [owner, node] of axes.handles) {
        if ((owner || drawn) && owner !== id) mark(node.screen, false)
      }
      const active = axes.handles.get(id)
      if (ghost) mark(ghost, true, id === 0)
      else if (active) mark(active.screen, true, id === 0)
    } else if (ghost) {
      preview(ghost, brush)
    } else {
      const selected = axes.handles.get(id)
      if (selected && id !== 0) {
        c.save()
        c.setLineDash([4, 6])
        line(selected.screen, 2.5, '#edfff4cc')
        c.restore()
        dot(selected.screen.at(-1), 4, teal)
      }
    }
    if (hover && !ghost) {
      if (!shape) {
        line(hover.axis.screen, 2.4, '#099e80cd')
        if (hover.preview) {
          c.save()
          c.setLineDash([5, 5])
          line(hover.preview, 4, '#faffffd1')
          line(hover.preview, 2.2, teal)
          c.restore()
          dot(hover.preview.at(-1), 3, teal)
        }
      }
      if (shape) dot(hover, hover.graft ? 8 : 6, hover.graft ? white : gold, hover.graft ? teal : white)
      else tip(hover)
    }
  }
  return {
    paint,
    resize,
    show: (on) => {
      if (on) canvas.after(ink)
      else ink.remove()
    },
  }
}
