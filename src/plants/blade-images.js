import { blades } from '../assets/michigan/blades.js'

// The map API is synchronous (including in node and export workers). Decode
// only the requested species, without DOM images or an asynchronous loader.
export function bladeImages(p, s, { n, albedo, orm, height }) {
  const size = n / (s.herb ? 4 : 2)
  const images = blades[p.species]
  // Keep the complete compound card in tile zero for unselected shoots.
  for (let tile = s.leaflets ? 1 : 0; tile < (s.herb ? 1 : Math.max(2, images.length)); tile++) {
    const [w, h, palette, pixels] = images[tile % images.length]
    const rgb = atob(palette), index = atob(pixels)
    const left = s.herb ? n / 2 : (tile % 2) * size
    const bottom = s.herb ? n / 2 : (tile >> 1) * size
    for (let j = 0; j < size; j++) {
      // Match folded()'s UV inset, preserving the herb stem strip.
      const v = ((j + 0.5) / size - (s.herb ? 0.12 : 0.005)) / (s.herb ? 0.86 : 0.99)
      if (s.herb && (j + 0.5) / size < 0.1) continue
      for (let i = 0; i < size; i++) {
        const u = ((i + 0.5) / size - (s.herb ? 0.008 : 0.005)) / (s.herb ? 0.984 : 0.99)
        const k = (bottom + j) * n + left + i, b = 4 * k
        const id = u >= 0 && u < 1 && v >= 0 && v < 1
          ? index.charCodeAt(Math.floor(v * h) * w + Math.floor(u * w)) : 0
        const offset = (id - 1) * 3
        for (let c = 0; c < 3; c++) albedo[b + c] = id ? rgb.charCodeAt(offset + c) : 0
        const photo = s.veins === 'trinerved' || s.veins === 'loop'
        albedo[b + 3] = id ? 255 : 0
        if (photo && u > 0 && u < 1 && v > 0 && v < 1) {
          // Reconstruct coverage between mask texels, not a nearest-neighbour staircase.
          const x = u * w - .5, y = v * h - .5
          const ix = Math.floor(x), iy = Math.floor(y)
          const tx = x - ix, ty = y - iy, a = iy * w + ix
          const lo = (index.charCodeAt(a) ? 1 - tx : 0) + (index.charCodeAt(a + 1) ? tx : 0)
          const hi = (index.charCodeAt(a + w) ? 1 - tx : 0) + (index.charCodeAt(a + w + 1) ? tx : 0)
          albedo[b + 3] = 255 * (lo * (1 - ty) + hi * ty)
        }
        const relief = id ? (albedo[b + 1] - 115) / 255 : 0
        height[k] = relief * (photo ? .085 : .16)
        // Sheltered petiole end; rough glaucous milkweed vs waxy sassafras.
        orm[b] = photo && id ? 255 - 69 * (1 - v) ** 2 : 255
        orm[b + 1] = 255 * (photo ? (s.herb ? 0.89 : 0.46) : s.rough)
        orm[b + 2] = 0
        // tree.js adds shadowed backlight from inverse ORM alpha.
        const opacity = photo ? (s.herb ? 145 : 102) : 156
        orm[b + 3] = id ? opacity - 300 * relief : 255
      }
    }
  }
}
