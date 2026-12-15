import * as T from 'three'
import endURL from './red-gum-end.webp?inline'
import timberURL from './dry-gum-grain.webp?inline'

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

// Derive a shallow relief once per workshop. Canvas-backed maps work with
// the glTF exporter's tangent-space conversion and need no custom shader.
function relief(image) {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0, size, size)
  const pixels = ctx.getImageData(0, 0, size, size)
  const data = pixels.data
  const height = new Uint8Array(size * size)
  for (let i = 0; i < height.length; i++) height[i] = data[4 * i + 1]
  const normal = new T.Vector3()
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const dx = height[x ? i - 1 : i] - height[x < size - 1 ? i + 1 : i]
      const dy = height[y ? i - size : i] - height[y < size - 1 ? i + size : i]
      normal.set(dx, dy, 180).normalize()
      data[i * 4] = 128 + 127 * normal.x
      data[i * 4 + 1] = 128 + 127 * normal.y
      data[i * 4 + 2] = 128 + 127 * normal.z
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return map(canvas, false)
}

export async function woodTextures() {
  const [end, timber] = await Promise.all(
    [endURL, timberURL].map(async (url) => {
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
  let lastAge
  return {
    apply(stage, years) {
      if (years !== lastAge) {
        const age = 1 - Math.exp(-years / 9)
        ctx.filter = `saturate(${0.8 - age * 0.69}) brightness(${1.13 - age * 0.09})`
        ctx.drawImage(end, 0, 0)
        cut.needsUpdate = true
        lastAge = years
      }
      stage.traverse(({ material, userData, geometry }) => {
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
      })
    },
    dispose() {
      for (const texture of [cut, cutNormal, dry, dryNormal]) texture.dispose()
    },
  }
}
