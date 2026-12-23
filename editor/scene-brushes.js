import {
  brushSamples,
  sculpt,
  erode,
  applySamples,
  randomStream,
  layers,
  plantStroke,
  plantedRecipe,
  resizeTerrain,
  followTerrain,
  treeSite,
  sampleStep,
  clamp,
} from './scene-terrain.js'
import { rootSiteSettings } from '../src/root-site.js'
import { grassAssets, grassStroke } from './grass-cover.js'
import { grassPresets } from '../src/ground.js'
import { rules } from '../src/rules.js'
import { tones } from './scene-landscape.js'
import { chunks, chunkDimensions, containsGround, joinTerrain } from './scene-chunks.js'
import { packForBudget, sceneByteLimit } from './scene-document.js'

const $ = (id) => document.getElementById(id)
const fields = {
  radius: ['Size (m)', 8, 0.5, 128],
  density: ['Trees per dab', 10, 1, 100],
  spacing: ['Spacing (m)', 3, 0.1, 100],
  yaw: ['Yaw ±°', 180, 0, 180],
  minScale: ['Min scale', 0.8, 0.01, 100],
  maxScale: ['Max scale', 1.2, 0.01, 100],
  minHeight: ['Min height (m)', -4096, -4096, 4096],
  maxHeight: ['Max height (m)', 4096, -4096, 4096],
  minSlope: ['Min slope °', 0, 0, 90],
  maxSlope: ['Max slope °', 45, 0, 90],
}
function field(parent, name, value, min, max) {
  const label = document.createElement('label'),
    input = document.createElement('input')
  Object.assign(input, { type: 'number', value, min, max, step: 'any' })
  label.append(name, input)
  parent.append(label)
  return input
}
const read = (el) => clamp(+el.value, +el.min, +el.max)
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]
export function brushes({
  current,
  selected,
  project,
  id,
  run,
  notify,
  land,
  invalidate,
  activate,
  boxes,
  previewGrass,
  hanging,
}) {
  let tool, stroke, stamp, chosen, displayed
  const list = $('brushList')
  for (const [id, label] of grassAssets) $('grassAsset').add(new Option(label, id))
  // Big tussocks need far fewer plants than a lawn to cover the same ground.
  $('grassAsset').onchange = () => {
    const name = $('grassAsset').value
    const p = grassPresets[name] ?? rules({ species: name, detail: 'closeup' })
    const width = p.species ? p.height * p.spread : p.height * 0.79
    $('grassDensity').value = clamp(0.85 / (width * width), 0.3, 30)
    sliders()
  }
  const units = {
    terrainRadius: (v) => `${v < 10 ? +v.toFixed(1) : Math.round(v)} m`,
    terrainStrength: (v) => `${Math.round(v * 100)}%`,
    terrainFalloff: (v) => `${Math.round(v * 50)}%`,
    grassDensity: (v) => `${v < 10 ? +v.toFixed(1) : Math.round(v)} / m²`,
    grassScale: (v) => `${Math.round(v * 100)}%`,
  }
  for (const key of Object.keys(units)) {
    const output = document.createElement('output')
    $(key).after(output)
    $(key).addEventListener('input', sliders)
  }
  function sliders() {
    for (const [key, show] of Object.entries(units)) $(key).nextElementSibling.value = show(+$(key).value)
  }
  sliders()
  function hints() {
    $('brushSeed').disabled = $('brushRandom').value === 'random'
    $('brushHint').textContent =
      ($('brushMode').value === 'normal'
        ? 'Independent recipes and draws. Use for hero trees.'
        : 'Shared prefab and batched draws.') +
      ' Variants: 0 keeps the prefab seed, 1–16 grow a reusable pool.'
  }
  $('brushRandom').onchange = $('brushMode').onchange = hints
  const inputs = Object.fromEntries(
    Object.entries(fields).map(([key, args]) => [
      key,
      field($(['radius', 'density', 'spacing'].includes(key) ? 'brushFields' : 'brushMore'), ...args),
    ]),
  )
  $('brushLayer').add(new Option('Any', -1))
  const swatches = $('layerSwatches')
  function showLayer() {
    for (const swatch of swatches.children)
      swatch.ariaPressed = String(swatch.value === $('terrainLayer').value)
  }
  $('terrainLayer').onchange = showLayer
  layers.forEach((name, i) => {
    const swatch = Object.assign(document.createElement('button'), { type: 'button', value: i, textContent: name })
    swatch.style.setProperty('--soil', '#' + tones[i].getHexString())
    swatch.onclick = () => {
      $('terrainLayer').value = i
      showLayer()
      if (tool !== 'paint') choose('paint')
    }
    swatches.append(swatch)
    $('terrainLayer').add(new Option(name, i))
    $('brushLayer').add(new Option(name, i))
  })
  function edit() {
    const scene = current()
    displayed = scene.brushes.find((b) => b.id === list.value)
    chosen = displayed?.id
    $('brushEditor').hidden = !displayed
    list.parentElement.hidden = !scene.brushes.length
    $('plantHint').hidden = !!scene.brushes.length
    if (!displayed) return
    $('brushName').value = displayed.name
    $('brushLayer').value = displayed.layer
    $('brushMode').value = displayed.mode ?? 'instance'
    $('brushRandom').value = displayed.seed == null ? 'random' : 'fixed'
    $('brushSeed').value = displayed.seed ?? 42
    $('brushVariants').value = displayed.variants ?? 0
    $('brushFrom').value = displayed.from ?? '#ffe493'
    $('brushTo').value = displayed.to ?? '#96dfea'
    $('brushMix').value = displayed.mix ?? 0
    hints()
    for (const [key, input] of Object.entries(inputs)) input.value = displayed[key]
    $('brushWeights').replaceChildren()
    for (const { prefab, weight } of displayed.palette) {
      const p = scene.prefabs.find((p) => p.id === prefab)
      field($('brushWeights'), p.name ?? p.recipe.species, weight, 1, 100)
    }
  }
  function brush() {
    if (!displayed) return
    const b = {
      ...displayed,
      name: $('brushName').value.trim() || displayed.name,
      layer: +$('brushLayer').value,
      mode: $('brushMode').value,
      seed: $('brushRandom').value === 'fixed' ? Math.round(read($('brushSeed'))) : null,
      variants: Math.round(read($('brushVariants'))),
      from: $('brushFrom').value,
      to: $('brushTo').value,
      mix: read($('brushMix')),
    }
    for (const [key, input] of Object.entries(inputs)) b[key] = read(input)
    b.density = Math.round(b.density)
    for (const key of ['Height', 'Slope', 'Scale'])
      b['max' + key] = Math.max(b['min' + key], b['max' + key])
    const weights = $('brushWeights').querySelectorAll('input')
    b.palette = b.palette.map((p, i) => ({ ...p, weight: read(weights[i]) }))
    return b
  }
  list.onchange = edit
  $('saveBrush').onclick = () => run({ brushes: [[displayed, brush()]] })
  $('deleteBrush').onclick = () => run({ brushes: [[displayed, null]] })
  $('newBrush').onclick = () => {
    const scene = current()
    if (scene.brushes.length >= 128) return notify('Maximum 128 brushes.')
    const sources = project.selected().filter((p) => p.recipe)
    if (!sources.length) return notify('Select trees in Project or Hierarchy first.')
    if (sources.length > 512) return notify('Choose up to 512 trees.')
    const change = project.resolve(sources)
    if (!change) return
    chosen = id()
    const b = {
      id: chosen,
      name: 'Planting ' + (scene.brushes.length + 1),
      layer: -1,
      palette: change.items.map((p) => ({ prefab: p.id, weight: 1 })),
    }
    for (const [key, [, value]] of Object.entries(fields)) b[key] = value
    run({ prefabs: change.prefabs, brushes: [[null, b]] })
    choose('plant')
  }
  const chunk = $('landChunk')
  chunk.onchange = () => { $('landRemove').disabled = chunk.value === '0,0' }
  function changeTerrain(action) {
    const scene = current(), t = scene.terrain
    const size = read($('landSize')), resolution = +$('landResolution').value
    const dimensions = chunkDimensions(t)
    try {
      let next, focus
      if (action === 'resize') next = resizeTerrain(t, size, resolution)
      else if (action === 'join') {
        if (size !== dimensions.size || resolution !== dimensions.resolution)
          return notify('Resample terrain first to apply the new dimensions.')
        const edge = $('landEdge').value.split(',').map(Number)
        focus = chunk.value.split(',').map((v,i) => +v + edge[i])
        if (chunks(t).some(c => c.join() === focus.join())) return notify('That edge is already joined.')
        next = joinTerrain(t, [...chunks(t),focus])
      } else {
        next = joinTerrain(t, chunks(t).filter(c => c.join() !== chunk.value))
        if ([...scene.entities, ...scene.objects].some(
          ({ position: [x, , z] }) => containsGround(t, x, z) && !containsGround(next, x, z),
        ))
          return notify('Move or remove objects on that chunk first.')
      }
      if (new Blob([JSON.stringify(packForBudget({...scene,terrain:next}))]).size > sceneByteLimit)
        return notify('Terrain exceeds the scene save limit. Reduce samples.')
      run({settings:{terrain:[t,next]},entities:followTerrain(scene,next)})
      if (focus) chunk.value = focus.join()
      chunk.onchange()
    } catch (error) {
      notify(error.message)
    }
  }
  $('landResize').onclick = () => changeTerrain('resize')
  $('landJoin').onclick = () => changeTerrain('join')
  $('landRemove').onclick = () => changeTerrain('remove')
  $('liveRoots').onchange = () =>
    run({ settings: { liveRoots: [current().liveRoots, $('liveRoots').checked] } })
  function bake(clear) {
    const scene = current(),
      items = selected(),
      props = boxes()
    const prefabs = new Map(scene.prefabs.map((p) => [p.id, p.recipe]))
    const changes = []
    const bytes = (value) => new Blob([JSON.stringify(value)]).size
    let remaining = clear ? Infinity : sceneByteLimit - bytes(packForBudget(scene))
    for (const e of items.length ? items : scene.entities) {
      const recipe = prefabs.get(e.prefab) && plantedRecipe(e, prefabs.get(e.prefab))
      if (!recipe || (clear && !e.rootBake)) continue
      const after = { ...e }
      if (clear) delete after.rootBake
      else {
        if (changes.length === 64) return notify('Select up to 64 trees per root bake.')
        after.rootBake = rootSiteSettings(treeSite(scene.terrain, e, recipe, props, true).rootSite)
        remaining -= bytes(after) - bytes(e)
        if (remaining < 0) return notify('Root bake exceeds the scene save limit. Select fewer trees.')
      }
      changes.push([e, after])
    }
    if (!changes.length) return notify('No matching trees.')
    run({ entities: changes })
  }
  $('rootBake').onclick = () => bake(false)
  $('rootClear').onclick = () => bake(true)
  $('terrainStamp').onchange = async (event) => {
    stamp = null
    const file = event.target.files[0]
    if (!file) return
    try {
      const bitmap = await createImageBitmap(file, { resizeWidth: 256, resizeHeight: 256 })
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 256
      const ctx = canvas.getContext('2d')
      ctx.drawImage(bitmap, 0, 0)
      bitmap.close()
      const data = ctx.getImageData(0, 0, 256, 256).data
      stamp = (x, z) => data[4 * (Math.floor((x + 1) * 128) + 256 * Math.floor((z + 1) * 128))] / 255
    } catch {
      notify('Cannot read height stamp.')
    }
  }
  const buttons = document.querySelectorAll('#brushPanel [data-brush]')
  const panel = $('brushPanel')
  const modes = document.querySelectorAll('#sceneTools [data-mode]')
  const titles = { shape: 'Shape the land', ground: 'Paint the ground', grass: 'Grass', trees: 'Plant trees', hanging: 'Hanging plants' }
  const starts = { shape: 'raise', ground: 'paint', grass: 'grass', trees: 'plant', hanging: 'hang' }
  const modeOf = (brush) =>
    ({ paint: 'ground', grass: 'grass', mow: 'grass', plant: 'trees', erase: 'trees', hang: 'hanging', trim: 'hanging' })[brush] ?? 'shape'
  let mode
  const onSurface = () => tool === 'hang' || tool === 'trim'
  function show(next) {
    mode = next
    panel.hidden = !mode
    for (const button of modes) button.ariaPressed = String(button.dataset.mode === mode)
    if (!mode) return
    $('brushTitle').textContent = titles[mode]
    for (const part of panel.querySelectorAll('[data-section]')) part.hidden = part.dataset.section !== mode
    $('brushCommon').hidden = mode === 'trees' || mode === 'hanging'
    $('grassCount').hidden = mode !== 'grass'
  }
  for (const button of modes)
    button.onclick = () => {
      if (mode === button.dataset.mode) return close()
      // Planting needs a brush first. The panel explains how to make one.
      if (button.dataset.mode === 'trees' && project.picked().some((p) => p.recipe))
        return $('newBrush').onclick()
      const ready = button.dataset.mode !== 'trees' || displayed
      choose(ready ? starts[button.dataset.mode] : null)
      show(button.dataset.mode)
    }
  function close() {
    choose(null)
    show(null)
  }
  $('brushClose').onclick = close
  function choose(next) {
    finish(false)
    if (onSurface()) hanging().hide()
    tool = next
    if (tool) show(modeOf(tool))
    if (onSurface()) hanging().open()
    $('grassTools').hidden = tool === 'mow'
    $('terrainStrength').parentElement.hidden = tool === 'grass' || tool === 'mow'
    $('terrainFalloff').parentElement.hidden = tool === 'mow'
    $('terrainHint').textContent = !tool ? 'Choose a brush, then drag on the ground.' :
      `Drag to ${{raise:'raise the ground',lower:'lower the ground',smooth:'smooth',flatten:'flatten',noise:'add bumps',stamp:'stamp',thermal:'crumble slopes',hydraulic:'wear with rain',paint:'paint the ground',grass:'paint grass',mow:'erase grass',plant:'plant trees',erase:'remove trees',hang:'grow plants on any surface',trim:'remove hanging plants'}[tool]} · [ and ] change the size · Right-drag to look around · Esc to finish`
    for (const btn of buttons) btn.ariaPressed = String(btn.dataset.brush === tool)
    for (const [control, mode] of [
      ['terrainHeight', 'flatten'],
      ['terrainStamp', 'stamp'],
    ])
      $(control).parentElement.hidden = tool !== mode
    showLayer()
    if (land()) land().cursor.value.z = -1
    activate(tool)
  }
  for (const btn of buttons)
    btn.onclick = () => choose(btn.dataset.brush)
  function refresh() {
    const scene = current(),
      t = chunkDimensions(scene.terrain)
    const cells=chunks(scene.terrain), previous=chunk.value
    chunk.replaceChildren(...cells.map(c=>new Option(c.map(v=>+(v*t.size).toFixed(3)).join(', ')+' m',c.join())))
    if (cells.some(c=>c.join()===previous)) chunk.value=previous
    chunk.onchange()
    $('landSummary').textContent = `${cells.length} ${cells.length===1?'chunk':'chunks'} · ${t.size} m per side. Resampling affects all joined chunks.`
    $('landSize').value = t.size
    $('grassCount').textContent = `${scene.grass.count.toLocaleString()} plants · paint as much as you like`
    const options = new Set([65, 129, 257, 513, t.resolution])
    $('landResolution').replaceChildren(...Array.from(options, (n) => new Option(`${n} × ${n}`, n)))
    $('landResolution').value = t.resolution
    $('liveRoots').checked = scene.liveRoots
    const items = selected()
    const count = (items.length ? items : scene.entities).filter((e) => e.rootBake).length
    $('rootStatus').textContent =
      `${items.length ? 'Selection' : 'All trees'} · ${count} frozen. Live fitting uses terrain and prop bounds for up to 32 unique sites. Bake a selection to lock its fit.`
    $('rootClear').disabled = !count
    list.replaceChildren(...scene.brushes.map((b) => {
      const option = new Option(b.name, b.id)
      option.translate = false
      return option
    }))
    if (scene.brushes.some((b) => b.id === chosen)) list.value = chosen
    if (!displayed || displayed !== scene.brushes.find((b) => b.id === list.value)) edit()
    if (!displayed && tool === 'plant') choose(null)
  }
  function radius() {
    return (tool === 'plant' || tool === 'erase') && displayed
      ? read(inputs.radius)
      : read($('terrainRadius'))
  }
  function start(p) {
    if (!p) return
    if (onSurface()) return hanging().start(tool, p)
    if (tool === 'stamp' && !stamp) return notify('Choose a height stamp first.')
    const t = current().terrain
    const planting = tool === 'plant' || tool === 'erase'
    const cover = tool === 'grass' || tool === 'mow'
    const r = radius()
    if (!planting && !cover && r < sampleStep(t) * 0.72)
      return notify('Increase radius to at least ' + Math.ceil(sampleStep(t) * 0.72) + ' m.')
    stroke = {
      tool,
      radius: r,
      points: [],
      rng: randomStream(seed()),
      changes: new Map(),
      terrain: planting || cover ? null : { ...t, heights: t.heights.slice(), weights: t.weights.slice() },
      grass: cover ? current().grass : null,
      asset: $('grassAsset').value,
      density: read($('grassDensity')),
      scale: read($('grassScale')),
      seed: Math.round(read($('grassSeed'))),
      erase: tool === 'mow',
      strength: read($('terrainStrength')) * (tool === 'raise' || tool === 'lower' ? 2 : 1),
      layer: +$('terrainLayer').value,
      height: read($('terrainHeight')),
      falloff: read($('terrainFalloff')),
      stamp,
      brush: brush(),
    }
    move(p)
  }
  function move(p) {
    if (onSurface()) return hanging().move(p, tool)
    land().cursor.value.set(p?.x ?? 0, p?.z ?? 0, p ? radius() : -1)
    invalidate()
    if (!stroke) return
    if (!p) {
      // Keep the accumulated patch but break the sculpt interpolation path.
      if (stroke.terrain || stroke.grass) stroke.points.length = 0
      return
    }
    const { points, terrain: t, radius: r, rng, changes } = stroke
    const last = points.at(-1)
    const distance = last ? Math.hypot(last.x - p.x, last.z - p.z) : 0
    if (last && distance < r * 0.2) return
    if (stroke.grass) {
      const steps = Math.max(1, Math.ceil(distance / (r * .4)))
      if (steps > 2048) return
      const dabs = Array.from({length:steps}, (_,i)=>i===steps-1?p:last.clone().lerp(p,(i+1)/steps))
      try {
        const result = grassStroke({terrain:current().terrain, grass:stroke.grass},dabs,stroke)
        if (result !== stroke.grass) {
          stroke.grass = result
          previewGrass(result)
        }
        points[0] = p
      } catch (error) {
        finish(false)
        notify(error.message)
      }
      return
    }
    if (!t) return points.push(p)
    const erosion = tool === 'thermal' || tool === 'hydraulic'
    const steps = erosion || tool === 'stamp' ? 1 : Math.max(1, Math.ceil(distance / (r * 0.4)))
    const dirty = new Set()
    for (let step = 1; step <= steps; step++) {
      const point = step === steps ? p : last.clone().lerp(p, step / steps)
      const samples = brushSamples(t, point.x, point.z, r, stroke.falloff)
      const patch = erosion
        ? erode(t, samples, stroke, clamp(Math.floor(400000 / samples.length), 2, 16))
        : sculpt(t, samples, stroke, rng)
      applySamples(t, patch)
      for (const [i, v] of patch) {
        changes.set(i, v)
        dirty.add(i)
      }
    }
    points[0] = p
    land().update(t, dirty)
  }
  function finish(commit) {
    if (onSurface()) hanging().finish(commit)
    if (!stroke) return
    const { terrain: t, changes, points, radius: r, brush: b, grass } = stroke
    stroke = null
    const scene = current(),
      old = scene.terrain
    if (!commit) {
      if (t) land().update(old, changes.keys())
      if (grass) previewGrass(scene.grass)
      invalidate()
      return
    }
    if (grass) {
      if (grass === scene.grass) return
      if (new Blob([JSON.stringify(packForBudget({...scene,grass}))]).size > sceneByteLimit) {
        previewGrass(scene.grass)
        return notify('Stroke exceeds the scene save limit. Reduce density or erase some cover.')
      }
      run({settings:{grass:[scene.grass,grass]}})
    } else if (tool === 'plant') {
      const trees = plantStroke(old, scene.entities, b, points, b.seed ?? seed(), id, scene.prefabs)
      if (!trees.length) return notify('No space matches the brush filters.')
      if (
        new Blob([JSON.stringify(packForBudget({ ...scene, entities: scene.entities.concat(trees) }))])
          .size > sceneByteLimit
      )
        return notify('Stroke exceeds the scene save limit. Reduce variants or use instances.')
      run({ entities: trees.map((e) => [null, e]) })
    } else if (tool === 'erase') {
      const ids = new Set(scene.prefabs.filter((p) => p.recipe).map((p) => p.id))
      run({
        entities: scene.entities
          .filter(
            (e) =>
              !e.hidden &&
              ids.has(e.prefab) &&
              points.some((p) => Math.hypot(e.position[0] - p.x, e.position[2] - p.z) < r),
          )
          .map((e) => [e, null]),
      })
    } else if (changes.size) {
      const before = new Map(),
        n = layers.length
      for (const i of changes.keys())
        before.set(i, tool === 'paint' ? old.weights.slice(i * n, i * n + n) : old.heights[i])
      run({ terrain: [before, changes], entities: tool === 'paint' ? [] : followTerrain(scene, t) })
    }
  }
  return {
    refresh,
    show,
    choose,
    close,
    get onSurface() {
      return onSurface()
    },
    get mode() {
      return mode
    },
    resize(factor) {
      if (onSurface()) return hanging().resize(factor)
      const planting = tool === 'plant' || tool === 'erase'
      const input = planting && displayed ? inputs.radius : $('terrainRadius')
      input.value = clamp(+input.value * factor, +input.min, +input.max)
      sliders()
      const cursor = land().cursor.value
      if (cursor.z >= 0) cursor.z = radius()
      invalidate()
    },
    start,
    move,
    finish,
    cancel: close,
    get tool() {
      return tool
    },
  }
}
