import * as T from 'three'
import { sourceText } from './locales/index.js'
import { modelOptions } from './scene-lod-bake.js'
import { createElement, Play, Pause, Square, EyeOff } from 'lucide'
import {
  playCamera,
  defaultLevels,
  presets,
  readCamera,
  readQuality,
  shadowSizes,
  textures,
} from './scene-play-settings.js'

export { readCamera, readQuality }

const element = (tag, textContent = '') => Object.assign(document.createElement(tag), { textContent })
const visibleCamera = (object) => object.kind === 'camera' && !object.hidden
const positionOf = (point) => point.toArray().map((v) => T.MathUtils.clamp(v, -16384, 16384))

function panel(root, title, open) {
  const section = element('details')
  section.open = open
  section.append(element('summary', title))
  root.append(section)
  return section
}

function field(panel, name, input) {
  const label = element('label', name)
  label.append(input)
  panel.append(label)
  return input
}

function choice(panel, name, values, change) {
  const input = element('select')
  for (const [value, text] of values) input.append(new Option(text, value))
  input.onchange = () => change(input.value)
  return field(panel, name, input)
}

function numeric(panel, name, min, max, change, step = 'any') {
  const input = Object.assign(element('input'), { type: 'number', min, max, step })
  input.onchange = () => change(input.valueAsNumber)
  return field(panel, name, input)
}

function button(parent, name, click, icon) {
  const input = element('button', icon ? '' : name)
  input.type = 'button'
  input.onclick = click
  if (icon) {
    input.append(createElement(icon))
    input.setAttribute('aria-label', name)
    input.title = name
  }
  parent.append(input)
  return input
}

export function install(ctx) {
  const { toolbar, inspector } = ctx
  const quality = () => ctx.current().quality ?? readQuality()
  const selectedCamera = () => {
    const items = ctx.selected()
    return items.length === 1 && visibleCamera(items[0]) ? items[0] : null
  }
  const cameraById = (id) => id && ctx.current().objects.find((o) => o.id === id && visibleCamera(o))
  let previewId = null
  let view, helper, previousControls

  function create(kind, point) {
    const camera = kind === 'camera'
    const scene = ctx.current()
    const base = camera ? 'Camera' : 'Empty'
    const names = new Set(scene.objects.map((o) => o.name))
    let name = base
    for (let n = 2; names.has(name); n++) name = base + ' ' + n
    const object = {
      id: ctx.id(),
      name,
      kind,
      position: positionOf(point),
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
    }
    const command = { objects: [[null, object]] }
    if (camera) {
      object.camera = readCamera()
      object.position[1] = Math.min(16384, point.y + 1.7)
      const angle = new T.Euler(-0.08, ctx.controls.getAzimuthalAngle(), 0, 'YXZ').reorder('XYZ')
      object.rotation = [angle.x, angle.y, angle.z]
      if (!scene.objects.some(visibleCamera))
        command.settings = { cameraId: [scene.cameraId ?? null, object.id] }
    }
    ctx.run(command)
    ctx.select([object.id])
  }
  ctx.menu('Empty', (point) => create('empty', point))
  ctx.menu('Camera', (point) => create('camera', point))

  // The preview uses the main viewport, sharing the normal forest LOD and lighting passes.
  function setPreview(id) {
    previewId = id
    refresh()
    ctx.invalidate()
  }
  toolbar.style.display = 'flex'
  toolbar.setAttribute('role', 'group')
  toolbar.setAttribute('aria-label', 'Playback')
  const leave = button(toolbar, 'Exit camera preview', () => setPreview(null), EyeOff)
  const play = button(
    toolbar,
    'Play',
    () => {
      if (previewId) setPreview(null)
      ctx.start()
      refresh()
    },
    Play,
  )
  const pause = button(
    toolbar,
    'Pause',
    () => {
      ctx.pause(!ctx.paused())
      refresh()
      if (!ctx.paused()) pause.blur()
    },
    Pause,
  )
  const stop = button(
    toolbar,
    'Stop',
    () => {
      ctx.stop()
      refresh()
    },
    Square,
  )

  function changeCamera(update) {
    const before = selectedCamera()
    if (!before) return
    const after = { ...before, ...update }
    try {
      after.camera = readCamera(after.camera)
    } catch {
      ctx.notify('Check the camera range. Far clip must be greater than near clip.')
      refresh()
      return
    }
    ctx.run({ objects: [[before, after]] })
  }
  function lens(key, value) {
    changeCamera({ camera: { ...selectedCamera()?.camera, [key]: value } })
  }
  function activate(id) {
    const before = ctx.current().cameraId ?? null
    if (before !== id) ctx.run({ settings: { cameraId: [before, id] } })
  }
  const camera = panel(inspector, 'Camera', true)
  const projection = choice(
    camera,
    'Projection',
    [
      ['perspective', 'Perspective'],
      ['orthographic', 'Orthographic'],
    ],
    (v) => lens('projection', v),
  )
  const fov = numeric(camera, 'Vertical FOV (°)', 1, 179, (v) => lens('fov', v))
  const height = numeric(camera, 'View height (m)', 0.01, 32768, (v) => lens('height', v))
  const near = numeric(camera, 'Near clip (m)', 0.01, 10000, (v) => lens('near', v))
  const far = numeric(camera, 'Far clip (m)', 0.02, 65536, (v) => lens('far', v))
  const actions = element('div')
  actions.className = 'dockActions'
  camera.append(actions)
  const preview = button(actions, 'Preview', () => setPreview(previewId ? null : selectedCamera().id))
  const active = button(actions, 'Make active', () => activate(selectedCamera().id))
  button(actions, 'Align to view', () => {
    const { x, y, z } = new T.Euler().setFromQuaternion(ctx.camera.quaternion)
    changeCamera({
      position: positionOf(ctx.camera.position),
      rotation: [x, y, z],
      camera: { ...selectedCamera().camera, projection: 'perspective', fov: ctx.camera.fov },
    })
  })

  function changeQuality(value) {
    let next
    try {
      next = readQuality(value)
    } catch (error) {
      ctx.notify(error.message)
      refresh()
      return
    }
    ctx.run({ settings: { quality: [ctx.current().quality ?? readQuality(), next] } })
  }
  const settings = panel(inspector, 'Play & quality', false)
  const gameCamera = choice(settings, 'Active camera', [], (v) => activate(v || null))
  const profiles = Object.keys(presets).map((name) => [name, name])
  const preset = choice(settings, 'Quality', profiles, (v) =>
    changeQuality({ preset: v, lod: quality().lod }),
  )
  const custom = new Option('Custom', '')
  custom.disabled = true
  preset.append(custom)
  const detail = numeric(settings, 'Tree detail (%)', 1, 100, (v) =>
    changeQuality({ ...quality(), detail: v / 100 }),
  )
  const resolution = choice(
    settings,
    'Tree textures',
    textures.map((v) => [v, v + ' px']),
    (v) => changeQuality({ ...quality(), resolution: Number(v) }),
  )
  const budget = numeric(
    settings,
    'LOD near meshes',
    0,
    512,
    (v) => changeQuality({ ...quality(), nearBudget: v }),
    1,
  )
  budget.title = 'Distance LOD for large forests. Limit nearby full meshes, with impostors farther away.'
  const shadows = choice(
    settings,
    'Shadow map',
    shadowSizes.map((v) => [v, v ? v + ' px' : 'Off']),
    (v) => changeQuality({ ...quality(), shadows: Number(v) }),
  )
  const levels = panel(inspector, 'Tree LOD', false)
  const mode = choice(
    levels,
    'Transitions',
    [
      ['default', 'Default · budget'],
      ['pixels', 'Screen pixels'],
      ['orbit', '360° silhouette bake'],
      ['meshlets', 'Meshlets only'],
    ],
    (v) =>
      changeQuality({
        ...quality(),
        lod: v === 'default' ? undefined : { ...defaultLevels, ...quality().lod, mode: v },
      }),
  )
  const tuning = element('div')
  levels.append(tuning)
  const thresholds = {}
  for (const [key, name, min, max] of [
    ['high', 'LOD 0 → 1 (px)', 2, 8192],
    ['low', 'LOD 1 → 2 (px)', 1, 8191],
    ['first', '0 → 1 changed px', 1, 1000000],
    ['second', '1 → 2 changed px', 1, 1000000],
    ['hysteresis', 'Hysteresis (%)', 0, 30],
  ])
    thresholds[key] = numeric(tuning, name, min, max, (v) =>
      changeQuality({ ...quality(), lod: { ...quality().lod, [key]: v } }),
    )
  const note = element('p'),
    stats = element('p')
  note.className = stats.className = 'sceneEmpty'
  levels.append(note, stats)
  let controller
  const bake = button(levels, 'Bake LODs', async () => {
    if (controller) return controller.abort()
    const scene = ctx.current()
    controller = new AbortController()
    const { signal } = controller
    try {
      await ctx.ready()
      if (scene !== ctx.current() || ctx.playing()) throw Error('Scene changed. Bake again.')
      const bakes = await ctx.bakeTreeLevels((i, count) => {
        bake.textContent = `Cancel bake · ${i}/${count}`
      }, signal)
      signal.throwIfAborted()
      if (scene !== ctx.current() || ctx.playing()) throw Error('Scene changed. Bake again.')
      const count = Object.keys(bakes).length
      if (!count) throw Error('No trees with two distinct reductions to bake.')
      const next = { ...quality(), lod: { ...quality().lod, bakes } }
      if (new Blob([JSON.stringify({ ...ctx.pack(), quality: next })]).size > ctx.sceneByteLimit)
        throw Error('LOD bake would exceed the scene save limit.')
      changeQuality(next)
      ctx.notify(`Baked LODs for ${count} tree models.`)
    } catch (error) {
      ctx.notify(signal.aborted ? 'LOD bake cancelled.' : error.message)
    } finally {
      controller = null
      bake.textContent = 'Bake LODs'
    }
  })
  button(levels, 'Reset LOD', () => changeQuality({ ...quality(), lod: undefined }))

  function clearHelper() {
    if (!helper) return
    helper.removeFromParent()
    helper.dispose()
    helper = null
  }
  function updateHelper(object) {
    if (!object || ctx.playing() || previewId) return clearHelper()
    const lens = playCamera(object, ctx.camera.aspect, helper?.camera)
    if (lens !== helper?.camera) {
      clearHelper()
      helper = new T.CameraHelper(lens)
      helper.frustumCulled = false
      ctx.world.add(helper)
    } else helper.update()
  }

  function refresh() {
    const playing = ctx.playing()
    const paused = playing && ctx.paused()
    const object = selectedCamera()
    const scene = ctx.current()
    if (playing || previewId !== object?.id) previewId = null
    if (previewId) {
      previousControls ??= ctx.controls.enabled
      ctx.controls.enabled = false
    } else if (previousControls !== undefined) {
      ctx.controls.enabled = previousControls
      previousControls = undefined
    }
    leave.hidden = !previewId
    play.disabled = playing
    play.setAttribute('aria-pressed', String(playing))
    pause.disabled = stop.disabled = !playing
    pause.setAttribute('aria-pressed', String(paused))
    pause.title = paused ? 'Resume' : 'Pause'
    pause.setAttribute('aria-label', pause.title)
    camera.hidden = !object
    settings.hidden = levels.hidden = !ctx.sceneSelected()
    if (object) {
      const lens = readCamera(object.camera)
      projection.value = lens.projection
      fov.parentElement.hidden = lens.projection !== 'perspective'
      height.parentElement.hidden = lens.projection !== 'orthographic'
      fov.value = lens.fov
      height.value = lens.height
      near.value = lens.near
      far.value = lens.far
      preview.disabled = playing
      preview.setAttribute('aria-pressed', String(!!previewId))
      active.disabled = scene.cameraId === object.id
      active.textContent = active.disabled ? 'Active' : 'Make active'
    }
    updateHelper(object)
    gameCamera.replaceChildren(new Option('Editor view', ''))
    for (const item of scene.objects) {
      if (visibleCamera(item)) {
        const option = new Option(item.name, item.id)
        option.translate = false
        gameCamera.append(option)
      }
    }
    gameCamera.value = cameraById(scene.cameraId)?.id ?? ''
    const q = quality()
    const defaults = presets[q.preset]
    preset.value = Object.keys(defaults).every((key) => q[key] === defaults[key]) ? q.preset : ''
    detail.value = Number((q.detail * 100).toFixed(6))
    resolution.value = q.resolution
    budget.value = q.nearBudget
    shadows.value = q.shadows
    mode.value = q.lod?.mode ?? 'default'
    const clustered = mode.value === 'meshlets'
    tuning.hidden = !q.lod || clustered
    bake.hidden = mode.value !== 'orbit'
    if (bake.hidden || playing) controller?.abort()
    budget.parentElement.hidden = !!q.lod
    for (const [key, input] of Object.entries(thresholds)) input.value = (q.lod ?? defaultLevels)[key]
    thresholds.first.parentElement.hidden = thresholds.second.parentElement.hidden =
      mode.value !== 'orbit'
    note.textContent = !q.lod
      ? 'Near mesh budget, then billboards in large scenes.'
      : clustered
        ? 'Tree clusters only. No billboards or level switches. WebGL uses indexed cluster groups.'
        : mode.value === 'orbit'
          ? 'Bake 16 views per tree to match branch and leaf coverage. New or changed models use screen pixels until baked.'
          : 'Three mesh levels by projected tree height. Replaces the near budget and billboards.'
    stats.hidden = !q.lod
  }

  refresh()
  return {
    refresh,
    showLevels(counts, ranges, baked) {
      if (!levels.open) return
      const text = counts
        ? mode.value === 'meshlets'
          ? `Trees: ${counts[0]} · ${ranges}`
          : `LOD 0 / 1 / 2: ${counts.join(' / ')} · Switches: ${ranges} px` +
            (mode.value === 'orbit' ? ` · Baked models: ${baked}` : '')
        : 'No tree levels'
      if (sourceText(stats) !== text) stats.textContent = text
    },
    exit() {
      controller?.abort()
      if (previewId) setPreview(null)
      clearHelper()
    },
    previewing: () => !!previewId,
    renderCamera() {
      const object = cameraById(ctx.playing() ? ctx.current().cameraId : previewId)
      if (!object) {
        if (helper) updateHelper(selectedCamera())
        return ctx.camera
      }
      view = playCamera(object, ctx.camera.aspect, view)
      return view
    },
    options() {
      const settings = quality()
      return (recipe) => modelOptions(recipe, settings)
    },
    lodOptions() {
      const { nearBudget, shadows } = quality()
      return { nearBudget, impostorReceiveShadow: shadows > 0 }
    },
    shadows: () => quality().shadows,
  }
}
