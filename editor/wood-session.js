import { Box3, Euler, Matrix3, Matrix4, Plane, Quaternion, Vector3 } from 'three'
import { piece, harvest } from './wood-pieces.js'
import { splitWood } from './wood-cut.js'
import { readDamage } from './wood-damage.js'

// Only the edit recipe lives on the prefab. Scene rendering still shares the flattened GLB.
export function readWood(data, readRecipe) {
  const check = (ok) => {
    if (!ok) throw Error('Invalid wood workshop data.')
  }
  const number = (n, min, max) => Number.isFinite(n) && n >= min && n <= max
  const vector = (v, size = 3, min = -1e6, max = 1e6) => {
    check(Array.isArray(v) && v.length === size && [...v].every((n) => number(n, min, max)))
    return [...v]
  }
  check(data?.version === 1 && typeof data.cutout === 'boolean')
  const { kind, count, length } = data.base ?? {}
  check(['tree', 'logs', 'sticks'].includes(kind) && Number.isInteger(count) && number(count, 1, 64))
  check(number(length, 0.1, 20) && (kind !== 'tree' || count === 1))
  check(number(data.years, 0, 50) && Number.isInteger(data.years * 4))
  check(Array.isArray(data.cuts) && data.cuts.length <= 128)
  check(Array.isArray(data.pieces) && number(data.pieces.length, 1, 64))
  const available = new Set(Array.from({ length: count }, (_, i) => i))
  function take(row) {
    check(available.delete(row?.index))
    const result = { index: row.index }
    if (row.stretch) {
      result.stretch = vector(row.stretch, 9, -10000, 10000)
      check(new Matrix3().fromArray(result.stretch).determinant() > 0)
    }
    return result
  }
  const cuts = Array.from(data.cuts, (row, i) => {
    const source = take(row)
    const plane = vector(row.plane, 4)
    check(Math.abs(Math.hypot(...plane.slice(0, 3)) - 1) < 1e-5)
    const at = row.at && vector(row.at)
    available.add(count + 2 * i)
    available.add(count + 2 * i + 1)
    if (row.fractured !== undefined) check(row.fractured === true && kind === 'tree' && i === 0)
    return { ...source, plane, ...(at && { at }), ...(row.fractured && { fractured: true }) }
  })
  const pieces = Array.from(data.pieces, (row) => {
    const source = take(row)
    const { name, fixed } = row
    check(typeof name === 'string' && name.length <= 64 && typeof fixed === 'boolean')
    const quaternion = vector(row.quaternion, 4)
    check(Math.abs(Math.hypot(...quaternion) - 1) < 1e-5)
    const damage = row.damage === undefined ? {} : { damage: readDamage(row.damage) }
    return { ...source, ...damage, name, fixed, position: vector(row.position), quaternion }
  })
  return {
    version: 1,
    recipe: readRecipe(data.recipe),
    cutout: data.cutout,
    scale: vector(data.scale, 3, 0.01, 100),
    rotation: vector(data.rotation),
    ...(data.tint && { tint: vector(data.tint, 3, 0, 1) }),
    base: { kind, count, length },
    years: data.years,
    cuts,
    pieces,
  }
}

export function woodSource(item) {
  return { index: item.index, ...(item.stretch && { stretch: item.stretch }) }
}

function localScale(quaternion, scale, stretch) {
  if (scale.x === 1 && scale.y === 1 && scale.z === 1) return stretch
  const axes = new Matrix4().makeRotationFromQuaternion(quaternion)
  const matrix = new Matrix3().setFromMatrix4(axes.clone().transpose().scale(scale).multiply(axes))
  if (stretch) matrix.multiply(new Matrix3().fromArray(stretch))
  return matrix.toArray()
}

export function saveWood(session, pieces, years, placement) {
  const inverse = placement && new Quaternion().setFromEuler(new Euler(...placement.rotation)).invert()
  const scale = placement && new Vector3(1, 1, 1).divide(new Vector3(...placement.scale))
  return {
    ...session,
    years,
    pieces: pieces.map((p) => {
      const position = p.position.clone()
      const quaternion = p.quaternion.clone()
      let stretch = p.stretch
      if (placement) {
        position.applyQuaternion(inverse).multiply(scale)
        quaternion.premultiply(inverse)
        stretch = localScale(quaternion, scale, stretch)
      }
      return {
        ...woodSource({ index: p.index, stretch }),
        name: p.name,
        fixed: p.fixed,
        ...(p.damage && { damage: { ...p.damage } }),
        position: position.toArray(),
        quaternion: quaternion.toArray(),
      }
    }),
  }
}

// Preserve the local axes of a tilted log under non-uniform placement scales.
function stretchPiece(item, stretch) {
  if (!stretch) return item
  const matrix = new Matrix4().setFromMatrix3(new Matrix3().fromArray(stretch))
  const group = item.group.clone()
  for (const mesh of group.children) mesh.geometry = mesh.geometry.clone().applyMatrix4(matrix)
  const bounds = new Box3(item.halfSize.clone().negate(), item.halfSize.clone()).applyMatrix4(matrix)
  return {
    ...item,
    group,
    stretch,
    halfSize: bounds.max,
    supports: item.supports.map((p) => p.clone().applyMatrix4(matrix)),
  }
}

export function placePiece(item, entity) {
  const rotation = new Quaternion().setFromEuler(new Euler(...entity.rotation))
  const scale = new Vector3(...entity.scale)
  const position = item.position.clone().multiply(scale).applyQuaternion(rotation)
  const stretch = localScale(item.quaternion, scale, item.stretch)
  const quaternion = item.quaternion.clone().premultiply(rotation)
  return { ...stretchPiece(item, stretch), position, quaternion }
}

export function restoreWood(session, original, tree, material, entity) {
  const { kind, count, length } = session.base
  const pool =
    kind === 'tree'
      ? [original]
      : harvest(tree, material, new Vector3(...session.scale), kind === 'sticks', length, count)
  if (pool.length !== count) throw Error('The original wood sections could not be regenerated.')
  for (const cut of session.cuts) {
    const parent = stretchPiece(pool[cut.index], cut.stretch)
    const at = cut.at && new Vector3(...cut.at)
    const halves = splitWood(parent.group, new Plane().setComponents(...cut.plane), cut.fractured, at)
    if (!halves) throw Error('A saved cut no longer intersects its source.')
    pool[cut.index] = null
    for (const group of halves) pool.push(piece(group, 'Cut wood', false, undefined, !!halves.at))
  }
  return session.pieces.map((saved) => {
    const position = new Vector3(...saved.position)
    const quaternion = new Quaternion(...saved.quaternion)
    return placePiece({ ...pool[saved.index], ...saved, position, quaternion }, entity)
  })
}
