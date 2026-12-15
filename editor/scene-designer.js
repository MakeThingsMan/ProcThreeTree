import * as T from 'three'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { assetCatalog } from '../src/catalog.js'
import { rules } from '../src/rules.js'
import { assembleForest, needsForestAtlas } from '../src/forest/render.js'
import { modelCache } from './forest/cache.js'
import { assetThumbnail } from './library.js'
import { newScene, readScene, sceneHistory, selectEntities } from './scene-document.js'
import { recoverScene, rememberScene } from './scene-recovery.js'
import './scene-designer.css'

const $ = (id) => document.getElementById(id)
const trees = assetCatalog.filter((item) => item.isTree)
const assetByName = new Map(trees.map((item) => [item.name, item]))
const options = { detail: 0.12, resolution: 256, meshlets: false }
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
  world.background = new T.Color(0xc5dadd)
  const ambient = new T.HemisphereLight(0xf2f7ff, 0x647755, 2.15)
  const sun = new T.DirectionalLight(0xfff3d7, 2.9)
  sun.position.set(-40, 85, 30)
  const pivot = new T.Object3D()
  const gizmo = new TransformControls(camera, canvas)
  gizmo.setSize(0.95)
  world.add(ambient, sun, pivot, gizmo.getHelper())
  const cache = modelCache()
  let scene = newScene(), selected = new Set(), active = false, edit = null, floor, grid, forest,
    revision = 0, snapshot, recovery = true, savedCamera, gesture, preview, lastPlan, lastModels, lastAtlases
  let modelByEntity = new Map()
  const collapsed = new Set()
  const previews = new Map()
  const markers = new T.Group()
  world.add(markers)
  gizmo.enabled = false
  const markerGeometry = new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1))
  const markerMaterial = new T.LineBasicMaterial({ color: 0x31e7c2, depthTest: false })
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  const history = sceneHistory((update) => {
    scene = update(scene)
    const present = new Set(scene.entities.map((e) => e.id))
    selected = new Set([...selected].filter((id) => present.has(id)))
    persist()
    refresh()
  })
  function persist() {
    rememberScene(scene).catch(() => {
      if (recovery) notify('Scene recovery is unavailable. Use Save to keep your scene.')
      recovery = false
    })
  }
  function terrain() {
    if (floor) {
      world.remove(floor, grid)
      floor.geometry.dispose()
      floor.material.dispose()
      grid.geometry.dispose()
      grid.material.dispose()
    }
    const { size, resolution, heights } = scene.terrain
    const geometry = new T.PlaneGeometry(size, size, resolution - 1, resolution - 1)
    geometry.rotateX(-Math.PI / 2)
    for (let i = 0; i < heights.length; i++) geometry.attributes.position.setY(i, heights[i])
    geometry.computeVertexNormals()
    floor = new T.Mesh(geometry, new T.MeshStandardMaterial({ color: 0x718d69, roughness: 1 }))
    grid = new T.GridHelper(size, Math.min(128, size / 4), 0x536b63, 0x64846c)
    grid.position.y = 0.018
    grid.visible = heights.every((v) => v === 0)
    world.add(floor, grid)
  }
  const prefabMap = () => new Map(scene.prefabs.map((p) => [p.id, p]))
  const entities = () => scene.entities.filter((e) => selected.has(e.id) && !e.hidden)
  function transformMode(mode) {
    gizmo.setMode(mode)
    for (const btn of $('sceneTools').querySelectorAll('[data-transform]'))
      btn.setAttribute('aria-pressed', String(btn.dataset.transform === mode))
    invalidate()
  }
  function select(ids, event = {}) {
    selected = selectEntities(selected, ids, event.ctrlKey || event.metaKey ? 'toggle' : event.shiftKey ? 'add' : 'replace')
    refreshSelection(false)
  }
  function refreshSelection(redrawHierarchy = true) {
    const items = entities()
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
    if (items.length) {
      selectionBounds(items).getCenter(pivot.position)
      pivot.position.y = Math.min(...items.map((e) => e.position[1]))
      pivot.rotation.set(0, 0, 0)
      pivot.scale.setScalar(1)
      pivot.updateMatrixWorld()
      gizmo.attach(pivot)
    }
    $('sceneHint').textContent = items.length
      ? items.length + ' selected · Double-click a tree to edit its recipe'
      : 'Drag in a prefab · Shift-drag to select · Right-drag to orbit'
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
    for (const prefab of scene.prefabs) {
      const name = prefab.recipe.species
      const rows = groups.get(prefab.id)
      if (!rows) continue
      const group = document.createElement('details')
      group.open = !!query || !collapsed.has(prefab.id)
      group.addEventListener('toggle', () => {
        if (query) return
        if (group.open) collapsed.delete(prefab.id)
        else collapsed.add(prefab.id)
      })
      const title = document.createElement('summary')
      title.textContent = name + ' · ' + rows.length
      group.append(title)
      for (const [i, e] of rows.entries()) {
        const label = (e.override?.species ?? name) + ' ' + (i + 1)
        if (!matches(label, query) && !matches(name, query)) continue
        const row = document.createElement('div')
        row.className = 'sceneEntity'
        const pick = button(label)
        pick.dataset.entity = e.id
        pick.setAttribute('aria-pressed', String(selected.has(e.id)))
        pick.onclick = (event) => { if (event.detail < 2) select([e.id], event) }
        pick.ondblclick = () => openRecipe(e)
        const visibility = button(e.hidden ? 'Show' : 'Hide')
        visibility.setAttribute('aria-label', (e.hidden ? 'Show ' : 'Hide ') + label)
        visibility.onclick = () => history.run({ entities: [delta(e, { ...e, hidden: !e.hidden })] })
        row.append(pick, visibility)
        group.append(row)
      }
      if (group.childElementCount > 1) host.append(group)
    }
    if (!host.childElementCount) host.textContent = query ? 'No matching trees' : 'No trees yet'
    if (focused) host.querySelector('[data-entity="' + focused + '"]')?.focus({ preventScroll: true })
    host.scrollTop = scroll
  }
  function assets() {
    const host = $('scenePrefabs')
    host.replaceChildren()
    const query = $('sceneAssetSearch').value
    for (const item of trees.filter((item) => matches(item.name, query))) {
      const card = button(item.name)
      const img = new Image()
      img.alt = ''
      img.loading = 'lazy'
      img.draggable = false
      img.src = assetThumbnail(item.id)
      card.prepend(img)
      card.draggable = true
      card.dataset.species = item.name
      card.ondragstart = (event) => {
        event.dataTransfer.effectAllowed = 'copy'
        event.dataTransfer.setData('application/x-treegen-prefab', item.name)
      }
      card.ondblclick = () => {
        const p = controls.target.clone()
        ray.set(new T.Vector3(p.x, 8192, p.z), new T.Vector3(0, -1, 0))
        const hit = ray.intersectObject(floor)[0]
        if (hit) place(item.name, hit.point)
      }
      host.append(card)
    }
  }
  function place(name, point) {
    if (!assetByName.has(name) || scene.entities.length >= 20000) return
    const key = 'catalog-' + assetByName.get(name).id
    const prefab = scene.prefabs.find((p) => p.id === key)
    if (!prefab && scene.prefabs.length >= 512) return notify('This scene has reached its prefab limit.')
    const entity = { id: id(), prefab: key, position: point.toArray(), rotation: [0, 0, 0], scale: [1, 1, 1] }
    selected = new Set([entity.id])
    history.run({ entities: [delta(null, entity)], ...(prefab ? {} : {
      prefabs: [delta(null, { id: key, recipe: rules({ species: name }) })],
    }) })
  }
  function plan() {
    const p = prefabMap(), indices = new Map(), models = [], instances = []
    for (const e of scene.entities) {
      if (e.hidden) continue
      const key = e.override ? JSON.stringify(e.override) : e.prefab
      if (!indices.has(key)) {
        indices.set(key, models.length)
        models.push(e.override ?? p.get(e.prefab).recipe)
      }
      const [x, y, z] = e.position, [width, height, depth] = e.scale
      instances.push({ id: e.id, model: indices.get(key), x, y, z, yaw: e.rotation[1],
        rotation: e.rotation, width, height, depth, tint: [1, 1, 1] })
    }
    return { models, instances, config: { count: instances.length }, site: { radius: scene.terrain.size * 0.75 } }
  }
  function replaceForest(next) {
    if (forest) { world.remove(forest); forest.dispose() }
    forest = next
    if (forest) world.add(forest)
  }
  async function rebuild() {
    const serial = ++revision
    const next = plan()
    if (!next.instances.length) {
      replaceForest(null)
      lastPlan = lastModels = lastAtlases = null
      modelByEntity.clear()
      cache.cancel()
      cache.retain([])
      return
    }
    try {
      const models = await cache.load(next, options, () => {})
      if (!models || serial !== revision) return
      const atlases = needsForestAtlas(next) ? await cache.bake(renderer, models, () => {}) : undefined
      if (serial !== revision) return
      const result = assembleForest(next, models, atlases)
      replaceForest(result)
      lastPlan = next
      lastModels = models
      lastAtlases = atlases
      modelByEntity = new Map(next.instances.map((item) => [item.id, models[item.model]]))
      cache.retain(models)
      if (!gesture && !preview) refreshSelection()
      invalidate()
    } catch (error) {
      if (serial === revision) notify('Could not build scene trees: ' + error.message)
    }
  }
  function refresh() {
    if (active) { refreshSelection(); rebuild() }
    else historyChanged()
  }
  function bounds(e) {
    const model = modelByEntity.get(e.id)
    const height = (e.override ?? scene.prefabs.find((p) => p.id === e.prefab)?.recipe)?.height ?? 12
    const box = model?.bounds.clone() ?? new T.Box3(new T.Vector3(-height / 4, 0, -height / 4), new T.Vector3(height / 4, height, height / 4))
    const object = new T.Object3D()
    setTransform(object, e)
    object.updateMatrix()
    return box.applyMatrix4(object.matrix)
  }
  function selectionBounds(items) {
    const box = new T.Box3()
    for (const e of items) box.union(bounds(e))
    return box
  }
  function frame() {
    const items = entities()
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
  const hitGround = () => ray.intersectObject(floor)[0]?.point
  function pick() {
    let hit, distance = Infinity
    const at = new T.Vector3()
    for (const e of scene.entities) {
      if (e.hidden || !ray.ray.intersectBox(bounds(e), at)) continue
      const d = ray.ray.origin.distanceToSquared(at)
      if (d < distance) { hit = e; distance = d }
    }
    return hit
  }
  function remove() {
    history.run({ entities: entities().map((e) => delta(e, null)) })
  }
  function duplicate() {
    const items = entities()
    if (scene.entities.length + items.length > 20000) return
    const copies = items.map((e) => ({ ...e, id: id(), position: [e.position[0] + 2, e.position[1], e.position[2] + 2] }))
    selected = new Set(copies.map((e) => e.id))
    history.run({ entities: copies.map((e) => delta(null, e)) })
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
    if (lastPlan && previews.size) {
      const rest = { ...lastPlan, instances: lastPlan.instances.filter((item) => !previews.has(item.id)) }
      replaceForest(assembleForest(rest, lastModels, lastAtlases))
    }
  }
  function movePreview(matrix) {
    const object = new T.Object3D()
    preview.updates = preview.items.map((e) => {
      setTransform(object, e)
      object.updateMatrix()
      object.matrix.premultiply(matrix).decompose(object.position, object.quaternion, object.scale)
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
    if (commit && changes.length) history.run({ entities: changes })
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
    if (!active || e.button !== 0 || gizmo.dragging || gizmo.axis) return
    point(e)
    const hit = pick()
    const ground = hitGround()
    if (hit && !selected.has(hit.id) && !e.shiftKey && !e.ctrlKey && !e.metaKey) select([hit.id])
    gesture = { x: e.clientX, y: e.clientY, hit, ground, shift: e.shiftKey, keep: e.ctrlKey || e.metaKey }
    if (e.isTrusted) canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!gesture || !active) return
    const { x, y, hit, ground, shift, keep } = gesture
    if (!gesture.moved && Math.hypot(e.clientX - x, e.clientY - y) < 5) return
    gesture.moved = true
    const rect = canvas.getBoundingClientRect()
    if ((shift || keep) && !hit) {
      const frame = $('sceneMarquee')
      frame.hidden = false
      Object.assign(frame.style, { left: Math.min(x, e.clientX) - rect.left + 'px',
        top: Math.min(y, e.clientY) - rect.top + 'px', width: Math.abs(e.clientX - x) + 'px',
        height: Math.abs(e.clientY - y) + 'px' })
    } else if (hit && ground && !shift && !keep) {
      point(e)
      const p = hitGround()
      if (!p) return
      if (!preview) beginPreview()
      const offset = p.clone().sub(ground)
      movePreview(new T.Matrix4().makeTranslation(offset.x, offset.y, offset.z))
      pivot.position.copy(p)
    }
  })
  function release(e, commit) {
    if (!gesture) return
    const { hit, moved, x, y, shift, keep } = gesture
    gesture = null
    const marquee = !$('sceneMarquee').hidden
    $('sceneMarquee').hidden = true
    if (preview) return endPreview(commit)
    if (!commit) return
    if (!moved) select(hit ? [hit.id] : [], e)
    if (marquee) {
      const rect = canvas.getBoundingClientRect()
      const between = (value, min, max) => value >= Math.min(min, max) && value <= Math.max(min, max)
      const ids = []
      for (const entity of scene.entities) {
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
    if (!active) return
    point(e)
    const hit = pick()
    if (hit) openRecipe(hit)
  })
  canvas.addEventListener('dragover', (e) => {
    if (!active || !e.dataTransfer.types.includes('application/x-treegen-prefab')) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  })
  canvas.addEventListener('drop', (e) => {
    if (!active) return
    const name = e.dataTransfer.getData('application/x-treegen-prefab')
    if (!assetByName.has(name)) return
    e.preventDefault()
    point(e)
    const p = hitGround()
    if (p) place(name, p)
  })
  $('sceneSearch').oninput = hierarchy
  $('sceneAssetSearch').oninput = assets
  for (const btn of $('sceneTools').querySelectorAll('[data-transform]'))
    btn.onclick = () => transformMode(btn.dataset.transform)
  $('sceneFrame').onclick = frame
  $('sceneDuplicate').onclick = duplicate
  $('sceneDelete').onclick = remove
  function openRecipe(entity) {
    if (edit || entity.hidden) return
    const prefab = prefabMap().get(entity.prefab)
    edit = { entity, prefab }
    $('sceneEditScope').value = 'instance'
    exit(true)
    $('sceneRecipeBar').hidden = false
    editRecipe(entity.override ?? prefab.recipe)
  }
  async function finish(recipe) {
    if (!edit) return
    const { entity, prefab } = edit
    if (recipe) {
      if (!assetByName.has(recipe.species)) return notify('Choose a tree recipe for this scene.')
      const scope = $('sceneEditScope').value
      history.run(scope === 'prefab'
        ? { prefabs: [delta(prefab, { ...prefab, recipe })],
            ...(entity.override ? { entities: [delta(entity, { ...entity, override: undefined })] } : {}) }
        : { entities: [delta(entity, { ...entity, override: recipe })] })
    }
    edit = null
    $('sceneRecipeBar').hidden = true
    await restoreRecipe()
    await enter(undefined, true)
  }
  function exit(keepView = false) {
    if (!active) return
    release({}, false)
    endPreview(false)
    active = false
    gizmo.enabled = false
    gizmo.detach()
    controls.enabled = true
    controls.mouseButtons = savedCamera.mouse
    controls.maxDistance = savedCamera.maxDistance
    controls.minDistance = savedCamera.minDistance
    Object.assign(camera, savedCamera.projection)
    camera.updateProjectionMatrix()
    if (keepView) snapshot = { position: camera.position.clone(), target: controls.target.clone() }
    document.body.classList.remove('sceneDesigner')
    $('sceneDesigner').classList.remove('active')
    $('mesh').classList.add('active')
    ++revision
    cache.cancel()
    replaceForest(null)
    lastPlan = lastModels = lastAtlases = null
    modelByEntity.clear()
    historyChanged()
  }
  async function enter(file, resume = false) {
    if (active && !file) return
    const first = !active && !savedCamera
    if (file || first) {
      try {
        const saved = file ?? await recoverScene()
        if (saved) scene = readScene(saved)
      } catch {
        notify('Could not restore the last scene. Open a saved scene JSON to recover it.')
      }
      selected.clear()
      history.clear()
      collapsed.clear()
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
      controls.enabled = true
    }
    active = true
    gizmo.enabled = true
    document.body.classList.add('sceneDesigner')
    $('sceneDesigner').classList.add('active')
    $('mesh').classList.remove('active')
    $('status').textContent = 'Scene Designer'
    $('stats').textContent = $('timing').textContent = ''
    camera.fov = 46
    camera.near = 0.1
    camera.far = 20000
    camera.updateProjectionMatrix()
    terrain()
    if (resume && snapshot) {
      camera.position.copy(snapshot.position)
      controls.target.copy(snapshot.target)
      controls.update()
    } else frame()
    assets()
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
    project: () => scene,
    render() {
      world.updateMatrixWorld()
      forest?.updateLOD?.(camera)
      renderer.render(world, camera)
    },
    key(event) {
      if (!active || event.target.matches('input,select,textarea,[contenteditable]')) return false
      const key = event.key.toLowerCase()
      const mod = event.ctrlKey || event.metaKey
      if (mod && key === 'd') duplicate()
      else if (mod && key === 'z') event.shiftKey ? history.redo() : history.undo()
      else if (!mod && key === 'delete') remove()
      else if (!mod && key === 'f') frame()
      else if (!mod && ['w', 'e', 'r'].includes(key)) transformMode({ w: 'translate', e: 'rotate', r: 'scale' }[key])
      else if (key === 'escape') { release({}, false); select([]) }
      else return false
      event.preventDefault()
      return true
    },
  }
}
