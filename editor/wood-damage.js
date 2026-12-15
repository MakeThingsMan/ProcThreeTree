import { Euler, MathUtils, Matrix3, Matrix4, Plane, Vector3 } from 'three'
import { random } from '../src/rules.js'
import { noiseSource } from '../src/noise.js'

export const passes = {
  termites: 'Termites',
  lightning: 'Lightning strike',
  fire: 'Bushfire',
  moisture: 'Moisture',
  borers: 'Wood borers',
}
const fields = [...Object.keys(passes), 'decay']

export function readDamage(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid wood damage.')
  const result = {}
  for (const field of fields) {
    const value = data[field]
    if (!Number.isFinite(value) || value < 0 || value > 1) throw Error('Invalid wood damage.')
    result[field] = value
  }
  return result
}

export function applyDamage(previous, pass, amount) {
  if (!Object.hasOwn(passes, pass) || !Number.isFinite(amount) || amount <= 0 || amount > 1)
    throw Error('Choose a damage intensity from 1 to 100%.')
  const next = previous ? { ...previous } : Object.fromEntries(fields.map((key) => [key, 0]))
  next[pass] = Math.min(1, next[pass] + amount)
  return next
}

// Authoring controls, not biological failure predictions. Impacts remove
// strength immediately; infestation, damp and existing scars drive decay.
export function condition(d) {
  if (!d) return { strength: 1, years: Infinity, rate: 0 }
  const remaining = 1 - d.decay - 1.3 * d.lightning - 1.05 * d.fire
  const strength = remaining < 1e-9 ? 0 : remaining
  const rate =
    (0.18 * d.termites + 0.07 * d.borers + 0.04 * d.fire + 0.03 * d.lightning + 0.01 * d.moisture) *
    (1 + d.moisture)
  return { strength, years: rate ? Math.ceil((4 * strength) / rate - 1e-9) / 4 : Infinity, rate }
}

export function advanceDamage(d, years) {
  if (!Number.isFinite(years) || years < 0) throw Error('Invalid decay interval.')
  return { ...d, decay: Math.min(1, d.decay + years * condition(d).rate) }
}

// Use the tree's planting origin, not the bottom of its fitted roots.
export function breakPlane(item, originalCenter, { seed, height }, rotation, scale) {
  const rng = random(seed ^ 0x51cb)
  const angle = rng() * Math.PI * 2
  const bolt = item.damage.lightning > item.damage.fire && item.damage.lightning > item.damage.termites
  const tilt = bolt ? 0.15 : 0.08
  const fraction = bolt ? 0.08 + rng() * 0.045 : 0.025 + rng() * 0.03
  const matrix = new Matrix4()
    .makeRotationFromEuler(new Euler(...rotation))
    .scale(new Vector3(...scale))
    .setPosition(originalCenter.clone().negate())
  if (item.stretch)
    matrix.premultiply(new Matrix4().setFromMatrix3(new Matrix3().fromArray(item.stretch)))
  const inverse = matrix.clone().invert()
  const normal = new Vector3(Math.cos(angle) * tilt, 1, Math.sin(angle) * tilt).normalize()
  const point = new Vector3()
  let bottom = Infinity,
    top = -Infinity,
    rootLevel = 0
  // Growth and drawn trunks can be much shorter than the mature recipe.
  for (const mesh of item.group.children) {
    if (mesh.userData.woodKind !== 'bark') continue
    const { position } = mesh.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(inverse)
      const level = point.dot(normal) / normal.y
      bottom = Math.min(bottom, level)
      top = Math.max(top, level)
      // Leave distant aerial roots with the stump, not in the crown's collision box.
      if (point.y < height * 0.1 && point.x ** 2 + point.z ** 2 > (height * 0.25) ** 2)
        rootLevel = Math.max(rootLevel, level)
    }
  }
  const base = Math.max(0, bottom)
  const extent = Math.min(height, top - base)
  const level = Math.max(
    base + extent * fraction,
    Math.min(rootLevel, base + extent * 0.2) + extent * 0.005,
  )
  return new Plane().setFromNormalAndCoplanarPoint(normal, point.set(0, level, 0)).applyMatrix4(matrix)
}

// Tile in the source UVs so neighbouring sections keep the same scars after cutting.
export function stainWood({ data, width, height }, d, seed, end, charcoal) {
  const { noise } = noiseSource(seed)
  const rng = random(seed ^ 0x457c)
  const mask = d.fire ? new Uint8ClampedArray(width * height) : null
  const scar = 0.2 + rng() * 0.6
  for (let y = 0; y < height; y++) {
    const v = y / height
    const path = scar + 0.09 * (noise(0, v, 1, 4) - 0.5) + 0.017 * (noise(0, v, 1, 23) - 0.5)
    const spread = (0.01 + 0.085 * d.lightning) * (0.3 + noise(0, v, 1, 9))
    for (let x = 0; x < width; x++) {
      const u = x / width
      const i = (y * width + x) * 4
      const patch = noise(u, v, 8, 4) * 0.68 + noise(u, v, 45, 19) * 0.32
      const damp = d.moisture * (0.26 + patch * 0.54)
      const weather = 1 - d.decay * (0.16 + patch * 0.3)
      let r = data[i] * (1 - damp) * weather
      let g = data[i + 1] * (1 - damp * 0.8) * weather
      let b = data[i + 2] * (1 - damp * 0.89) * weather
      if (!end && d.lightning) {
        const offset = Math.abs(u - path)
        if (offset < spread * 2) {
          const fibre = noise(u, v, 169, 11)
          const rough = noise(u, v, 211, 144)
          const distance = offset / spread + (fibre - 0.5) * 0.56 + (rough - 0.5) * 0.35
          const edge = 1 - MathUtils.smoothstep(distance, 0.68, 1.65)
          const split = MathUtils.smoothstep(offset / spread, 0.04, 0.13)
          const strip = split * (1 - MathUtils.smoothstep(distance, 0.26, 0.85))
          const light = strip * (0.3 + 0.58 * fibre + 0.49 * rough)
          const scorch = 0.1 + patch * 0.2
          r += (r * scorch + 155 * light - r) * edge
          g += (g * scorch + 100 * light - g) * edge
          b += (b * scorch + 56 * light - b) * edge
        }
      }
      if (d.fire) {
        const dust = noise(u, v, 248, 244)
        const fibre = noise(u, v, 188, 13)
        const deposit = 0.48 * patch + 0.26 * fibre + 0.26 * dust
        const flake = end ? 0 : charcoal[i]
        const depth = end
          ? d.fire * (0.17 + 0.2 * deposit) + (Math.hypot(u - 0.5, v - 0.5) - 0.49) * 2
          : d.fire - 0.64 * deposit - 0.001 * flake
        const heat = MathUtils.smoothstep(depth, 0, 0.16)
        const burn = MathUtils.smoothstep(depth, 0.065, 0.24)
        mask[i / 4] = 255 * burn
        const ash = end
          ? (6 + g * 0.13 + 95 * deposit ** 3 + rng() * 11) * 0.8
          : (2 + Math.min(135, flake) * (0.32 + 0.32 * patch + 0.0006 * g)) * (1 - damp)
        r = MathUtils.lerp(r * (1 - 0.42 * heat), ash * (end ? 1.06 : 0.98), burn)
        g = MathUtils.lerp(g * (1 - 0.67 * heat), ash, burn)
        b = MathUtils.lerp(b * (1 - 0.78 * heat), ash * (end ? 0.96 : 1.04), burn)
      }
      data[i] = r
      data[i + 1] = g
      data[i + 2] = b
    }
  }
  return mask
}

export function insectMarks(ctx, d, seed) {
  const rng = random(seed ^ 0x34f5)
  const holes = Math.round(170 * d.borers + 45 * d.termites)
  const runs = Math.round(20 * d.termites)
  ctx.lineCap = ctx.lineJoin = 'round'
  for (let i = 0; i < runs; i++) {
    let x = 60 + rng() * 392,
      y = 60 + rng() * 262,
      angle = rng() * Math.PI
    const points = [[x, y, 1]]
    for (let step = 0; step < 27; step++) {
      angle += (rng() - 0.5) * 1.12
      x += Math.cos(angle) * 5
      y += Math.sin(angle) * 5
      if (Math.min(x, y, 512 - x, 512 - y) < 6) break
      points.push([x, y, 0.32 + rng() * 0.8])
    }
    for (const [width, color] of [
      [10, '#ab713c77'],
      [6, '#562f17bc'],
      [3, '#26190fdb'],
    ]) {
      ctx.strokeStyle = color
      for (let j = 1; j < points.length; j++) {
        ctx.beginPath()
        ctx.moveTo(points[j - 1][0], points[j - 1][1])
        ctx.lineTo(points[j][0], points[j][1])
        ctx.lineWidth = width * points[j][2]
        ctx.stroke()
      }
    }
  }
  for (let i = 0; i < holes; i++) {
    const x = 6 + rng() * 500,
      y = 6 + rng() * 500,
      radius = 0.7 + rng() * 2.1
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.lineWidth = 1.4
    ctx.strokeStyle = '#d4ad70b0'
    ctx.stroke()
    ctx.fillStyle = '#130d09'
    ctx.fill()
  }
}
