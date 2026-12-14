import * as T from 'three'
import { branchLimit, withoutBranch } from '../../src/branch-sketch.js'
import { branchPanel, presets, $ } from './panel.js'
import { pencilSpace, scaffold, along, simplify, bend, nextId, round, whorl } from './space.js'
import { drawingOverlay } from './ink.js'

const { clamp } = T.MathUtils
const V = T.Vector3
const empty = () => ({ branches: [] })
const trunkBrush = { width: 1, taper: 0.025, shoots: 0, foliage: 0, reach: 1 }
const point = (canvas, e) => {
  const rect = canvas.getBoundingClientRect()
  return new V(e.clientX - rect.left, e.clientY - rect.top, 0)
}

export function branchEditor({
  camera,
  controls,
  canvas,
  model,
  ready,
  enter,
  exit,
  commit,
  invalidate,
  notify,
}) {
  const space = pencilSpace(camera, canvas)
  const ink = drawingOverlay(canvas)
  ink.show(false)
  let active = false,
    blank = false,
    wood = false,
    shape = false
  let axes,
    sketch = empty(),
    preset = 'leafy',
    brush = presets.leafy
  let id = null,
    height,
    drag,
    hover,
    beforeGround,
    viewDirty = true,
    projected = false
  const selected = () =>
    id == null ? null : id === 0 ? sketch.trunk : sketch.branches.find((b) => b.id === id)
  const allowed = (tree) => !!tree?.children[0].geometry.branchLayout && tree.recipe.habit !== 'uprooted'
  const busy = () => !$('busy').hidden
  const panel = branchPanel({
    ground,
    done,
    mode,
    select,
    cut,
    undo() {
      if (blank) ground()
      else $('undo').click()
    },
    wood: toggleWood,
    preset(name) {
      brush = { ...presets[name] }
      preset = name
      select(null)
    },
    set(key, value) {
      if (selected()) change({ ...selected(), [key]: value })
      else {
        brush = { ...brush, [key]: value }
        preset = null
        sync()
      }
    },
    vary() {
      if (selected()) change({ ...selected(), variation: (selected().variation + 1) % 1000001 })
    },
    crown() {
      if (id && selected()) {
        change({ ...selected(), shoots: selected().shoots || presets.leafy.shoots, foliage: 1 })
        if (wood) toggleWood()
      } else if (id === 0)
        change({
          ...sketch.trunk,
          ...(sketch.trunk.shoots ? { shoots: 0, foliage: 0 } : { shoots: 12, foliage: 1 }),
        })
    },
    whorl() {
      if (!id || busy()) return
      const { parent } = axes.handles.get(id),
        t = selected().t
      const direction = along(parent.line, Math.min(1, t + 0.02))
        .sub(along(parent.line, Math.max(0, t - 0.02)))
        .normalize()
      try {
        save(whorl(sketch, id, direction), id)
      } catch (e) {
        notify(e.message)
      }
    },
  })
  function save(next, selection) {
    try {
      commit(next)
      sketch = next
      id = selection
      hover = null
      blank = false
      if (id == null) shape = false
      // The drawing is re-indexed when the geometry worker returns.
      panel.history(false)
      invalidate()
    } catch (error) {
      notify(error.message)
      sync()
    }
  }
  function change(value) {
    if (!selected() || drag) return
    save(
      id === 0
        ? { ...sketch, trunk: value }
        : { ...sketch, branches: sketch.branches.map((b) => (b.id === id ? value : b)) },
      id,
    )
  }
  function cut() {
    if (!id || busy() || blank) return
    const next = withoutBranch(sketch, id)
    save(next, null)
  }
  function sync() {
    if (!active) return
    panel.sync({
      blank,
      wood,
      shape,
      brush,
      preset,
      sketch,
      id,
      species: model().recipe.species,
      height,
    })
    paint()
  }
  function toggleWood() {
    if (blank) return
    wood = !wood
    sync()
    invalidate()
  }
  function mode(on) {
    if (blank || drag) return
    if (on && !sketch.trunk && !sketch.branches.length) return
    shape = on
    hover = null
    if (shape && !selected()) id = sketch.branches.at(-1)?.id ?? 0
    sync()
  }
  function select(key) {
    if (blank || drag) return
    id = key
    mode(key != null)
  }
  function ground() {
    if (!active || busy()) return
    cancel()
    if (!blank) {
      beforeGround = {
        position: camera.position.clone(),
        target: controls.target.clone(),
        id,
        shape,
        wood,
      }
      blank = true
      shape = wood = false
      id = null
      // Open a clean drawing plane with room above the root and the controls.
      const distance =
        (height * 0.68) / (Math.tan(T.MathUtils.degToRad(camera.fov * 0.5)) * Math.min(camera.aspect, 1))
      controls.target.set(0, height * 0.47, 0)
      camera.position.set(0, height * 0.47 + distance * 0.12, distance)
      controls.update()
      viewDirty = true
    } else restoreView()
    hover = null
    $('inspector').classList.remove('open')
    invalidate()
    sync()
  }
  function restoreView() {
    if (!blank) return
    blank = false
    camera.position.copy(beforeGround.position)
    controls.target.copy(beforeGround.target)
    ;({ id, shape, wood } = beforeGround)
    controls.update()
    viewDirty = true
  }
  function paint() {
    if (!active || !axes) return
    if (viewDirty) {
      space.update(axes.limbs)
      viewDirty = false
    }
    let ghost
    if (drag) {
      const path = drag.edited
        ? drag.edited.points.map((q) => new V(...q).multiplyScalar(height).add(drag.origin))
        : expanded()
      ghost = [drag.origin, ...path].map((p) => space.project(p))
    }
    ink.paint({
      blank,
      origin: space.project(new V()),
      shape,
      axes,
      id,
      hover,
      ghost,
      brush: blank ? trunkBrush : brush,
      drawn: sketch.trunk,
    })
  }
  function refresh(tree) {
    const ok = allowed(tree)
    for (const key of ['drawBranches', 'drawWorkspace', 'editDrawing']) {
      if (!$(key)) continue
      $(key).disabled = !ok
      $(key).title = ok ? 'Draw branches (B)' : 'Choose an upright woody tree or shrub to draw branches'
    }
    if (!active) return
    if (!ok) {
      done()
      return
    }
    cancel()
    const bark = tree.children[0].geometry
    axes = scaffold(bark)
    height = bark.branchLayout.height
    sketch = tree.recipe.branchSketch ?? empty()
    blank = false
    if (!selected()) id = null
    if (!sketch.trunk && !sketch.branches.length) shape = false
    hover = null
    viewDirty = true
    ink.resize()
    sync()
  }
  async function start(fromGround = false) {
    if (active) {
      if (fromGround && !blank) ground()
      return
    }
    if (
      !(await ready()) ||
      document.body.inert ||
      !allowed(model()) ||
      document.body.classList.contains('forest')
    )
      return
    enter()
    active = true
    shape = wood = blank = false
    id = null
    ink.show(true)
    panel.show(true)
    refresh(model())
    if (fromGround) ground()
  }
  function done() {
    if (!active) return
    cancel()
    restoreView()
    active = blank = shape = wood = false
    axes = hover = null
    sketch = empty()
    canvas.classList.remove('pencilOrbit', 'pencilShape')
    ink.show(false)
    panel.show(false)
    exit()
  }
  $('drawBranches').onclick = $('drawWorkspace').onclick = () => start()
  $('undo').addEventListener(
    'click',
    (e) => {
      if (!active || (!blank && !drag)) return
      e.stopImmediatePropagation()
      if (drag) cancel()
      else ground()
    },
    true,
  )
  // A clean slate is a pending replacement. Never export the hidden tree
  // by accident. Leaving the blank plane restores the previous model.
  for (const key of ['export', 'save'])
    $(key).addEventListener(
      'click',
      () => {
        if (blank) ground()
      },
      true,
    )
  controls.addEventListener('change', () => {
    if (!active) return
    hover = null
    viewDirty = true
    if (!projected) {
      projected = true
      requestAnimationFrame(() => {
        projected = false
        if (viewDirty) paint()
      })
    }
  })
  new ResizeObserver(() => {
    if (active) {
      ink.resize()
      viewDirty = true
      paint()
    }
  }).observe(canvas)

  function pick(pt, touch) {
    if (viewDirty) paint()
    // At a joint two paths overlap. Give the selected base grip priority.
    if (shape && id != null && axes.handles.has(id)) {
      const axis = axes.handles.get(id)
      for (const t of id ? [0, 1, 0.5] : [1, 0.5]) {
        const { x, y } = along(axis.screen, t)
        if (Math.hypot(x - pt.x, y - pt.y) < (touch ? 20 : 10))
          return { axis, base: along(axis.line, t), x, y, t, graft: t === 0 }
      }
    }
    const candidates = shape
      ? [...axes.handles.values()].filter((a) => a.owner || sketch.trunk)
      : axes.limbs
    return space.pick(candidates, pt, touch ? 24 : shape ? 15 : 12, shape)
  }
  function down(e) {
    if (!active || e.button !== 0 || drag || !e.isPrimary) return
    if (busy()) {
      e.stopImmediatePropagation()
      return
    }
    const pt = point(canvas, e)
    const hit = blank ? null : pick(pt, e.pointerType === 'touch')
    if (!blank && !hit) return // Empty space remains available for OrbitControls.
    e.stopImmediatePropagation()
    e.preventDefault()
    if (!blank && !shape && sketch.branches.length >= branchLimit) {
      notify('This tree already has ' + branchLimit + ' drawn branches. Cut one to add another.')
      return
    }
    if (blank) {
      // Translate the camera and orbit target together so the first click
      // places the ground origin under the pointer. The mesh stays at (0,0,0).
      const shift = space.unproject(pt, new V())
      camera.position.sub(shift)
      controls.target.sub(shift)
      controls.update()
      camera.updateMatrixWorld()
      viewDirty = true
      invalidate()
    }
    canvas.setPointerCapture(e.pointerId)
    controls.enabled = false
    const base = hit?.base ?? new V()
    if (shape) id = hit.axis.owner
    drag = {
      pointer: e.pointerId,
      kind: blank ? 'trunk' : shape ? 'shape' : 'add',
      hit,
      pt,
      start: space.unproject(pt, base),
      origin: shape ? hit.axis.line[0] : base,
      samples: [],
      depth: 0,
      edited: shape ? selected() : null,
      travel: 0,
    }
    if (hit?.graft) {
      drag.kind = 'graft'
      // Exclude the moving subtree to prevent attaching it to itself.
      const remaining = withoutBranch(sketch, id)
      const allowed = new Set([0, ...remaining.branches.map((b) => b.id)])
      drag.hosts = axes.limbs.filter((axis) => allowed.has(axis.owner))
      drag.family = sketch.branches.filter((b) => !allowed.has(b.id))
      drag.remaining = remaining.branches
    }
    hover = null
    sync()
    if (hit?.graft) $('pencilHint').textContent = 'Drop the white handle on another stem'
  }
  function expanded() {
    return drag.samples.map((p, i) =>
      p
        .clone()
        .addScaledVector(
          camera.getWorldDirection(new V()),
          drag.depth * height * ((i + 1) / drag.samples.length) ** 1.6,
        ),
    )
  }
  function update(pt) {
    const d = drag
    d.current = pt
    d.travel = Math.max(d.travel, pt.distanceTo(d.pt))
    if (d.kind === 'graft') {
      const socket = space.pick(d.hosts, pt, 19)
      d.socket = socket
      d.origin = socket?.base ?? space.unproject(pt, d.hit.base)
      $('pencilHint').textContent = socket
        ? 'Release to attach · ' + (socket.axis.owner ? 'Branch ' + socket.axis.owner : 'Trunk')
        : 'Move over wood to attach'
      paint()
      return
    }
    const world = space.unproject(pt, d.hit?.base ?? d.origin)
    if (d.kind === 'shape') {
      const delta = world
        .sub(d.start)
        .divideScalar(height)
        .addScaledVector(camera.getWorldDirection(new V()), d.depth)
      d.edited = bend(selected(), Math.max(0.15, d.hit.t), delta)
    } else if (!d.samples.length || d.samples.at(-1).distanceTo(world) > height * 0.002) {
      if (d.kind === 'trunk') world.y = Math.max(height * 0.001, world.y)
      d.samples.push(world)
      if (d.samples.length > 512) d.samples = d.samples.filter((_, i) => i % 2 === 0)
    }
    paint()
  }
  function move(e) {
    if (!active || !e.isPrimary) return
    const pt = point(canvas, e)
    if (drag && e.pointerId === drag.pointer) {
      e.stopImmediatePropagation()
      update(pt)
    } else if (!drag && !blank && !e.buttons && !busy()) {
      hover = pick(pt, e.pointerType === 'touch')
      if (hover && !shape) {
        const origin = hover.base
        hover.preview = [origin, ...sprout({ pt, origin, hit: hover, depth: 0 })].map((p) =>
          space.project(p),
        )
      }
      canvas.classList.toggle('pencilOrbit', !hover)
      canvas.classList.toggle('pencilShape', !!hover && shape)
      paint()
    }
  }
  function release() {
    const pointer = drag.pointer
    drag = null
    if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
    controls.enabled = true
  }
  function cancel() {
    if (drag) {
      release()
      sync()
    }
  }
  function sprout(d) {
    // The mouse side of the stem chooses the side of the new shoot. Keep a
    // small depth component so repeated clicks also have a useful side view.
    const side =
      Math.abs(d.pt.x - d.hit.x) > 1
        ? Math.sign(d.pt.x - d.hit.x)
        : Math.sign(d.hit.x - space.project(new V()).x) || 1
    const scale = (d.hit.axis.grid === 0 ? 0.27 : 0.16) * height
    const right = new V(1, 0, 0).applyQuaternion(camera.quaternion)
    const depth = camera.getWorldDirection(new V())
    const phase = nextId(sketch) * 2.39996
    return [0.18, 0.4, 0.66, 0.85, 1].map((t) =>
      d.origin
        .clone()
        .addScaledVector(right, side * scale * t * (1 + 0.07 * Math.cos(t * 5 + phase)))
        .addScaledVector(depth, scale * t * 0.52 * Math.sin(phase) + height * d.depth * t * t)
        .add(new V(0, scale * t * (0.32 + 0.57 * t + 0.18 * Math.cos(phase)), 0)),
    )
  }
  function up(e) {
    if (!drag || e.pointerId !== drag.pointer) return
    e.stopImmediatePropagation()
    update(point(canvas, e))
    const d = drag
    const path = d.kind === 'add' && d.travel < 6 ? sprout(d) : expanded()
    release()
    if (d.kind === 'graft') {
      if (d.socket && d.travel > 3) {
        const { axis, t } = d.socket
        const [stem, ...descendants] = d.family
        const moved = { ...stem, parent: axis.owner, path: axis.path, t: round(t) }
        save({ ...sketch, branches: [...d.remaining, moved, ...descendants] }, id)
      } else sync()
      return
    }
    if (d.kind === 'shape') {
      if (d.travel > 2 || d.depth) change(d.edited)
      else sync()
      return
    }
    const points = simplify([d.origin, ...path], height)
    if (d.kind === 'trunk') {
      if (d.travel < 5 || !points.some((v) => v[1] > 0.025) || points[0][1] <= 0) {
        notify('Drag upwards to draw the trunk.')
        sync()
        return
      }
      save({ trunk: { ...trunkBrush, points }, branches: [] }, 0)
      return
    }
    const { axis, t } = d.hit
    const branch = {
      id: nextId(sketch),
      parent: axis.owner,
      path: axis.path,
      t: round(t),
      points,
      ...brush,
    }
    save({ ...sketch, branches: [...sketch.branches, branch] }, branch.id)
  }
  canvas.addEventListener('pointerdown', down, true)
  canvas.addEventListener('pointermove', move, true)
  canvas.addEventListener('pointerup', up, true)
  for (const event of ['pointercancel', 'lostpointercapture'])
    canvas.addEventListener(
      event,
      (e) => {
        if (e.pointerId === drag?.pointer) cancel()
      },
      true,
    )
  canvas.addEventListener('pointerleave', () => {
    if (!drag && hover) {
      hover = null
      paint()
    }
  })
  window.addEventListener('blur', cancel)
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!drag) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (drag.kind === 'graft') return
      drag.depth = clamp(drag.depth + Math.sign(e.deltaY) * 0.035, -1.2, 1.2)
      update(drag.current ?? drag.pt)
      $('pencilHint').textContent =
        'Depth ' + (drag.depth > 0 ? '+' : '') + (drag.depth * height).toFixed(2) + ' m'
    },
    { capture: true, passive: false },
  )
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        e.repeat ||
        e.altKey ||
        !$('exportMenu').hidden ||
        document.querySelector('dialog[open]') ||
        document.body.inert
      )
        return
      const key = e.key.toLowerCase()
      if (e.target.matches('input:not([type="range"]),select,textarea,[contenteditable]')) return
      if (e.metaKey || e.ctrlKey) {
        if (!active || key !== 'z') return
        if (drag) cancel()
        else if (blank) ground()
        else $(e.shiftKey ? 'redo' : 'undo').click()
      } else if (active && blank && key === 'f') {
        return e.stopImmediatePropagation()
      } else if (key === 'b') {
        if (active) mode(false)
        else start()
      } else if (!active) return
      else if (key === 'escape') {
        if (drag) cancel()
        else if (blank) ground()
        else done()
      } else if (drag) return
      else if (key === 'v') mode(true)
      else if (key === 'x') toggleWood()
      else if (key === 'delete') cut()
      else return
      e.stopImmediatePropagation()
      e.preventDefault()
    },
    true,
  )
  return {
    get active() {
      return active
    },
    get blank() {
      return blank
    },
    get wood() {
      return wood
    },
    start,
    done,
    refresh,
    history: () => panel.history(blank),
  }
}
