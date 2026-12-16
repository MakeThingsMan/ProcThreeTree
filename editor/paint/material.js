import { createMaps, bakeCavities } from '../../src/maps.js'
import { plantKind } from '../../src/plants/catalog.js'
import { size } from './sheets.js'

// Work on copies: the generator can reuse any unpainted map from its part cache.
// Ink starts at the top left, while the texture buffers start at the bottom.
export function paintedMaps(source, target, stack, species) {
  const n = source.albedo.image.width
  const copy = (key) => new Uint8ClampedArray(source[key].image.data)
  const albedo = copy('albedo'),
    normal = copy('normal'),
    orm = copy('orm')
  const delta = new Float32Array(n * n)
  const wood = target === 'bark'
  for (const { ink, opacity, blend, relief = 1 } of stack) {
    for (let y = 0, i = 0; y < n; y++) {
      const row = Math.floor(((n - y - 0.5) * size) / n) * size
      for (let x = 0; x < n; x++, i++) {
        const j = i * 4
        if (!albedo[j + 3]) continue
        const k = 4 * (row + Math.floor(((x + 0.5) * size) / n))
        const a = (ink[k + 3] * opacity) / 255
        if (!a) continue
        for (let c = 0; c < 3; c++) {
          const base = albedo[j + c] / 255
          let value = ink[k + c] / 255
          if (blend === 1) value *= base
          if (blend === 2) value = 1 - (1 - base) * (1 - value)
          if (blend === 3) value = base < 0.5 ? 2 * base * value : 1 - 2 * (1 - base) * (1 - value)
          albedo[j + c] = 255 * (base + (value - base) * a)
        }
        const light = (0.2126 * ink[k] + 0.7152 * ink[k + 1] + 0.0722 * ink[k + 2]) / 255
        delta[i] += (relief * (light - 0.5) * (wood ? 0.36 : 0.17) - delta[i]) * a
        orm[j + 1] += ((wood ? 215 : 182) - 86 * light - orm[j + 1]) * a
      }
    }
  }
  // Add only the painted slope, so the existing grain and vein normals
  // survive. The wrap at the four borders follows the repeating bark tile.
  const mask = n - 1,
    scale = n * (wood ? 0.008 : 0.009)
  for (let y = 0, i = 0; y < n; y++)
    for (let x = 0; x < n; x++, i++) {
      const j = i * 4
      if (!albedo[j + 3]) continue
      orm[j + 3] += 255 * delta[i]
      const dx = delta[y * n + ((x - 1) & mask)] - delta[y * n + ((x + 1) & mask)]
      const dy = delta[((y - 1) & mask) * n + x] - delta[((y + 1) & mask) * n + x]
      if (!dx && !dy) continue
      const z = Math.max(1, normal[j + 2] - 128)
      const u = (normal[j] - 128) / z + scale * dx
      const v = (normal[j + 1] - 128) / z + scale * dy
      const f = 127 / Math.sqrt(1 + u * u + v * v)
      normal[j] = 128 + u * f
      normal[j + 1] = 128 + v * f
      normal[j + 2] = 128 + f
    }
  bakeCavities(delta, orm, n)
  return createMaps({ albedo, normal, orm, tree: !plantKind[species] }, n, target)
}

export function textureStack(tree) {
  const base = { ...tree.maps },
    applied = {}
  let layers = []
  function dispose(target) {
    if (applied[target]) for (const t of Object.values(applied[target].maps)) t.dispose()
    delete applied[target]
  }
  function sync(next) {
    layers = next
    for (const mesh of tree.children) {
      const name = mesh.name
      const old = applied[name]
      if (tree.maps[name] !== old?.maps) base[name] = tree.maps[name]
      const stack = next.filter((l) => l.target === name && l.visible && l.opacity)
      if (!stack.length && !old) continue
      if (
        old?.maps === tree.maps[name] &&
        stack.length === old.stack.length &&
        stack.every((l, i) => l === old.stack[i])
      )
        continue
      const maps = stack.length ? paintedMaps(base[name], name, stack, tree.recipe.species) : base[name]
      dispose(name)
      if (stack.length) applied[name] = { stack, maps }
      tree.maps[name] = maps
      const { albedo, normal, orm } = maps
      Object.assign(mesh.material, {
        map: albedo,
        normalMap: normal,
        roughnessMap: orm,
        metalnessMap: orm,
        aoMap: orm,
      })
      for (const pass of [mesh.customDepthMaterial, mesh.customDistanceMaterial])
        if (pass) pass.map = albedo
    }
  }
  return {
    base,
    sync,
    get layers() {
      return layers
    },
    dispose() {
      for (const name in applied) dispose(name)
    },
  }
}
