import { coralChannels } from './coral-pattern.js'
import { nature } from './catalog.js'
const { sin, cos, abs, exp, max, min, PI } = Math

// Colours are in the mesh so stems, margins and flowers can share a single draw.
// Four relief tiles for stem, lamina, petal and fruit. The border protects mip levels.
export function paintNature(p, { noise, cells }, _, { n, albedo, orm, height }) {
  const { kind, form, collection } = nature[p.species],
    timber = kind === 'debris' || form === 'drift',
    fungus = kind === 'fungus'
  const channels = form === 'brain' ? coralChannels(p.seed, nature[p.species].count) : null
  const shell = kind === 'shore' && !timber && form !== 'wrackline'
  const coral = kind === 'reef' && form !== 'bubble'
  const parallel =
    ['bamboo', 'marine', 'succulent', 'epiphyte', 'marsh'].includes(kind) ||
    ['banana', 'ti', 'cane', 'tulip', 'cattail', 'espeletia'].includes(form)
  const broad = kind === 'tropical' || kind === 'plantation' || form === 'waterLettuce'
  // Waxy skins, fleshy leaves and orchid petals have only a faint fine grain.
  const waxy = ['cactus', 'succulent', 'epiphyte', 'tropical', 'ornamental', 'climber'].includes(kind)
  const lobed = form === 'monstera' || form === 'split'
  const ribs = 6 + (p.seed % 8)
  for (let y = 0, k = 0; y < n; y++)
    for (let x = 0; x < n; x++, k++) {
      const tile = Number(x >= n / 2) + Number(y >= n / 2) * 2
      const u = (((x + 0.5) * 2) / n) % 1,
        v = (((y + 0.5) * 2) / n) % 1
      const q = abs(u - 0.5) * 2,
        grain = noise(u, v, 89, 101) - 0.5
      const warp = noise(u, v, 6, 9) - 0.5,
        cloud = noise(u, v, 12, 19) - 0.5
      let elevation = 0.49 + 0.083 * grain + 0.15 * cloud + 0.23 * warp
      let shade = 0.943 + 0.087 * cloud + 0.072 * grain + 0.096 * warp
      if (tile === 0) {
        const fibre = noise(u + 0.017 * warp, v, 43, 5)
        const crack = max(0, 0.35 - fibre) * (kind === 'cactus' ? 0.2 : waxy ? 0.6 : 1)
        if (waxy) elevation -= 0.1 * fibre + 0.17 * warp + 0.08 * cloud
        elevation += 0.24 * fibre - (timber ? 1.16 : 0.36) * crack
        shade += (timber ? 0.21 : 0.11) * (fibre - 0.55) - crack * (timber ? 1.18 : 0.3)
        if (timber) {
          const tear = cells(u + 0.014 * cloud + 0.023 * warp, v, 22, 5)
          const split = exp(-13 * tear) * (0.76 + warp + 0.46 * grain)
          const splinter = noise(u + 0.009 * cloud, v, 113, 12) - 0.5
          elevation += 0.42 * splinter - 0.57 * split
          shade += 0.43 * splinter - 0.58 * split + 0.25 * warp
        }
      } else if (tile === 1 && form === 'lettuce') {
        const fleck = noise(u, v, 42, 41) - 0.5
        elevation += 0.13 * fleck
        shade += 0.11 * fleck + 0.16 * warp
      } else if (tile === 1) {
        const coord = parallel ? u * 18 + 0.13 * sin(7 * v) : v * ribs - q * 0.98 - q * q * 0.42
        const rib = exp(-q * 58) + max(0, cos(2 * PI * coord)) ** 12 * 0.54
        const network = exp(-cells(u, v, 27, 33) * 16)
        if (waxy) elevation -= 0.16 * warp + 0.09 * cloud
        // Each lobe of a divided leaf has this whole tile, so its relief is fainter.
        elevation += (lobed ? 0.12 : waxy ? 0.4 : 0.74) * (0.26 * rib + 0.108 * network)
        shade += p.veins * (0.124 * rib + 0.047 * network - 0.032)
        if (broad) {
          const midrib = exp(-q * (25 + 36 * v))
          const vein = midrib + rib * 0.67 * (1 - q * 0.72) + 0.42 * network
          shade += p.veins * (0.19 * vein + 0.13 * warp - 0.054)
          elevation += (waxy ? 0.09 : 0.18) * vein
        }
      } else if (tile === 2) {
        const pleat = sin(u * 95 + 5 * v + warp) * (waxy ? 0.1 : 1)
        if (waxy) {
          elevation -= 0.17 * warp + 0.11 * cloud
          shade += 0.045 - 0.06 * warp
        }
        elevation += pleat * 0.097 + grain * (waxy ? 0.012 : 0.07)
        shade += 0.045 * pleat - 0.048 * (1 - v) ** 3
      } else if (form === 'lithops') {
        const channel = cells(u + 0.019 * cloud, v, 28, 9)
        const spot = min(1, 4 * channel) * min(1, max(0, (v - 0.53) * 6))
        shade += 0.11 * cloud - spot * (0.33 - 0.18 * grain)
        elevation -= 0.054 * spot
      } else if (coral) {
        const cell = cells(u, v, 21, 29)
        const pores = exp(-cell * 17)
        elevation += 0.12 * cloud - 0.27 * pores
        shade += 0.063 * cloud - 0.26 * pores
        if (channels) {
          const k = channels((u - 0.024) / 0.952, (v - 0.024) / 0.952)
          elevation += 0.54 * (k - 0.45)
          shade *= 0.59 + 0.7 * k
        }
      } else if (shell) {
        const lines = sin(201 * v + 2 * warp + 0.61 * sin(u * 19))
        elevation += 0.082 * lines
        shade += 0.06 * lines + 0.063 * sin(47 * v + warp)
      } else if (kind === 'lichen') {
        const ridges = exp(-cells(u, v, 11, 15) * 9)
        elevation += 0.24 * ridges
        shade += 0.22 * ridges - 0.094
      } else if (fungus) {
        const d = cells(u, v, 17, 14)
        const pit = form === 'morel' ? min(1, d * 4) : 0.29 * max(0, cloud)
        elevation -= 0.41 * pit
        shade -= 0.46 * pit
      } else if (form === 'acorns') {
        const stripe = noise(u + 0.014 * warp, v, 29, 4) - 0.5
        elevation += 0.084 * stripe
        shade += 0.21 * stripe
      } else if (timber) {
        const ring = sin(112 * v + 1.6 * warp + sin(u * PI * 6))
        elevation += ring * 0.17
        shade += ring * 0.093
      } else if (waxy) {
        elevation = 0.5 + 0.06 * grain + 0.04 * cloud
        shade = 0.97 + 0.05 * grain + 0.05 * cloud
      } else {
        elevation += 0.22 * grain
        shade += 0.11 * grain
      }
      if (tile === 2 && collection === 'epiphytes') {
        const freckles = max(0, noise(u, v, 34, 31) - 0.61) * (1 - v) ** 2
        shade -= freckles * 0.4
      }
      height[k] = min(1, max(0, 0.5 + (elevation - 0.5) * (p.veins / 0.74)))
      albedo[k * 4] = shade * 255
      albedo[k * 4 + 1] = (shade + 0.015 * cloud) * 255
      albedo[k * 4 + 2] = (shade - 0.02 * warp) * 255
      albedo[k * 4 + 3] = 255
      orm[k * 4] = 205 + height[k] * 55
      const gloss = (kind === 'tropical' || form === 'pothos') && tile === 1 ? 0.24 : 0
      orm[k * 4 + 1] = 255 * max(0.16, p.roughness - gloss + 0.082 * grain + 0.11 * cloud)
      orm[k * 4 + 3] = 255 * height[k]
    }
}
