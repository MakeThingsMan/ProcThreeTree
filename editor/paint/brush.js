import { size } from './sheets.js'

// Brush coordinates are CSS pixels. A circular tip maps to an ellipse on
// the square sheet whenever the viewport isn't square.
export function stroke(layer, brush, width, height) {
  const { ink, depth } = layer
  const { tool, hardness, flow, colour, radius } = brush
  const sx = size / width,
    sy = size / height
  const wet = tool === 'Blur' || tool === 'Smudge'
  const blur = tool === 'Blur'
  const erase = tool === 'Eraser'
  const mask = depth && new Uint16Array(depth.buffer, depth.byteOffset, depth.length / 2)
  const scratch = wet ? ink.slice() : null
  const pigment = [...colour]
  const edge = tool === 'Airbrush' ? 0 : hardness
  const curve = new Float32Array(4096)
  for (let i = 0; i < curve.length; i++) {
    const t = Math.min(1, (1 - Math.sqrt(i / 4096)) / Math.max(0.0001, 1 - edge))
    curve[i] = t * t * (3 - 2 * t)
  }
  let last,
    vertical = false
  function dab(x, y, pressure) {
    const r = radius * Math.sqrt(pressure)
    const x0 = Math.max(0, Math.floor((x - r) * sx)),
      x1 = Math.min(size, Math.ceil((x + r) * sx))
    const y0 = Math.max(0, Math.floor((y - r) * sy)),
      y1 = Math.min(size, Math.ceil((y + r) * sy))
    const dx = Math.round(((last?.x ?? x) - x) * sx),
      dy = Math.round(((last?.y ?? y) - y) * sy)
    const strength = flow * pressure * (tool === 'Airbrush' ? 0.09 : 1)
    const step = Math.max(1, Math.round(r * 0.08 * Math.min(sx, sy)))
    const factor = 4096 / (r * r)
    const ax = 1 / sx
    const [red, green, blue] = pigment
    if (x0 >= x1 || y0 >= y1) return
    for (let v = y0; v < y1; v++) {
      const yy = ((v + 0.5) / sy - y) ** 2
      for (let u = x0; u < x1; u++) {
        const i = v * size + u,
          k = i * 4
        if (mask && !mask[i]) continue
        const d = (((u + 0.5) * ax - x) ** 2 + yy) * factor
        if (d >= 4096) continue
        const a = strength * curve[d | 0]
        if (erase) {
          ink[k + 3] *= 1 - a
          continue
        }
        if (wet) {
          // Alternate the separable blur axes on successive stamps.
          let l, h
          if (blur) {
            const offset = vertical ? step * size : step,
              axis = vertical ? v : u
            l = axis < step || (mask && !mask[i - offset]) ? k : (i - offset) * 4
            h = axis + step >= size || (mask && !mask[i + offset]) ? k : (i + offset) * 4
          } else {
            const j = i + dy * size + dx
            if (u + dx < 0 || u + dx >= size || j < 0 || j >= size * size || (mask && !mask[j])) continue
            l = h = j * 4
          }
          const weight = blur ? a / 3 : a / 2
          const keep = (1 - 2 * weight) * ink[k + 3]
          const left = weight * ink[l + 3],
            right = weight * ink[h + 3]
          const alpha = keep + left + right
          if (!alpha) {
            scratch[k + 3] = 0
            continue
          }
          const f = 1 / alpha
          scratch[k] = (ink[k] * keep + ink[l] * left + ink[h] * right) * f
          scratch[k + 1] = (ink[k + 1] * keep + ink[l + 1] * left + ink[h + 1] * right) * f
          scratch[k + 2] = (ink[k + 2] * keep + ink[l + 2] * left + ink[h + 2] * right) * f
          scratch[k + 3] = alpha
          continue
        }
        const keep = ((1 - a) * ink[k + 3]) / 255
        const f = 1 / (a + keep)
        ink[k] = (red * a + ink[k] * keep) * f
        ink[k + 1] = (green * a + ink[k + 1] * keep) * f
        ink[k + 2] = (blue * a + ink[k + 2] * keep) * f
        ink[k + 3] = 255 * (a + keep)
      }
    }
    if (wet) {
      vertical = !vertical
      for (let v = y0; v < y1; v++) {
        const start = (v * size + x0) * 4,
          end = (v * size + x1) * 4
        ink.set(scratch.subarray(start, end), start)
      }
    }
    last = { x, y }
  }
  return interpolate(radius, dab, (x, y) => {
    if (tool === 'Mixer' && x >= 0 && y >= 0 && x < width && y < height) {
      const k = (Math.floor(y * sy) * size + Math.floor(x * sx)) * 4
      if (ink[k + 3]) for (let c = 0; c < 3; c++) pigment[c] = pigment[c] * 0.6 + ink[k + c] * 0.4
    }
  })
}

export function interpolate(radius, dab, prepare) {
  let last
  return (x, y, pressure = 1) => {
    prepare?.(x, y)
    const from = last ?? { x, y, pressure }
    const spacing = radius * 0.18 * Math.sqrt(Math.min(from.pressure, pressure))
    const count = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / Math.max(0.75, spacing)))
    for (let i = 1; i <= count; i++)
      dab(
        from.x + ((x - from.x) * i) / count,
        from.y + ((y - from.y) * i) / count,
        from.pressure + ((pressure - from.pressure) * i) / count,
      )
    last = { x, y, pressure }
  }
}
