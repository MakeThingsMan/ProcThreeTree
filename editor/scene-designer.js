import * as T from 'three'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { assetCatalog } from '../src/catalog.js'
import { sourceText } from './locales/index.js'
import { assembleForest, forestAtlasOptions, needsForestAtlas } from '../src/forest/render.js'
import { bakeTreeLevels, modelCache } from './forest/cache.js'
import { levelForest } from './scene-levels.js'
import { sceneProject, assetName, prefabMime } from './scene-project.js'
import { placementPreview } from './scene-placement.js'
import { modelInstances } from './scene-models.js'
import { landscape } from './scene-landscape.js'
import { brushes } from './scene-brushes.js'
import { treeSite, plantedRecipe, terrainSample } from './scene-terrain.js'
import { grassLayer } from './scene-grass.js'
import { chunks, chunkDimensions } from './scene-chunks.js'
import { newScene, readScene, packScene, sceneByteLimit, sceneHistory, selectEntities } from './scene-document.js'
import { sceneComponents } from './scene-components.js'
import { placeGenerated } from './scene-props.js'
import { createRuntime } from './scene-blueprints-runtime.js'
import { materialRecipe } from './scene-materials.js'
import { recoverScene, rememberScene } from './scene-recovery.js'
import { svg } from './icons.js'
import { flyCamera } from './scene-fly.js'
import { breeze } from './scene-wind.js'
import { sceneDocks, transformInspector, viewCompass } from './scene-workspace.js'
import './scene-designer.css'

const $ = (id) => document.getElementById(id)
const trees = assetCatalog.filter((item) => item.isTree)
const assetByName = new Map(trees.map((item) => [item.name, item]))
const id = () => 'id-' + Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('-')
const delta = (before, after) => [before, after]
const matches = (name, query) => name.toLowerCase().includes(query.trim().toLowerCase())
const button = (label) => Object.assign(document.createElement('button'), { type: 'button', textContent: label })
const setTransform = (object, entity) => {
  object.position.fromArray(entity.position)
  object.rotation.set(...entity.rotation)
  object.scale.fromArray(entity.scale)
}

export function sceneDesigner({ renderer, camera, controls, invalidate, notify, historyChanged, editRecipe, restoreRecipe }) {
  const canvas = renderer.domElement
  const world = new T.Scene()
  const patches = new T.Group()
  patches.name = 'Grass'
  const cover = grassLayer(patches)
  world.background = new T.Color(0xb6cfe2)
  world.fog = new T.FogExp2(0xb6cfe2, .003)
  const ambient = new T.HemisphereLight(0xf2f7ff, 0x647755, 2.15)
  const sun = new T.DirectionalLight(0xfff3d7, 2.9)
  sun.position.set(-40, 85, 30)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = .05
  sun.shadow.bias = -.0003
  const compass = viewCompass(camera, controls, invalidate)
  sceneDocks()
  let hand = false, local = false
  const fly = flyCamera({ camera, controls, canvas, invalidate, active: () => active && (!authoring || controls.enabled) })
  const models = modelInstances(world)
  const inspect = transformInspector((prop, axis, value) => {
    changeItems(entities().map((e) => delta(e, { ...e, [prop]: e[prop].with(axis, value) })))
  })
  function light({ sun: intensity, azimuth, shadows, sky }) {
    $('sceneSun').value = intensity
    $('sceneAzimuth').value = azimuth
    $('sceneSky').value = sky
    $('sceneShadow').checked = shadows
    const angle = T.MathUtils.degToRad(azimuth)
    sun.intensity = intensity
    ambient.intensity = sky
    sun.position.set(50 * Math.sin(angle), 85, 50 * Math.cos(angle))
    sun.castShadow = shadows
    renderer.shadowMap.needsUpdate = true
    invalidate()
  }
  const environment = () => ({ sun: +$('sceneSun').value, azimuth: +$('sceneAzimuth').value,
    sky: +$('sceneSky').value, shadows: $('sceneShadow').checked })
  for (const key of ['sceneSun', 'sceneAzimuth', 'sceneShadow', 'sceneSky']) {
    $(key).oninput = () => light(environment())
    $(key).onchange = () => history.run({ environment: delta(scene.environment, environment()) })
  }
  const pivot = new T.Object3D()
  const gizmo = new TransformControls(camera, canvas)
  gizmo.setSize(0.95)
  world.add(ambient, sun, pivot, gizmo.getHelper())
  const cache = modelCache()
  let scene = newScene(), selected = new Set(), active = false, edit = null, land, forest,
    revision = 0, snapshot, recovery = true, savedCamera, gesture, preview, lastPlan, lastModels, lastAtlases
  let modelByEntity = new Map()
  let rootSelected = true
  let authoring, runtime, paused = false, seconds = 0, pendingBuild, buildError
  const allItems = () => [...scene.entities,...scene.objects]
  const editable = () => active && !authoring && !components.play.previewing()
  const collapsed = new Set()
  const previews = new Map()
  const markers = new T.Group()
  world.add(markers)
  gizmo.enabled = false
  const markerGeometry = new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1))
  const markerMaterial = new T.LineBasicMaterial({ color: 0xffab4c, depthTest: false })
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  const ghost = placementPreview({
    world, camera, cache, catalog: assetByName, invalidate,
    options: (recipe) => components.play.options()(recipe),
  })
  let dragChoice, clickChoice
  const commands = sceneHistory((update, command) => {
    stopPlacing()
    const previous = scene.environment
    // Hanging plants finish growing while the next stroke is already under way.
    if (!painter.onSurface) painter.finish(false)
    scene = update(scene)
    if (command.settings?.terrain) terrain()
    if (command.terrain) land.update(scene.terrain,command.terrain[0].keys())
    if (command.terrain || command.settings?.grass || command.settings?.quality)
      cover.update(scene, command.terrain?.[0].keys())
    if (scene.environment !== previous) {
      light(scene.environment)
      components.lights.refresh()
      persist()
      historyChanged()
      return
    }
    const present = new Set(allItems().map((e) => e.id))
    ghost.finish(present)
    selected = new Set([...selected].filter((id) => present.has(id)))
    if (command.models) models.retain(scene.models)
    if (active) project.changed(command)
    persist()
    if (active && !command.models && !command.entities?.length && !command.prefabs?.length &&
        !command.terrain && !['quality','materials','terrain','liveRoots'].some(k => command.settings?.[k]))
      refreshSelection()
    else refresh()
  })
  const history = {
    run(command) {
      if (authoring) return
      if (
        scene.cameraId &&
        command.objects?.some(([before, after]) => before?.id === scene.cameraId && !after)
      )
        command.settings = { ...command.settings, cameraId: [scene.cameraId, null] }
      commands.run(command)
    },
    undo: () => !authoring && commands.undo(),
    redo: () => !authoring && commands.redo(),
    clear: commands.clear,
    get canUndo() {
      return !authoring && commands.canUndo
    },
    get canRedo() {
      return !authoring && commands.canRedo
    },
  }
  function changeItems(changes) {
    const groups = { entities: [], objects: [] }
    for (const pair of changes) groups[(pair[0] ?? pair[1]).kind ? 'objects' : 'entities'].push(pair)
    history.run(groups)
  }
  const project = sceneProject({
    trees, current: () => scene, history, notify, id, models, place, select, editable,
    picking() {
      stopPlacing()
      refreshSelection(false)
      if (armed().length) nextChoice()
    },
    dragging(source, transfer) {
      stopPlacing()
      if (source && editable()) {
        dragChoice = { source, scale: 1, yaw: 0 }
        prepare(dragChoice, transfer)
      }
    },
    selection: () => entities().filter(e=>e.prefab),
  })
  function boxes() {
    // Roots stop at walls and rocks, not at a curtain of leaves.
    const props = new Set(scene.prefabs.filter(p => p.model && !p.hanging).map(p => p.id))
    return scene.entities.filter(e => !e.hidden && props.has(e.prefab)).map(bounds)
  }
  const painter = brushes({current:()=>scene, selected:entities, project, id, run:history.run, notify,
    previewGrass(grass) {
      cover.update({...scene,grass})
      invalidate()
    },
    hanging: () => components.vines,
    land:()=>land, invalidate, boxes, activate(tool) {
      stopPlacing()
      if (!tool) return transformMode('translate')
      $('sceneHint').textContent = sourceText($('terrainHint'))
      hand = false
      controls.mouseButtons.LEFT = null
      canvas.style.cursor = 'crosshair'
      gizmo.enabled = false
      gizmo.detach()
      for (const btn of $('sceneTools').querySelectorAll('[data-transform]')) btn.ariaPressed = 'false'
      invalidate()
    }})
  const components = sceneComponents({
    placeProp: (batch) => placeGenerated({ models, current: () => scene, editable, run: history.run, id, select, notify }, batch),
    world,
    renderer,
    camera,
    controls,
    canvas,
    id,
    notify,
    invalidate,
    sun,
    ambient,
    bounds,
    frame,
    select,
    editable,
    selected: entities,
    sceneSelected: () => rootSelected,
    current: () => scene,
    run: history.run,
    playing: () => !!authoring,
    ground(e) {
      point(e)
      return hitGround()
    },
    terrain: () => land?.group,
    forest: () => forest,
    treeRecipe(entity) {
      const { models, instances } = plan(true)
      return models[instances.find((item) => item.id === entity.id).model]
    },
    bakeTreeLevels(progress, signal) {
      return bakeTreeLevels(plan(true).models, scene.quality, progress, signal)
    },
    props: () => models.group,
    propWind: (...args) => models.updateWind(...args),
    landHit: (line) => {
      ray.ray.copy(line)
      return land.hit(ray)
    },
    paint: (tool) => painter.choose(tool),
    modelFor: prefab => models.forPrefab(scene, prefab),
    start,
    stop,
    paused: () => paused,
    pause(value) {
      paused = value
      invalidate()
    },
    pack: () => packScene(scene),
    sceneByteLimit,
    async ready() {
      let task
      do {
        task = pendingBuild
        await task
      } while (task !== pendingBuild)
      if (buildError) throw buildError
      if (!active || preview || gesture) throw Error('Finish editing before baking or exporting.')
    },
  })
  function start() {
    if (!active || authoring) return
    stopPlacing()
    ghost.finish()
    release({}, false)
    endPreview(false)
    painter.cancel()
    project.close()
    const copy = structuredClone(scene)
    runtime = createRuntime(copy)
    authoring = { scene, position: camera.position.clone(), target: controls.target.clone() }
    scene = copy
    seconds = 0
    paused = false
    gizmo.detach()
    gizmo.enabled = false
    controls.enabled = !scene.objects.some((o) => o.id === scene.cameraId && !o.hidden)
    document.body.classList.add('scenePlaying')
    for (const key of ['sceneAssets', 'sceneInspector', 'sceneHierarchy']) $(key).inert = true
    refresh()
  }
  function stop() {
    if (!authoring) return
    runtime.dispose()
    runtime = null
    scene = authoring.scene
    controls.enabled = true
    camera.position.copy(authoring.position)
    controls.target.copy(authoring.target)
    controls.update()
    authoring = null
    paused = false
    seconds = 0
    document.body.classList.remove('scenePlaying')
    for (const key of ['sceneAssets', 'sceneInspector', 'sceneHierarchy']) $(key).inert = false
    project.open()
    grid()
    refresh()
  }
  function persist() {
    rememberScene(scene).catch(() => {
      if (recovery) notify('Scene recovery is unavailable. Use Save to keep your scene.')
      recovery = false
    })
  }
  function grid() {
    land.grid.value = $('sceneGrid').ariaPressed === 'true' ? +$('sceneSpacing').value : 0
    invalidate()
  }
  function terrain() {
    if (land) {
      world.remove(land.group)
      land.dispose()
    }
    land = landscape(scene.terrain)
    land.group.add(patches)
    cover.update(scene)
    world.add(land.group)
    grid()
    const extent = scene.terrain.size * .55
    Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent })
    sun.shadow.camera.updateProjectionMatrix()
  }
  const prefabMap = () => new Map(scene.prefabs.map((p) => [p.id, p]))
  function entities() { return allItems().filter((e) => selected.has(e.id) && !e.hidden) }
  function transformMode(mode) {
    stopPlacing()
    if (painter.tool) painter.cancel()
    hand = mode === 'hand'
    if (!hand) gizmo.setMode(mode)
    controls.mouseButtons.LEFT = hand ? T.MOUSE.PAN : null
    canvas.style.cursor = hand ? 'grab' : ''
    gizmo.enabled = !hand
    if (hand) gizmo.detach()
    else refreshSelection(false)
    for (const btn of $('sceneTools').querySelectorAll('[data-transform]'))
      btn.setAttribute('aria-pressed', String(btn.dataset.transform === mode))
    invalidate()
  }
  function select(ids, event = {}, root = false) {
    if (authoring) return
    stopPlacing()
    if (painter.tool) painter.cancel()
    project.clear()
    rootSelected = root
    selected = selectEntities(selected, ids, event.ctrlKey || event.metaKey ? 'toggle' : event.shiftKey ? 'add' : 'replace')
    refreshSelection(false)
  }
  function refreshSelection(redrawHierarchy = true) {
    const items = entities()
    if (items.length) rootSelected = false
    markers.clear()
    for (const e of items) {
      const box = bounds(e)
      const marker = new T.LineSegments(markerGeometry, markerMaterial)
      box.getCenter(marker.position)
      box.getSize(marker.scale)
      marker.renderOrder = 10
      markers.add(marker)
    }
    gizmo.detach()
    if (items.length && !hand && !painter.tool && !authoring && !armed().length) {
      selectionBounds(items).getCenter(pivot.position)
      pivot.position.y = Math.min(...items.map((e) => e.position[1]))
      pivot.rotation.set(0, 0, 0)
      if (local || gizmo.mode === 'scale') pivot.rotation.set(...items[0].rotation)
      pivot.scale.setScalar(1)
      pivot.updateMatrixWorld()
      gizmo.attach(pivot)
    }
    inspect(items, items[0] && (items[0].name ?? items[0].override?.species ?? assetName(prefabMap().get(items[0].prefab))), rootSelected)
    $('sceneMakePrefab').hidden = !items.some(o=>o.prefab)
    $('sceneCount').textContent = (scene.entities.length + scene.objects.length).toLocaleString()
    const terrainSelected = !rootSelected && !items.length
    const prefabs = prefabMap()
    const hasTree = items.some(e => prefabs.get(e.prefab)?.recipe)
    $('sceneRoot').ariaPressed = String(rootSelected)
    $('sceneGround').ariaPressed = String(terrainSelected)
    $('sceneTitle').translate = false
    $('sceneTitle').textContent = scene.name
    $('sceneTitleEdit').value = scene.name
    $('sceneSummary').textContent = `${scene.entities.length + scene.objects.length} objects · ${scene.prefabs.length} prefabs · ${chunks(scene.terrain).length} × ${chunkDimensions(scene.terrain).size} m terrain`
    for (const key of ['sceneIdentity', 'sceneEnvironment', 'sceneNavigation', 'component-roots'])
      $(key).hidden = !rootSelected
    for (const key of ['sceneContext', 'component-rocks']) $(key).hidden = !terrainSelected
    $('component-materials').hidden = !rootSelected && !items.some(e => e.prefab)
    if (items.length && !painter.tool && !armed().length) painter.show(null)
    $('rootFit').hidden = !rootSelected && !hasTree
    components.refresh()
    painter.refresh()
    $('sceneHint').textContent = painter.tool ? sourceText($('terrainHint')) : armed().length ? placing() : items.length
      ? items.length + ' selected  ·  Drag to move  ·  F to frame  ·  Delete to remove'
      : 'Pick a tree below, then click to place it  ·  Right-drag to look  ·  Hold right mouse + WASD to fly'
    for (const key of ['sceneFrame', 'sceneDuplicate', 'sceneDelete']) $(key).disabled = !items.length
    if (redrawHierarchy) hierarchy()
    else for (const row of $('sceneEntities').querySelectorAll('[data-entity]'))
      row.setAttribute('aria-pressed', String(selected.has(row.dataset.entity)))
    historyChanged()
    invalidate()
  }
  function hierarchy() {
    const host = $('sceneEntities')
    const scroll = host.scrollTop
    const focused = host.contains(document.activeElement) && document.activeElement.dataset.entity
    host.replaceChildren()
    const query = $('sceneSearch').value
    const groups = new Map()
    for (const e of scene.entities) {
      if (!groups.has(e.prefab)) groups.set(e.prefab, [])
      groups.get(e.prefab).push(e)
    }
    groups.set(null, scene.objects)
    for (const prefab of [{ id: null, name: 'Objects' }, ...scene.prefabs]) {
      const name = assetName(prefab)
      const rows = groups.get(prefab.id)
      if (!rows?.length) continue
      const group = document.createElement('details')
      group.open = !!query || !collapsed.has(prefab.id)
      group.addEventListener('toggle', () => {
        if (query) return
        if (group.open) collapsed.delete(prefab.id)
        else collapsed.add(prefab.id)
      })
      const title = document.createElement('summary')
      if (prefab.id && prefab.name) title.translate = false
      title.textContent = name + ' · ' + rows.length
      title.insertAdjacentHTML('afterbegin', svg(prefab.id ? 'Trees' : 'Boxes'))
      group.append(title)
      let cursor = 0
      function page() {
        const end = group.childElementCount + 150
        while (cursor < rows.length && group.childElementCount < end) {
          const i = cursor++,
            e = rows[i]
          const label = e.name ?? (e.override?.species ?? name) + ' ' + (i + 1)
          if (!matches(label, query) && !matches(name, query)) continue
          const row = document.createElement('div')
          row.className = 'sceneEntity'
          const pick = button(label)
          if (e.name || (prefab.id && prefab.name)) pick.translate = false
          pick.insertAdjacentHTML(
            'afterbegin',
            svg(e.camera ? 'Camera' : e.wind ? 'Wind' : e.light ? 'Sun' : 'Box'),
          )
          pick.title = label
          pick.classList.toggle('hiddenObject', !!e.hidden)
          pick.dataset.entity = e.id
          pick.setAttribute('aria-pressed', String(selected.has(e.id)))
          pick.onclick = (event) => {
            if (event.detail < 2) select([e.id], event)
          }
          pick.ondblclick = () => openRecipe(e)
          const visibility = button('')
          visibility.innerHTML = svg(e.hidden ? 'EyeOff' : 'Eye')
          visibility.setAttribute('aria-label', (e.hidden ? 'Show ' : 'Hide ') + label)
          visibility.onclick = () => changeItems([delta(e, { ...e, hidden: !e.hidden })])
          row.append(pick, visibility)
          group.append(row)
        }
        if (cursor < rows.length) {
          const more = button('Show more…')
          more.onclick = () => {
            more.remove()
            page()
          }
          group.append(more)
        }
      }
      page()
      if (group.childElementCount > 1) host.append(group)
    }
    if (!host.childElementCount && query)
      host.innerHTML = '<p class="sceneEmpty">No matching objects</p>'
    if (focused) host.querySelector('[data-entity="' + focused + '"]')?.focus({ preventScroll: true })
    host.scrollTop = scroll
  }
  const armed = () => (active && !authoring && !painter.tool ? project.picked() : [])
  function stopPlacing() {
    if (!dragChoice && !clickChoice) return
    ghost.clear()
    dragChoice = clickChoice = null
    if (land && !painter.tool) land.cursor.value.z = -1
    invalidate()
  }
  function prepare(choice, transfer) {
    // Live roots on slopes and near props depend on the final landing position.
    const warm = !scene.liveRoots || (!scene.models.length && !scene.terrain.heights.some(Boolean))
    ghost.prepare(choice, warm, transfer)
  }
  function nextChoice() {
    const sources = armed()
    const source = sources[Math.floor(Math.random() * sources.length)]
    if (!source) return
    clickChoice = { source, yaw: Math.random() * 2 * Math.PI, scale: 0.86 + Math.random() * 0.28 }
    prepare(clickChoice)
    return clickChoice
  }
  function showLanding(p) {
    if (scene.entities.length >= 20000) p = null
    land.cursor.value.set(p?.x ?? 0, p?.z ?? 0, p ? 1.5 : -1)
    ghost.move(p)
    invalidate()
  }
  function placing() {
    const items = armed()
    const what = items.length === 1 ? assetName(items[0]) : `one of ${items.length} picked assets`
    return `Click the ground to place ${what}  ·  Esc to stop`
  }
  function place(source, point, choice) {
    if (!editable()) return
    if (!point) {
      const p = controls.target
      ray.set(new T.Vector3(p.x, 8192, p.z), new T.Vector3(0, -1, 0))
      point = hitGround()
    }
    if (!point || scene.entities.length >= 20000) return
    const change = project.resolve([source])
    if (!change) return
    const entity = project.placement(change.items[0], point)
    // Clicked trees each get their own turn and size, so a group doesn't look copied.
    if (choice && change.items[0].recipe) {
      entity.rotation = [0, choice.yaw, 0]
      entity.scale = Array(3).fill(choice.scale)
      ghost.commit(choice, point, entity.id)
    }
    selected = new Set([entity.id])
    history.run({ entities: [delta(null, entity)], prefabs: change.prefabs })
  }
  function plan(includeHidden = false) {
    const p = prefabMap(), indices = new Map(), models = [], instances = []
    const recipeKeys = new Map()
    const props = boxes(), uneven = props.length || scene.terrain.heights.some(Boolean)
    let fitted = 0
    for (const e of scene.entities) {
      if ((e.hidden && !authoring && !includeHidden) || p.get(e.prefab).model) continue
      const base = materialRecipe(scene,e,plantedRecipe(e,p.get(e.prefab).recipe))
      const fit = !e.hidden && scene.liveRoots && (uneven || e.position[1] || e.rotation[0] || e.rotation[2])
      const recipe = e.rootBake ? {...base,rootSite:e.rootBake} :
        fit && fitted < 32 ? treeSite(scene.terrain,e,base,props) : base
      let key
      if (e.override || recipe !== base) {
        if (!recipeKeys.has(recipe)) recipeKeys.set(recipe, JSON.stringify(recipe))
        key = recipeKeys.get(recipe)
      } else key = [e.prefab,e.materialId,e.treeSeed].join('/')
      if (!indices.has(key)) {
        if (!e.rootBake && recipe !== base) fitted++
        indices.set(key, models.length)
        models.push(recipe)
      }
      const [x, y, z] = e.position, [width, height, depth] = e.scale
      instances.push({ id: e.id, model: indices.get(key), x, y, z, yaw: e.rotation[1],
        rotation: e.rotation, width, height, depth, tint: e.tint ?? [1, 1, 1], independent: e.independent })
    }
    return { models, instances, config: { count: instances.length }, site: { radius: scene.terrain.size * 0.75 } }
  }
  function replaceForest(next) {
    renderer.shadowMap.needsUpdate = true
    if (forest) { world.remove(forest); forest.dispose() }
    forest = next
    if (forest) world.add(forest)
  }
  async function rebuild() {
    const serial = ++revision
    buildError = null
    const targets = authoring ? new Set() : undefined
    if (authoring) {
      const scripts = new Map(scene.blueprints.map(g => [g.id, g]))
      for (const e of allItems()) {
        for (const node of scripts.get(e.blueprintId)?.nodes ?? []) {
          if (['toggleVisible', 'setVisible', 'addTransform', 'setTransform'].includes(node.type))
            targets.add(node.params.target || e.id)
        }
      }
    }
    let byEntity
    try {
      for (const model of scene.models) {
        await models.load(model.data)
        if (serial !== revision) { models.retain(scene.models); return }
      }
      byEntity = models.draw(scene, previews, targets)
    } catch (error) {
      if (serial !== revision) return
      buildError = error
      notify('Could not load scene model: ' + error.message)
      byEntity = models.draw(scene, previews)
    }
    components.surfaces.apply()
    modelByEntity = byEntity
    const next = plan()
    if (!next.instances.length) {
      replaceForest(null)
      lastPlan = lastModels = lastAtlases = null
      modelByEntity = byEntity
      refreshSelection(false)
      cache.cancel()
      cache.retain([])
      return
    }
    try {
      const trees = await cache.load(next, components.play.options(), () => {})
      if (!trees || serial !== revision) return
      const lod = components.play.lodOptions()
      const custom = scene.quality.lod
      const adaptive = !custom && (needsForestAtlas(next) || next.instances.length > lod.nearBudget)
      const atlases = adaptive ? await cache.bake(renderer, trees, () => {}, { ...forestAtlasOptions, leafMask: true }) : undefined
      if (serial !== revision) return
      for (const item of next.instances) byEntity.set(item.id, trees[item.model])
      if (authoring && !custom) {
        const batches = new Map()
        const items = new Map(scene.entities.map(e => [e.id, e]))
        next.instances = next.instances.filter(item => {
          const e = items.get(item.id)
          if (!targets.has(e.id)) return !e.hidden
          if (!batches.has(item.model)) batches.set(item.model, [])
          batches.get(item.model).push(e)
          return false
        })
        for (const [index, entities] of batches) models.batch(trees[index], entities, true)
      }
      const result = custom ? levelForest(next,trees,scene) : assembleForest(next, trees, atlases, lod)
      replaceForest(result)
      lastPlan = next
      lastModels = trees
      lastAtlases = atlases
      modelByEntity = byEntity
      cache.retain(trees)
      if (!gesture && !preview) refreshSelection(false)
      invalidate()
    } catch (error) {
      if (serial === revision) { buildError = error; notify('Could not build scene trees: ' + error.message) }
    }
  }
  function refresh() {
    if (active) {
      refreshSelection()
      const build = rebuild()
      const serial = revision
      pendingBuild = build.catch(error=>{buildError=error;notify(error.message)}).finally(() => {
        if (serial === revision) {
          ghost.finish()
          invalidate()
        }
      })
    }
    else historyChanged()
  }
  function bounds(e) {
    return writeBounds(e, new T.Box3(), new T.Object3D())
  }
  function writeBounds(e, box, object) {
    setTransform(object, e)
    if (e.kind) return box.setFromCenterAndSize(object.position, object.scale)
    const model = modelByEntity.get(e.id)
    if (model) box.copy(model.bounds)
    else {
      const height = (e.override ?? scene.prefabs.find((p) => p.id === e.prefab)?.recipe)?.height ?? 12
      box.min.set(-height / 4, 0, -height / 4)
      box.max.set(height / 4, height, height / 4)
    }
    object.updateMatrix()
    return box.applyMatrix4(object.matrix)
  }
  function selectionBounds(items) {
    const box = new T.Box3()
    for (const e of items) box.union(bounds(e))
    return box
  }
  function frame(all = false) {
    const items = all ? allItems().filter((e) => !e.hidden) : entities()
    const box = items.length ? selectionBounds(items) : null
    const center = box?.getCenter(new T.Vector3()) ?? new T.Vector3()
    const size = box?.getSize(new T.Vector3()).length() ?? 80
    const direction = new T.Vector3(0.85, 0.7, 1.1).normalize()
    const aspect = Math.min(1, camera.aspect)
    const distance = Math.max(3, size * 0.55 / (Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * aspect))
    controls.target.copy(center)
    camera.position.copy(center).addScaledVector(direction, distance)
    controls.update()
    invalidate()
  }
  function point(event) {
    const rect = canvas.getBoundingClientRect()
    pointer.set((2 * (event.clientX - rect.left)) / rect.width - 1, 1 - (2 * (event.clientY - rect.top)) / rect.height)
    ray.setFromCamera(pointer, camera)
  }
  const hitGround = () => land.hit(ray)
  // Hanging plants are painted on props and trunks as well as on the ground.
  const aim = () => (painter.onSurface ? ray.ray.clone() : hitGround())
  // A tree fills little of its box. Test a rounded crown and the trunk instead of the corners.
  function hitsTree(box, at) {
    const centre = box.getCenter(new T.Vector3()),
      half = box.getSize(new T.Vector3()).multiplyScalar(0.5)
    const origin = ray.ray.origin.clone().sub(centre).divide(half),
      way = ray.ray.direction.clone().divide(half)
    const a = way.lengthSq(),
      b = origin.dot(way),
      c = origin.lengthSq() - 1
    const inside = b * b - a * c
    if (inside >= 0) {
      ray.ray.at(Math.max(0, (-b - Math.sqrt(inside)) / a), at)
      return true
    }
    const foot = centre.clone().setY(box.min.y)
    return ray.ray.distanceSqToSegment(foot, centre, at) < Math.max(0.25, half.y * 0.07) ** 2
  }
  function pick(any = false) {
    let hit, distance = Infinity
    // Hover only needs the first hit. Reuse the transform and bounds across the whole planting.
    const at = new T.Vector3(), box = new T.Box3(), object = new T.Object3D()
    const hanging = new Set(scene.prefabs.filter((p) => p.hanging).map((p) => p.id))
    for (const e of allItems()) {
      if (e.hidden || !ray.ray.intersectBox(writeBounds(e, box, object), at)) continue
      if (e.prefab && modelByEntity.get(e.id)?.recipe && !hitsTree(box, at)) continue
      if (e.prefab && hanging.has(e.prefab) && !components.vines.touches(e, ray.ray)) continue
      if (any) return e
      const d = ray.ray.origin.distanceToSquared(at)
      if (d < distance) { hit = e; distance = d }
    }
    return hit
  }
  function remove() {
    changeItems(entities().map((e) => delta(e, null)))
  }
  function duplicate() {
    const items = entities()
    if (scene.entities.length + items.filter(e=>e.prefab).length > 20000 ||
        scene.objects.length + items.filter(e=>e.kind).length > 2048) return
    const offset = (v) => v > 16382 ? v - 2 : v + 2
    const copies = items.map((e) => ({ ...e, id: id(), position: [offset(e.position[0]), e.position[1], offset(e.position[2])] }))
    selected = new Set(copies.map((e) => e.id))
    changeItems(copies.map((e) => delta(null, e)))
  }
  function beginPreview() {
    preview = { items: entities(), pivot: pivot.matrixWorld.clone().invert(), updates: [] }
    for (const e of preview.items) {
      const model = modelByEntity.get(e.id)
      if (!model) continue
      const copy = new T.Group()
      for (const mesh of model.children) copy.add(mesh.clone(false))
      setTransform(copy, e)
      previews.set(e.id, copy)
      world.add(copy)
    }
    models.draw(scene, previews)
    components.surfaces.apply()
    if (lastPlan && previews.size) {
      const rest = { ...lastPlan, instances: lastPlan.instances.filter((item) => !previews.has(item.id)) }
      replaceForest(scene.quality.lod ? levelForest(rest,lastModels,scene) :
        assembleForest(rest, lastModels, lastAtlases,components.play.lodOptions()))
    }
  }
  function movePreview(matrix) {
    const object = new T.Object3D()
    preview.updates = preview.items.map((e) => {
      setTransform(object, e)
      if (gizmo.dragging && gizmo.mode === 'scale') {
        object.position.applyMatrix4(matrix)
        object.scale.multiply(pivot.scale)
      } else {
        object.updateMatrix()
        object.matrix.premultiply(matrix).decompose(object.position, object.quaternion, object.scale)
      }
      object.scale.set(...object.scale.toArray().map((v) => T.MathUtils.clamp(Math.abs(v), 0.01, 100)))
      const after = { ...e, position: object.position.toArray().map((v) => T.MathUtils.clamp(v, -16384, 16384)),
        rotation: [object.rotation.x, object.rotation.y, object.rotation.z], scale: object.scale.toArray() }
      const copy = previews.get(e.id)
      if (copy) setTransform(copy, after)
      return delta(e, after)
    })
    markers.visible = false
    invalidate()
  }
  function endPreview(commit) {
    if (!preview) return
    const changes = preview.updates.filter(([a, b]) => JSON.stringify(a) !== JSON.stringify(b))
    preview = null
    for (const copy of previews.values()) world.remove(copy)
    previews.clear()
    markers.visible = true
    if (commit && changes.length) changeItems(changes)
    else refresh()
  }
  gizmo.addEventListener('mouseDown', () => { controls.enabled = false; beginPreview() })
  gizmo.addEventListener('objectChange', () => {
    if (!preview) return
    pivot.updateMatrixWorld()
    movePreview(pivot.matrixWorld.clone().multiply(preview.pivot))
  })
  gizmo.addEventListener('mouseUp', () => { controls.enabled = true; endPreview(true) })
  gizmo.addEventListener('change', invalidate)
  canvas.addEventListener('pointerdown', (e) => {
    if (clickChoice) showLanding(null)
    if (!editable() || e.button !== 0) return
    if (painter.tool && !e.altKey) {
      e.stopImmediatePropagation()
      point(e)
      painter.start(aim())
      if (e.isTrusted) canvas.setPointerCapture(e.pointerId)
      return
    }
    controls.mouseButtons.LEFT = e.altKey ? T.MOUSE.ROTATE : hand ? T.MOUSE.PAN : null
    gizmo.enabled = !e.altKey && !hand
  }, true)
  canvas.addEventListener('pointerdown', (e) => {
    if (!editable() || e.altKey || hand || e.button !== 0 || gizmo.dragging || gizmo.axis) return
    point(e)
    const hit = pick()
    const ground = hitGround()
    if (hit && !selected.has(hit.id) && !e.shiftKey && !e.ctrlKey && !e.metaKey) select([hit.id])
    gesture = { x: e.clientX, y: e.clientY, hit, ground, shift: e.shiftKey, keep: e.ctrlKey || e.metaKey }
    if (e.isTrusted) canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointerleave', () => {
    if (clickChoice) showLanding(null)
    if (active && painter.tool) painter.move(null)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (dragChoice) return
    if (active && painter.tool && !e.altKey) {
      point(e)
      painter.move(Math.max(Math.abs(pointer.x), Math.abs(pointer.y)) > 1 ? null : aim())
      return
    }
    if (editable() && !gesture && !e.buttons && !hand && armed().length) {
      if (e.altKey || e.shiftKey || e.ctrlKey || e.metaKey) return showLanding(null)
      if (!clickChoice) nextChoice()
      point(e)
      const ground = hitGround()
      showLanding(ground && !pick(true) ? ground : null)
    }
    if (!gesture || !active) return
    const { x, y, hit, ground, shift, keep } = gesture
    if (!gesture.moved && Math.hypot(e.clientX - x, e.clientY - y) < 5) return
    gesture.moved = true
    const rect = canvas.getBoundingClientRect()
    if (!hit) {
      const frame = $('sceneMarquee')
      frame.hidden = false
      Object.assign(frame.style, { left: Math.min(x, e.clientX) - rect.left + 'px',
        top: Math.min(y, e.clientY) - rect.top + canvas.parentElement.offsetTop + 'px', width: Math.abs(e.clientX - x) + 'px',
        height: Math.abs(e.clientY - y) + 'px' })
    } else if (hit && ground && !shift && !keep) {
      point(e)
      const p = hitGround()
      if (!p) return
      if (!preview) beginPreview()
      const offset = p.clone().sub(ground)
      if (gizmo.translationSnap) for (const axis of ['x', 'z'])
        offset[axis] = Math.round(offset[axis] / gizmo.translationSnap) * gizmo.translationSnap
      movePreview(new T.Matrix4().makeTranslation(offset.x, offset.y, offset.z))
      pivot.position.copy(p)
    }
  })
  function release(e, commit) {
    if (painter.tool) painter.finish(commit)
    if (!gesture) return
    const { hit, ground, moved, x, y, shift, keep } = gesture
    gesture = null
    const marquee = !$('sceneMarquee').hidden
    $('sceneMarquee').hidden = true
    if (preview) return endPreview(commit)
    if (!commit) return
    if (!moved) {
      const sources = armed()
      if (!hit && ground && sources.length && !shift && !keep) {
        const choice = clickChoice ?? nextChoice()
        place(choice.source, ground, choice)
      } else select(hit ? [hit.id] : [], e)
    }
    if (marquee) {
      const rect = canvas.getBoundingClientRect()
      const between = (value, min, max) => value >= Math.min(min, max) && value <= Math.max(min, max)
      const ids = []
      for (const entity of allItems()) {
        if (entity.hidden) continue
        const at = bounds(entity).getCenter(new T.Vector3()).project(camera)
        if (at.z >= -1 && at.z <= 1 &&
          between(rect.left + (at.x + 1) * rect.width / 2, x, e.clientX) &&
          between(rect.top + (1 - at.y) * rect.height / 2, y, e.clientY)) ids.push(entity.id)
      }
      select(ids, { shiftKey: shift, ctrlKey: keep })
    }
  }
  canvas.addEventListener('pointerup', (e) => release(e, true))
  canvas.addEventListener('pointercancel', (e) => release(e, false))
  canvas.addEventListener('dblclick', (e) => {
    if (!editable() || e.altKey || hand || painter.tool) return
    point(e)
    const hit = pick()
    if (hit) openRecipe(hit)
  })
  canvas.addEventListener('dragover', (e) => {
    if (!editable() || !e.dataTransfer.types.some(type => ['Files', prefabMime].includes(type))) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    if (!dragChoice) return
    point(e)
    const p = hitGround()
    showLanding(p)
    if (!p || scene.entities.length >= 20000) e.dataTransfer.dropEffect = 'none'
  })
  canvas.addEventListener('dragleave', () => { if (dragChoice) showLanding(null) })
  window.addEventListener('dragend', stopPlacing)
  window.addEventListener('blur', stopPlacing)
  canvas.addEventListener('drop', (e) => {
    if (!active) return
    if (e.dataTransfer.files.length) {
      e.preventDefault()
      if (!editable()) return
      point(e)
      const p = hitGround()
      if (!p) return notify('Drop on terrain to place a model, or in Project to import only.')
      return project.importFiles([...e.dataTransfer.files], p)
    }
    const source = project.get(e.dataTransfer.getData(prefabMime))
    if (!source) return stopPlacing()
    e.preventDefault()
    point(e)
    const p = hitGround()
    if (p) place(source, p, dragChoice?.source === source ? dragChoice : null)
    stopPlacing()
  })
  $('sceneSearch').oninput = hierarchy
  for (const btn of $('sceneTools').querySelectorAll('[data-transform]'))
    btn.onclick = () => transformMode(btn.dataset.transform)
  $('sceneFrame').onclick = () => frame()
  $('sceneAll').onclick = () => frame(true)
  $('sceneTitleEdit').onchange = ({target}) => {
    const name = target.value.trim()
    target.value = name || scene.name
    if (name && name !== scene.name) history.run({ settings: { name: delta(scene.name, name) } })
  }
  function inspectWorld(root) {
    select([], {}, root)
    $('sceneInspector').closest('main')?.classList.remove('hide-right', 'maximized')
    if (!root) painter.show('shape')
    $('sceneInspector').querySelector('.dockScroll').scrollTop = 0
  }
  $('sceneRoot').onclick = () => inspectWorld(true)
  $('sceneGround').onclick = () => inspectWorld(false)
  $('sceneSpace').onclick = () => {
    local = !local
    gizmo.setSpace(local ? 'local' : 'world')
    $('sceneSpace').querySelector('span').textContent = local ? 'Local' : 'Global'
    refreshSelection(false)
  }
  $('sceneGrid').onclick = () => {
    $('sceneGrid').ariaPressed = String($('sceneGrid').ariaPressed !== 'true')
    grid()
  }
  $('sceneSpacing').onchange = grid
  function snapping() {
    const enabled = $('sceneSnap').ariaPressed === 'true'
    gizmo.setTranslationSnap(enabled ? +$('sceneStep').value || 1 : null)
    gizmo.setRotationSnap(enabled ? T.MathUtils.degToRad(+$('sceneAngle').value || 15) : null)
    gizmo.setScaleSnap(enabled ? .1 : null)
  }
  $('sceneStep').onchange = $('sceneAngle').onchange = snapping
  $('sceneSnap').onclick = () => {
    $('sceneSnap').ariaPressed = String($('sceneSnap').ariaPressed !== 'true')
    snapping()
  }
  $('sceneDuplicate').onclick = duplicate
  $('sceneDelete').onclick = remove
  function openRecipe(entity) {
    if (entity.kind) return frame()
    if (edit || entity.hidden) return
    const prefab = prefabMap().get(entity.prefab)
    if (prefab.model) return frame()
    edit = { entity, prefab }
    $('sceneEditScope').value = 'instance'
    exit(true)
    $('sceneRecipeBar').hidden = false
    editRecipe(plantedRecipe(entity, prefab.recipe))
  }
  async function finish(recipe) {
    if (!edit) return
    const { entity, prefab } = edit
    if (recipe) {
      if (!assetByName.has(recipe.species)) return notify('Choose a tree recipe for this scene.')
      const scope = $('sceneEditScope').value
      history.run(scope === 'prefab'
        ? { prefabs: [delta(prefab, { ...prefab, recipe })],
            ...(entity.override || entity.treeSeed != null ? { entities: [delta(entity, { ...entity, override: undefined, treeSeed: undefined, independent: undefined })] } : {}) }
        : { entities: [delta(entity, { ...entity, override: recipe, treeSeed: undefined })] })
    }
    edit = null
    $('sceneRecipeBar').hidden = true
    await restoreRecipe()
    await enter(undefined, true)
  }
  function exit(keepView = false) {
    if (!active) return
    stopPlacing()
    ghost.finish()
    cache.clearStandby()
    stop()
    components.exit()
    if (painter.tool) painter.cancel()
    release({}, false)
    endPreview(false)
    active = false
    gizmo.enabled = false
    gizmo.detach()
    controls.enabled = true
    canvas.style.cursor = ''
    controls.mouseButtons = savedCamera.mouse
    controls.maxDistance = savedCamera.maxDistance
    controls.minDistance = savedCamera.minDistance
    controls.zoomToCursor = false
    Object.assign(camera, savedCamera.projection)
    camera.updateProjectionMatrix()
    if (keepView) snapshot = { position: camera.position.clone(), target: controls.target.clone() }
    document.body.classList.remove('sceneDesigner')
    $('sceneDesigner').ariaPressed = 'false'
    $('mesh').ariaPressed = 'true'
    ++revision
    cache.cancel()
    project.close()
    cover.dispose()
    models.clear()
    replaceForest(null)
    lastPlan = lastModels = lastAtlases = null
    modelByEntity.clear()
    historyChanged()
  }
  async function enter(file, resume = false) {
    if (active && !file) return
    stopPlacing()
    ghost.finish()
    stop()
    if (painter.tool) painter.cancel()
    const first = !active && !savedCamera
    if (file || first) {
      try {
        const saved = file ?? await recoverScene()
        if (saved) scene = readScene(saved)
        // Without a wind zone nothing moves in Play or in an export.
        else scene = { ...scene, objects: [breeze(id())] }
      } catch {
        notify('Could not restore the last scene. Open a saved scene JSON to recover it.')
      }
      selected.clear()
      rootSelected = true
      history.clear()
      collapsed.clear()
      models.retain(scene.models)
      if (file) persist()
    }
    if (!active) {
      savedCamera = { mouse: { ...controls.mouseButtons }, maxDistance: controls.maxDistance,
        minDistance: controls.minDistance, projection: { fov: camera.fov, near: camera.near, far: camera.far } }
      controls.mouseButtons.LEFT = null
      controls.mouseButtons.MIDDLE = T.MOUSE.PAN
      controls.mouseButtons.RIGHT = T.MOUSE.ROTATE
      controls.maxDistance = 10000
      controls.minDistance = 0.5
      controls.zoomToCursor = true
      controls.enabled = true
    }
    active = true
    gizmo.enabled = true
    document.body.classList.add('sceneDesigner')
    $('sceneDesigner').ariaPressed = 'true'
    $('mesh').ariaPressed = 'false'
    $('status').textContent = 'Scene Designer'
    $('stats').textContent = $('timing').textContent = ''
    camera.fov = 46
    camera.near = 0.1
    camera.far = 20000
    camera.updateProjectionMatrix()
    light(scene.environment)
    terrain()
    if (resume && snapshot) {
      camera.position.copy(snapshot.position)
      controls.target.copy(snapshot.target)
      controls.update()
    } else frame()
    project.open()
    project.refresh()
    transformMode('translate')
    refresh()
  }
  return {
    enter, exit, finish,
    get active() { return active },
    get editing() { return !!edit },
    undo: history.undo,
    redo: history.redo,
    get canUndo() { return history.canUndo },
    get canRedo() { return history.canRedo },
    project: () => authoring?.scene ?? scene,
    get animating(){ return !!authoring && !paused },
    render(dt = 0) {
      if (authoring && !paused) {
        dt = Math.min(.1,dt)
        seconds += dt
        try { runtime.tick(seconds,dt) }
        catch(error){ paused=true;components.play.refresh();notify(error.message) }
      }
      if (authoring) models.sync(paused ? 0 : dt)
      components.tick(seconds,dt)
      const view = components.play.renderCamera()
      if (scene.grass.count) cover.tick(seconds, authoring ? scene.objects : [])
      const editing = editable()
      if (editing && view === camera) {
        const p = camera.position
        const floor = terrainSample(scene.terrain, p.x, p.z) + 0.5
        if (p.y < floor) {
          p.y = floor
          camera.lookAt(controls.target)
        }
      }
      markers.visible = editing && !preview && !painter.onSurface
      gizmo.enabled = editing && !painter.tool && !hand
      gizmo.getHelper().visible = editing && !!gizmo.object
      land.grid.value = editing && $('sceneGrid').ariaPressed==='true' ? +$('sceneSpacing').value : 0
      compass()
      world.updateMatrixWorld()
      if (cover.draw(view)) queueMicrotask(invalidate)
      if (forest?.updateLOD?.(view, canvas.height) && forest.counts) renderer.shadowMap.needsUpdate = true
      if (scene.quality.lod) components.play.showLevels(forest?.counts,forest?.ranges,forest?.baked)
      const shadows = renderer.shadowMap.enabled
      const size = components.play.shadows()
      if (authoring && !paused && size && sun.castShadow) renderer.shadowMap.needsUpdate = true
      if (size && size !== sun.shadow.mapSize.x) {
        sun.shadow.dispose()
        sun.shadow.map = sun.shadow.mapPass = null
        sun.shadow.mapSize.set(size,size)
        renderer.shadowMap.needsUpdate = true
      }
      renderer.shadowMap.enabled = sun.castShadow && !!size
      try {
        components.lights.beforeRender()
        renderer.render(world, view)
      } finally {
        components.lights.afterRender()
        renderer.shadowMap.enabled = shadows
      }
    },
    key(event) {
      if (!active || document.querySelector('dialog[open]')) return false
      if (authoring) {
        if (event.key==='Escape') stop()
        return false
      }
      if (fly.key(event)) {
        event.preventDefault()
        return true
      }
      const key = event.key.toLowerCase()
      const mod = event.ctrlKey || event.metaKey
      const historyKey = mod && (key === 'z' || key === 'y')
      if (event.target.matches('input,select,textarea,[contenteditable]') &&
          !(historyKey && event.target.matches('.scenePanel :is(input[type=range],input[type=checkbox],select)')))
        return false
      if (mod && key === 'd') duplicate()
      else if (mod && key === 'a') select(allItems().filter((e) => !e.hidden).map((e) => e.id))
      else if (event.shiftKey && key === ' ') $('sceneMax').click()
      else if (!mod && key === 'q') transformMode('hand')
      else if (historyKey) event.shiftKey || key === 'y' ? history.redo() : history.undo()
      else if (!mod && (key === 'delete' || key === 'backspace')) remove()
      else if (!mod && (key === '[' || key === ']') && painter.tool) painter.resize(key === ']' ? 1.2 : 1 / 1.2)
      else if (!mod && '12345'.includes(key)) $('sceneTools').querySelectorAll('[data-mode]')[key - 1].click()
      else if (!mod && key === 'f') frame()
      else if (!mod && ['w', 'e', 'r'].includes(key)) transformMode({ w: 'translate', e: 'rotate', r: 'scale' }[key])
      else if (key === 'escape') { release({}, false); if (painter.tool || painter.mode) painter.cancel(); land.cursor.value.z = -1; select([]) }
      else return false
      event.preventDefault()
      return true
    },
  }
}
