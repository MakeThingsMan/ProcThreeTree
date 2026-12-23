import * as T from 'three'
import endURL from './red-gum-end.webp?inline'
import timberURL from './dry-gum-grain.webp?inline'
import charURL from './charred-gum.webp?inline'
import { insectMarks, stainWood } from './wood-damage.js'

function surface(image, size) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (image) ctx.drawImage(image, 0, 0, size, size)
  else {
    ctx.fillStyle = '#8080ff'
    ctx.fillRect(0, 0, size, size)
  }
  return { ctx, pixels: ctx.getImageData(0, 0, size, size) }
}

function treatedMap(source, damage, seed, end, charcoal) {
  const size = damage.fire && !end ? charcoal.width : 512
  const { ctx, pixels } = surface(source.image, size)
  const mask = stainWood(pixels, damage, seed, end, charcoal?.data)
  ctx.putImageData(pixels, 0, 0)
  ctx.scale(size / 512, size / 512)
  insectMarks(ctx, damage, seed)
  return { color: map(ctx.canvas), mask }
}

function map(image, color = true) {
  const texture = new T.Texture(image)
  texture.flipY = false
  texture.anisotropy = 4
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.userData.mimeType = 'image/jpeg'
  if (color) texture.colorSpace = T.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

// KHR_materials_specular uses alpha. Keep the fresh cut centre and unburnt
// bark at their original intensity without changing base colour opacity.
function specularMap(mask, size, moisture) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(size, size)
  for (let i = 0; i < mask.length; i++) pixels.data[4 * i + 3] = 255 - mask[i] * (1 - moisture)
  ctx.putImageData(pixels, 0, 0)
  const texture = map(canvas, false)
  texture.userData.mimeType = 'image/png'
  return texture
}

// Canvas-backed normals survive the glTF exporter's tangent-space conversion.
function relief(image, source, mask) {
  const size = mask ? image.width : 512
  const { ctx, pixels } = surface(mask ? source?.image : image, size)
  const data = pixels.data
  const input = mask ? image.data : data
  const height = new Uint8Array(size * size)
  for (let i = 0; i < height.length; i++) height[i] = input[4 * i + 1]
  const normal = new T.Vector3()
  const base = new T.Vector3()
  for (let y = 0; y < size; y++) {
    const row = y * size
    for (let x = 0; x < size; x++) {
      const i = row + x
      if (mask && !mask[i]) continue
      const dx = height[row + ((x + size - 1) % size)] - height[row + ((x + 1) % size)]
      const dy = height[(i + height.length - size) % height.length] - height[(i + size) % height.length]
      normal.set(dx, dy, mask ? 92 : 180).normalize()
      if (mask) {
        base
          .fromArray(data, i * 4)
          .subScalar(128)
          .normalize()
        normal.lerp(base, 1 - mask[i] / 255).normalize()
      }
      data[i * 4] = 128 + 127 * normal.x
      data[i * 4 + 1] = 128 + 127 * normal.y
      data[i * 4 + 2] = 128 + 127 * normal.z
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return map(ctx.canvas, false)
}

// Preserve the packed AO and untouched finish. Only the carbon layer is
// rough and non-metallic; moisture scales roughness on the material.
function charMaps(material, charcoal, mask) {
  if (!mask.some(Boolean)) return {}
  const maps = { normalMap: relief(charcoal, material.normalMap, mask) }
  const source = material.roughnessMap
  if (!source) return maps
  const size = 512
  const { ctx, pixels } = surface(source.image, size)
  const scale = charcoal.width / size
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y * scale) * charcoal.width
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4 + 1
      const burn = mask[row + Math.floor(x * scale)] / 255
      pixels.data[i] = T.MathUtils.lerp(pixels.data[i], 255, burn)
      pixels.data[i + 1] *= 1 - burn
    }
  }
  ctx.putImageData(pixels, 0, 0)
  maps.roughnessMap = map(ctx.canvas, false)
  maps.roughnessMap.userData.mimeType = 'image/png'
  if (source === material.aoMap) maps.aoMap = maps.roughnessMap
  if (source === material.metalnessMap) maps.metalnessMap = maps.roughnessMap
  return maps
}

export async function woodTextures() {
  const [end, timber, char] = await Promise.all(
    [endURL, timberURL, charURL].map(async (url) => {
      const image = new Image()
      image.src = url
      await image.decode()
      return image
    }),
  )
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = end.width
  const ctx = canvas.getContext('2d')
  const cut = map(canvas),
    cutNormal = relief(end)
  const dry = map(timber),
    dryNormal = relief(timber)
  let lastAge, charcoal
  const treated = new Map()
  function prune(used) {
    for (const [key, maps] of treated) {
      if (used.has(key)) continue
      for (const texture of new Set(Object.values(maps))) texture.dispose()
      treated.delete(key)
    }
  }
  // Stubs and earlier cuts bring their own end grain, which greys like the rest.
  function weathered(source, age, key) {
    if (!treated.has(key)) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = source.image.width
      const ctx = canvas.getContext('2d')
      ctx.filter = `saturate(${1 - age * 0.7}) brightness(${1 - age * 0.2})`
      ctx.drawImage(source.image, 0, 0)
      treated.set(key, { map: map(canvas) })
    }
    return treated.get(key).map
  }
  return {
    apply(stage, years, seed) {
      const age = 1 - Math.exp(-years / 9)
      if (years !== lastAge) {
        ctx.filter = `saturate(${0.8 - age * 0.69}) brightness(${1.13 - age * 0.09})`
        ctx.drawImage(end, 0, 0)
        cut.needsUpdate = true
        lastAge = years
      }
      const used = new Set()
      stage.traverse(({ material, userData, geometry, parent }) => {
        if (userData.woodKind === 'end') {
          material.map = cut
          material.normalMap = cutNormal
          material.normalScale.setScalar(0.68)
        } else if (userData.exposedTimber) {
          material.map = dry
          material.normalMap = dryNormal
          material.normalScale.setScalar(1)
          material.aoMap = null
          const tint = geometry.attributes.color.array
          for (let i = 0; i < tint.length; i++) tint[i] = Math.min(1, tint[i] * 2.25)
        }
        let damage = parent?.userData.damage
        if (userData.woodKind === 'cut') {
          if (years) {
            const key = JSON.stringify([material.map.uuid, years])
            used.add(key)
            material.map = weathered(material.map, age, key)
          }
          // Lightning runs down the bark, not across a stub.
          if (damage?.lightning) damage = { ...damage, lightning: 0 }
        }
        if (!damage || !material?.map || userData.woodKind === 'leaves') return
        const end = userData.woodKind === 'end'
        const key = JSON.stringify([material.map.uuid, end && years, seed, damage])
        used.add(key)
        const reliefKey = damage.fire && !end && JSON.stringify([material.map.uuid, seed, damage.fire])
        if (reliefKey) {
          charcoal ??= surface(char, char.width).pixels
          used.add(reliefKey)
        }
        if (!treated.has(key)) {
          const { color, mask } = treatedMap(material.map, damage, seed, end, charcoal)
          const maps = { map: color }
          if (reliefKey && !treated.has(reliefKey))
            treated.set(reliefKey, charMaps(material, charcoal, mask))
          if (mask && damage.moisture < 1 && mask.some((v) => v < 255))
            maps.specularIntensityMap = specularMap(mask, color.image.width, damage.moisture)
          treated.set(key, maps)
        }
        Object.assign(material, treated.get(key), treated.get(reliefKey))
        if (material.specularIntensityMap) material.specularIntensity = 1
      })
      prune(used)
    },
    dispose() {
      for (const texture of [cut, cutNormal, dry, dryNormal]) texture.dispose()
      prune(new Set())
    },
  }
}
