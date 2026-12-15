import { rules } from '../src/rules.js'

export function bakeKey(recipe, { detail, resolution, lod }) {
  const text = JSON.stringify([
    rules(recipe),
    detail,
    resolution,
    lod.high,
    lod.low,
    lod.first,
    lod.second,
  ])
  let a = 2166136261,
    b = 5381
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619)
    b = Math.imul(b, 33) ^ text.charCodeAt(i)
  }
  return [a, b].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('')
}

export function modelOptions(recipe, quality) {
  const { detail, resolution, lod } = quality
  const meshlets = lod?.mode === 'meshlets'
  const baked = lod?.mode === 'orbit' && lod.bakes ? lod.bakes[bakeKey(recipe, quality)] : undefined
  return { detail, resolution, meshlets, levels: !!lod && !meshlets, baked }
}
