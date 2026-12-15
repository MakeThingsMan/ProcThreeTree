import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

const cedar = 'Northern White Cedar'
const hedge = cedar + ' · clipped shoulder hedge'

export function replacedByHedge(species, ground) {
  return species === cedar && !!ground?.getObjectByName(hedge)?.visible
}

// Concept study after published descriptions, not the official planting plan.
export function addLurie(lawn, soil, surface, rng, instances) {
  soil.scale.set(36 / 25, 1, 24 / 15)
  // Feather mulch into the park at the open perimeter. Cooler, darker
  // pockets of leaf litter under the woodland canopy east of the Seam.
  const tile = document.createElement('canvas')
  tile.width = 2304
  tile.height = 1536
  const paint = tile.getContext('2d')
  paint.scale(64, 64)
  paint.translate(18, 12)
  for (const { x, z } of instances) {
    const d = .48 + rng() * .4
    const fade = paint.createRadialGradient(x, z, 0, x, z, d)
    fade.addColorStop(0, x > 10 + z / 6 ? '#39472a' : '#686332')
    fade.addColorStop(1, 'transparent')
    paint.fillStyle = fade
    paint.fillRect(x - d, z - d, 2 * d, 2 * d)
  }
  paint.globalCompositeOperation = 'source-atop'
  paint.globalAlpha = .3
  paint.fillStyle = paint.createPattern(soil.material.map.image, 'repeat')
  paint.resetTransform()
  paint.fillRect(0, 0, tile.width, tile.height)
  soil.material.map.dispose()
  soil.material.map = new T.CanvasTexture(tile)
  soil.material.map.colorSpace = T.SRGBColorSpace
  soil.material.transparent = true
  soil.material.depthWrite = false
  const slope = Math.atan(1 / 6)
  const length = Math.hypot(24, 4)
  function box(name, x, y, z, width, height, depth, color, angle = 0) {
    const mesh = surface(new T.BoxGeometry(width, height, depth), color, [width, height])
    mesh.name = name
    mesh.position.set(x, y, z)
    mesh.rotation.y = angle
    mesh.castShadow = true
    lawn.add(mesh)
    return mesh
  }
  const deck = box('Timber boardwalk', 8, .088, 0, 3, .16, length, '#b78f64', slope)
  const grain = deck.material.map
  const ctx = grain.image.getContext('2d')
  grain.repeat.set(1, 6)
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 3 ? '#f7e1bc22' : '#39230f18'
    ctx.fillRect(i * 32, 0, 32, 512)
    ctx.fillStyle = '#49331d'
    ctx.fillRect(i * 32, 0, 1.4, 512)
    ctx.fillRect(i * 32, i % 3 * 165, 32, 1)
    for (let j = 0; j < 150; j++) {
      ctx.fillStyle = '#5633151f'
      ctx.fillRect(i * 32 + rng() * 32, rng() * 512, .7, rng() * 85)
    }
  }
  for (const d of [-1.46, 1.46, 2.54])
    box('Seam edging', 8 + d * Math.cos(slope), .115, -d * Math.sin(slope), .08, .23, length, '#727164', slope)
  const water = new Reflector(new T.PlaneGeometry(1, length), {
    color: 0x779da5, textureWidth: 768, textureHeight: 768, clipBias: .002, multisample: 0,
  })
  water.name = 'The Seam'
  water.rotation.set(-Math.PI / 2, slope, 0, 'YXZ')
  water.position.set(8 + 2 * Math.cos(slope), .08, -2 * Math.sin(slope))
  lawn.add(water)
  for (const [x, z, w, d] of [[-17.45, 0, 1.1, 24], [-6.25, -11.45, 21.3, 1.1], [-4.3, 11.45, 25.2, 1.1]]) {
    const mass = box(hedge, x, 1.75, z, w, 3.5, d, '#284f36')
    const map = mass.material.map
    map.repeat.set(Math.max(w, d) / 3, 1)
    const brush = map.image.getContext('2d')
    for (let i = 0; i < 18000; i++) {
      brush.fillStyle = rng() < .5 ? '#101a0c77' : '#97ae5944'
      brush.fillRect(rng() * 512, rng() * 512, 2 + rng() * 7, 3 + rng() * 14)
    }
  }
}
