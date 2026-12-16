import { canvasFrom, download, png } from '../export.js'
import { blends, size } from './sheets.js'

export function textureBoard(viewport) {
  const area = document.createElement('div')
  area.id = 'textureArea'
  area.hidden = true
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  canvas.width = canvas.height = size
  area.append(canvas)
  const cache = new WeakMap()
  let base,
    mode,
    layers,
    zoom = 1,
    x = 0,
    y = 0,
    pan
  function position() {
    const side = Math.min(area.clientHeight, area.clientWidth) * 0.93 * zoom
    canvas.style.width = canvas.style.height = side + 'px'
    canvas.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`
  }
  function frame() {
    x = y = 0
    zoom = 1
    position()
  }
  new ResizeObserver(position).observe(area)
  area.oncontextmenu = (e) => e.preventDefault()
  area.onwheel = (e) => {
    e.preventDefault()
    const rect = area.getBoundingClientRect()
    const next = Math.min(12, Math.max(0.5, zoom * Math.exp(-e.deltaY * 0.002)))
    x += (e.clientX - rect.left - rect.width / 2 - x) * (1 - next / zoom)
    y += (e.clientY - rect.top - rect.height / 2 - y) * (1 - next / zoom)
    zoom = next
    position()
  }
  area.onpointerdown = (e) => {
    pan = { id: e.pointerId, x: e.clientX - x, y: e.clientY - y }
    area.setPointerCapture(e.pointerId)
  }
  area.onpointermove = (e) => {
    if (pan?.id !== e.pointerId) return
    x = e.clientX - pan.x
    y = e.clientY - pan.y
    position()
  }
  area.onlostpointercapture = () => {
    pan = null
  }
  function redraw(active, preview, rect) {
    if (rect) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(...rect)
      ctx.clip()
    }
    ctx.clearRect(0, 0, size, size)
    ctx.drawImage(base, 0, 0, size, size)
    for (const l of layers) {
      if (!l.visible || l.target !== mode) continue
      ctx.globalAlpha = l.opacity
      ctx.globalCompositeOperation = l.blend ? blends[l.blend].toLowerCase() : 'source-over'
      ctx.drawImage(l.ink === active ? preview : cache.get(l.ink), 0, 0)
    }
    ctx.globalAlpha = 1
    if (mode === 'leaf') {
      ctx.globalCompositeOperation = 'destination-in'
      ctx.drawImage(base, 0, 0, size, size)
    }
    ctx.globalCompositeOperation = 'source-over'
    if (rect) ctx.restore()
  }
  function show(target, source, stack) {
    area.hidden = !target
    if (!target) {
      area.remove()
      base = mode = layers = null
      return
    }
    if (!area.isConnected) viewport.append(area)
    if (mode !== target || base?.source !== source) {
      base = canvasFrom(source, true)
      base.source = source
      mode = target
      frame()
    }
    layers = stack
    for (const l of stack)
      if (l.target === mode && !cache.has(l.ink))
        cache.set(l.ink, canvasFrom({ data: l.ink, width: size, height: size }))
    redraw()
  }
  return {
    canvas,
    show,
    frame,
    draw(image, preview, rect) {
      if (preview) return redraw(image.data, preview, rect)
      cache
        .get(image.data)
        .getContext('2d')
        .putImageData(image, 0, 0, ...(rect ?? []))
      redraw(null, null, rect)
    },
    sample(x, y) {
      return ctx.getImageData(x, y, 1, 1).data
    },
    preview(maps, channel) {
      const map = maps[channel] ?? maps.orm
      return canvasFrom(map.image, true, channel)
    },
    async save(target, maps, channel) {
      download(await png(this.preview(maps, channel)), `${target}-${channel}.png`)
    },
  }
}
