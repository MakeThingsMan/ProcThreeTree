import { deflateSync, inflateSync } from 'fflate'

export const size = 1024
export const pixels = size * size
export const limit = 16
export const blends = ['Normal', 'Multiply', 'Screen', 'Overlay']

export function sheet(target, name) {
  return { target, name, visible: true, opacity: 1, blend: 0, ink: new Uint8ClampedArray(pixels * 4) }
}

// Save planes separately: solid paint compresses well even over a fragmented crown.
// The fixed-size output also bounds decompression when opening third-party recipes.
function pack(layer) {
  const bytes = new Uint8Array((layer.depth ? 6 : 4) * pixels)
  bytes.set(layer.ink)
  if (layer.depth) bytes.set(layer.depth, pixels * 4)
  const data = deflateSync(bytes, { level: 3 })
  let text = ''
  for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192))
  return btoa(text)
}

export function savePaint(layers, optimized, textures = [], legacyBranchCards = false) {
  if (!layers.length && !textures.length) return
  return {
    version: 1,
    optimized,
    ...(textures.some((layer) => layer.target === 'leaf') && { cardAtlas: legacyBranchCards ? 1 : 2 }),
    ...(textures.length && {
      textures: textures.map(({ name, visible, target, opacity, blend, ink, relief = 1 }) => ({
        name,
        visible,
        target,
        opacity,
        blend,
        relief,
        data: pack({ ink }),
      })),
    }),
    layers: layers.map(({ name, visible, target, opacity, blend, matrix, bias, ink, depth, view }) => ({
      name,
      visible,
      target,
      opacity,
      blend,
      ...(matrix && { matrix, bias, view, data: pack({ ink, depth }) }),
    })),
  }
}

export function loadPaint(paint, texture = false) {
  if (!paint) return []
  const fail = () => {
    throw Error('Invalid paint layers.')
  }
  const items = texture ? (paint.textures ?? []) : paint.layers
  if (
    paint.version !== 1 ||
    ![undefined, 1, 2].includes(paint.cardAtlas) ||
    !Array.isArray(items) ||
    items.length > limit ||
    typeof paint.optimized !== 'boolean'
  )
    fail()
  return items.map((item) => {
    if (
      !item ||
      !['bark', 'leaf'].includes(item.target) ||
      typeof item.name !== 'string' ||
      item.name.length > 64 ||
      typeof item.visible !== 'boolean' ||
      !Number.isFinite(item.opacity) ||
      item.opacity < 0 ||
      item.opacity > 1 ||
      !Number.isInteger(item.blend) ||
      !blends[item.blend]
    )
      fail()
    const { name, target, opacity, visible, blend, matrix, bias, data, view } = item
    const layer = { ...sheet(target, name), opacity, visible, blend }
    if (texture) {
      if (!Number.isFinite(item.relief) || item.relief < 0 || item.relief > 2) fail()
      layer.relief = item.relief
    } else {
      if (data === undefined && matrix === undefined) return layer
      if (
        !Array.isArray(matrix) ||
        matrix.length !== 16 ||
        !matrix.every((x) => Number.isFinite(x) && Math.abs(x) < 1e8) ||
        !Number.isFinite(bias) ||
        bias < 1 ||
        bias > 128
      )
        fail()
    }
    if (typeof data !== 'string' || data.length > 9 * pixels) fail()
    if (
      view &&
      (!Array.isArray(view) ||
        view.length !== 6 ||
        !view.every((x) => Number.isFinite(x) && Math.abs(x) < 1e6))
    )
      fail()
    const binary = atob(data)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    const length = (texture ? 4 : 6) * pixels
    const raw = inflateSync(bytes, { out: new Uint8Array(length + 1) })
    if (raw.length !== length) fail()
    layer.ink.set(raw.subarray(0, 4 * pixels))
    if (texture) return layer
    return Object.assign(layer, { matrix, bias, view, depth: raw.subarray(4 * pixels).slice() })
  })
}
