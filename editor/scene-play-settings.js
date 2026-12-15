import * as T from 'three'

// The Medium profile preserves the existing Scene Designer tree and shadow budgets.
export const presets = {
  Mobile: { detail: 0.03, resolution: 128, nearBudget: 8, shadows: 0 },
  Low: { detail: 0.06, resolution: 128, nearBudget: 32, shadows: 512 },
  Medium: { detail: 0.12, resolution: 256, nearBudget: 80, shadows: 2048 },
  High: { detail: 0.25, resolution: 512, nearBudget: 160, shadows: 2048 },
  Epic: { detail: 0.5, resolution: 1024, nearBudget: 320, shadows: 4096 },
}
export const textures = [128, 256, 512, 1024, 2048]
export const shadowSizes = [0, 256, 512, 1024, 2048, 4096]
export const defaultLevels = {
  mode: 'pixels',
  high: 480,
  low: 140,
  hysteresis: 10,
  first: 6000,
  second: 650,
}
const record = (v) => v && typeof v === 'object' && !Array.isArray(v)
const range = (v, min, max) => Number.isFinite(v) && v >= min && v <= max

export function readQuality(value = {}) {
  if (!record(value)) throw Error('Invalid scene quality.')
  const { preset = 'Medium' } = value
  if (typeof preset !== 'string' || !Object.hasOwn(presets, preset))
    throw Error('Unknown quality preset.')
  const defaults = presets[preset]
  const {
    detail = defaults.detail,
    resolution = defaults.resolution,
    nearBudget = defaults.nearBudget,
    shadows = defaults.shadows,
  } = value
  if (
    !range(detail, 0.01, 1) ||
    !textures.includes(resolution) ||
    !Number.isInteger(nearBudget) ||
    !range(nearBudget, 0, 512) ||
    !shadowSizes.includes(shadows)
  )
    throw Error('Invalid scene quality override.')
  const result = { preset, detail, resolution, nearBudget, shadows }
  if (value.lod !== undefined) {
    const { mode, high, low, hysteresis, first, second } = value.lod ?? {}
    if (mode === 'meshlets') {
      result.lod = { mode }
      return result
    }
    if (
      !['pixels', 'orbit'].includes(mode) ||
      !range(high, 2, 8192) ||
      !range(low, 1, high - 1) ||
      !range(hysteresis, 0, 30) ||
      !range(first, 1, 1000000) ||
      !range(second, 1, 1000000)
    )
      throw Error('Use descending LOD sizes (1–8192 px), 0–30% hysteresis and positive pixel budgets.')
    result.lod = { mode, high, low, hysteresis, first, second }
    if (mode === 'orbit' && value.lod.bakes !== undefined) {
      const { bakes } = value.lod
      if (!record(bakes) || Object.keys(bakes).length > 20000) throw Error('Invalid LOD bakes.')
      result.lod.bakes = {}
      for (const [key, bake] of Object.entries(bakes)) {
        const { ratios, errors } = bake ?? {}
        if (
          !/^[0-9a-f]{16}$/.test(key) ||
          !Array.isArray(ratios) ||
          ratios.length !== 2 ||
          !range(ratios[0], 0.04, 0.7) ||
          !range(ratios[1], 0.04, 0.7) ||
          ratios[0] <= ratios[1] ||
          !Array.isArray(errors) ||
          errors.length !== 2 ||
          !range(errors[0], 0, Number.MAX_SAFE_INTEGER) ||
          !range(errors[1], 0, Number.MAX_SAFE_INTEGER)
        )
          throw Error('Invalid LOD bake.')
        result.lod.bakes[key] = { ratios: [...ratios], errors: [...errors] }
      }
    }
  }
  return result
}

export function readCamera(value = {}) {
  if (!record(value)) throw Error('Invalid camera.')
  const { projection = 'perspective', fov = 60, height = 10, near = 0.1, far = 2000 } = value
  if (
    !['perspective', 'orthographic'].includes(projection) ||
    !range(fov, 1, 179) ||
    !range(height, 0.01, 32768) ||
    !range(near, 0.01, 10000) ||
    !range(far, 0.02, 65536) ||
    far <= near
  )
    throw Error('Invalid camera lens or clipping planes.')
  return { projection, fov, height, near, far }
}

// Reuse the Three camera across frames, including when runtime scripts move the object.
export function playCamera(object, aspect, previous) {
  const { projection, fov, height, near, far } = readCamera(object.camera)
  let camera = previous
  if (projection === 'orthographic') {
    if (!camera?.isOrthographicCamera) camera = new T.OrthographicCamera()
    camera.top = height / 2
    camera.bottom = -camera.top
    camera.right = camera.top * aspect
    camera.left = -camera.right
  } else {
    if (!camera?.isPerspectiveCamera) camera = new T.PerspectiveCamera()
    camera.aspect = aspect
    camera.fov = fov
  }
  camera.near = near
  camera.far = far
  camera.position.fromArray(object.position)
  camera.rotation.set(...object.rotation)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return camera
}
