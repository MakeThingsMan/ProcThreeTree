const report = (body) => fetch('/result', { method: 'POST', body })
const worlds = []
window.__THREE_DEVTOOLS__ = new EventTarget()
window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
  if (detail.isScene) worlds.push(detail)
})
const el = (id) => document.getElementById(id)
const check = (ok, message) => { if (!ok) throw Error(message + ' · ' + el('toast').textContent) }
const ticks = async (n = 3) => { while (n--) await new Promise(requestAnimationFrame) }
const until = async (fn, message) => {
  for (let i = 0; i < 240 && !fn(); i++) await ticks(1)
  check(fn(), message)
}
const save = async () => {
  let downloaded
  const original = URL.createObjectURL
  URL.createObjectURL = (blob) => { downloaded = blob; return original(blob) }
  try { el('save').click() } finally { URL.createObjectURL = original }
  check(downloaded, 'No scene download')
  return JSON.parse(await downloaded.text())
}
const reopen = async (project) => {
  const files = new DataTransfer()
  files.items.add(new File([JSON.stringify(project)], 'scene.json', { type: 'application/json' }))
  el('file').files = files.files
  await el('file').onchange({ target: el('file') })
}
window.addEventListener('load', async () => {
  try {
    await until(() => el('busy').hidden, 'Initial tree not ready')
    await document.fonts.ready
    const tab = el('sceneDesigner').getBoundingClientRect()
    await el('sceneDesigner').onclick()
    await ticks()
    check(document.body.classList.contains('sceneDesigner'), 'Scene mode not active')
    const activeTab = el('sceneDesigner').getBoundingClientRect()
    check(tab.x === activeTab.x && tab.y === activeTab.y && !el('trace').offsetWidth,
      'Workspace switch moved the tabs or left Mesh tools visible')
    const meshExport = await window.treeGenStudio.call('treegen_export', { format: 'glb' })
      .then(() => true, () => false)
    check(!meshExport && el('exportMenu').hidden, 'Scene requested confirmation for a hidden Mesh export')
    check(el('theme').clientWidth, 'Theme picker hidden')
    for (const theme of ['midnight', 'light']) {
      document.querySelector(`#themePicker [data-choice="${theme}"]`).click()
      for (const token of ['--base', '--accent', '--ink', '--well']) {
        check(getComputedStyle(el('sceneInspector')).getPropertyValue(token) ===
          getComputedStyle(document.documentElement).getPropertyValue(token), 'Scene overrides ' + token)
      }
    }
    check(getComputedStyle(el('inspector')).display === 'none', 'Specimen inspector is visible')
    const canvas = el('viewport').querySelector('canvas')
    const world = worlds.find((scene) => scene.getObjectByName('Grass'))
    const preview = () => world.getObjectByName('Tree placement preview')
    const cards = el('scenePrefabs')
    const firstCard = cards.firstElementChild
    check(firstCard.clientHeight >= firstCard.querySelector('img').clientHeight + 14, 'Project thumbnails clipped')
    check(firstCard.classList.contains('tree') && cards.childElementCount < 100 && cards.hasAttribute('data-after'),
      'Scene catalog did not use virtual Mesh cards')
    const view = (name) => el('sceneLibraryViews').querySelector(`[data-view="${name}"]`).click()
    view('details')
    check(cards.querySelector('.triangles').clientWidth && !el('sceneDetailHead').hidden, 'Missing Mesh details')
    el('sceneDetailHead').querySelector('[data-key="updated"]').click()
    check(el('sceneSort').value === 'updated' && el('sortSpecies').value === 'default', 'Scene sort leaked')
    el('sceneSort').value = 'default'
    el('sceneSort').onchange()
    view('list')
    check(cards.classList.contains('compact') && cards.querySelector('em').clientHeight, 'Missing compact view')
    view('grid')
    el('sceneFilterToggle').click()
    await ticks()
    check(el('sceneFilters').clientWidth && el('sceneFilters').getBoundingClientRect().top >= 0, 'Filters not visible')
    el('sceneCategory').value = 'Conifer'
    el('sceneCategory').onchange()
    check(cards.querySelector('[data-species="Scots Pine"]') &&
      !cards.querySelector('[data-species="English Oak"]') && !el('category').value, 'Mesh and scene filters leaked')
    el('sceneTags').querySelector('.clearFilters').click()
    el('sceneFilters').hidePopover()
    cards.scrollTop = cards.scrollHeight
    await ticks()
    check(cards.hasAttribute('data-before') && !cards.hasAttribute('data-after'), 'Scene did not scroll to the last row')
    cards.scrollTop = 0
    await ticks()
    check(cards.firstElementChild === firstCard, 'Scene failed to reuse first card')
    el('sceneMax').click()
    check(!el('sceneHierarchy').clientWidth && !el('sceneInspector').clientWidth, 'Maximize did not hide panels')
    el('sceneMax').click()
    await ticks()
    const area = canvas.getBoundingClientRect()
    const x = area.left + area.width / 2, y = area.top + area.height / 2
    const drag = (name) => {
      el('sceneAssetSearch').value = name
      el('sceneAssetSearch').oninput()
      const card = el('scenePrefabs').querySelector('[data-species="' + name + '"]')
      const dataTransfer = new DataTransfer()
      card.dispatchEvent(new DragEvent('dragstart', { dataTransfer }))
      return (type, dx = 0, dy = 0) => {
        const target = type === 'dragend' ? card : canvas
        target.dispatchEvent(new DragEvent(type, { dataTransfer, clientX: x + dx, clientY: y + dy, cancelable: true }))
      }
    }
    const drop = (name, dx, dy) => drag(name)('drop', dx, dy)
    const pointer = (type, px, py) => {
      canvas.dispatchEvent(new PointerEvent(type, { clientX: px, clientY: py, pointerId: 1, button: 0,
        pointerType: 'mouse', buttons: type === 'pointerup' ? 0 : 1, bubbles: true, isPrimary: true }))
    }
    const first = await save()
    check(first.objects.length === 1 && first.objects[0].wind, 'A new scene has no breeze')
    el('sceneEntities').querySelector('[data-entity]').click()
    el('sceneDelete').click()
    const cancel = drag('River Red Gum')
    cancel('dragover')
    await until(() => preview()?.visible && preview().children.some(m => m.visible && m.material.transparent),
      'No visible placement preview')
    const start = preview().position.clone()
    cancel('dragover', 90, 10)
    check(preview().position.distanceTo(start) > 1 && preview().position.y === 0, 'Preview did not follow terrain')
    cancel('dragleave')
    check(!preview().visible, 'Preview did not hide outside viewport')
    cancel('dragover')
    cancel('dragend')
    check(!preview() && !(await save()).entities.length, 'Cancelling drag changed scene or left a preview')
    el('sceneAssetSearch').value = ''
    el('sceneAssetSearch').oninput()
    firstCard.click()
    canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y }))
    check(preview()?.visible, 'Click placement did not preview')
    pointer('pointerdown', x, y)
    pointer('pointerup', x, y)
    check((await save()).entities.length === 1, 'Clicking the ground did not place the picked tree')
    el('undo').click()
    firstCard.click()
    const oakDrag = drag('English Oak')
    oakDrag('dragover')
    await until(() => preview()?.children.length > 1, 'Preview did not warm tree model')
    const warmGeometry = preview().children[1].geometry
    const landing = preview().position.toArray()
    oakDrag('drop')
    const placed = await save()
    check(placed.kind === 'treegen-scene' && placed.entities.length === 1, 'Drag did not place a tree')
    check(JSON.stringify(placed.entities[0].position) === JSON.stringify(landing), 'Drop missed preview')
    await until(() => !preview(), 'Preview survived final build')
    check(world.getObjectByName('Forest').children.some(mesh => mesh.geometry === warmGeometry),
      'Drop regenerated the preview tree')
    cards.querySelector('[data-species="English Oak"]').click()
    const hover = (dx, shiftKey = false) => canvas.dispatchEvent(new PointerEvent('pointermove',
      { clientX: x + dx, clientY: y, shiftKey }))
    hover(110)
    check(preview()?.visible, 'No click preview on open ground')
    hover(110, true)
    check(!preview()?.visible, 'Planting preview during multi-select')
    hover(0)
    check(!preview()?.visible, 'Planting preview over an existing tree')
    pointer('pointerdown', x, y)
    pointer('pointerup', x, y)
    check(!preview() && (await save()).entities.length === 1, 'Click on existing tree planted a duplicate')
    check(el('sceneEnvironment').hidden && el('sceneContext').hidden, 'Tree inspector shows global controls')
    el('sceneRoot').click()
    check(!el('sceneEnvironment').hidden && el('sceneContext').hidden && el('sceneTransform').hidden,
      'Scene root did not select global settings')
    el('sceneTitleEdit').value = 'Woodland test'
    el('sceneTitleEdit').dispatchEvent(new Event('change'))
    check((await save()).name === 'Woodland test', 'Scene name not saved')
    el('undo').click()
    check(el('sceneTitle').textContent === placed.name, 'Scene rename not undoable')
    el('sceneSky').value = '1'
    el('sceneSky').oninput()
    el('sceneSky').onchange()
    check((await save()).environment.sky === 1, 'Sky edit not saved')
    el('sceneSky').focus()
    el('sceneSky').dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))
    check(+el('sceneSky').value === placed.environment.sky && (await save()).entities.length === 1,
      'Undo skipped lighting')
    drop('Scots Pine', 110, 0)
    await ticks()
    pointer('pointerdown', x, y)
    pointer('pointermove', x - 45, y + 22)
    pointer('pointerup', x - 45, y + 22)
    const moved = await save()
    check(moved.entities[0].position[0] !== placed.entities[0].position[0], 'Ground drag did not move the oak')
    el('undo').click()
    const undone = await save()
    check(JSON.stringify(undone.entities[0].position) === JSON.stringify(placed.entities[0].position), 'Undo did not restore transform')
    const rows = [...el('sceneEntities').querySelectorAll('[data-entity]')]
    rows[0].click()
    rows[1].dispatchEvent(new MouseEvent('click', { ctrlKey: true, bubbles: true }))
    check(el('sceneEntities').querySelectorAll('[aria-pressed="true"]').length === 2, 'Multi-select failed')
    const scale = el('sceneXYZ').querySelector('[aria-label="scale Y"]')
    scale.value = '1.5'
    scale.onchange()
    check((await save()).entities.every((e) => e.scale[1] === 1.5), 'Inspector multi-edit failed')
    el('undo').click()
    rows[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    check(!el('sceneRecipeBar').hidden && getComputedStyle(el('inspector')).display !== 'none', 'Recipe editor was not opened')
    await el('sceneCancelRecipe').onclick()
    await ticks()
    check(document.body.classList.contains('sceneDesigner'), 'Returning from recipe editor left scene mode')
    await reopen(moved)
    check(JSON.stringify((await save()).entities) === JSON.stringify(moved.entities), 'Scene did not reopen intact')
    const folder = (name) => el('sceneFolders').querySelector(`[data-folder="${name}"]`).click()
    folder('Asset Library')
    el('scenePrefabs').firstElementChild.click()
    el('sceneAddPrefab').click()
    check(el('scenePrefabs').children.length === 3, 'Did not add a standalone prefab')
    const files = new DataTransfer()
    files.items.add(new File([JSON.stringify({ species: 'English Oak', seed: 4321 })], 'Custom.json'))
    el('sceneFiles').files = files.files
    await el('sceneFiles').onchange()
    const imported = el('scenePrefabs').firstElementChild
    check(imported.textContent === 'Custom', 'Import folder missing recipe')
    imported.ondblclick()
    const withImport = await save()
    withImport.entities.at(-1).treeSeed = 9532
    await reopen(withImport)
    const restored = await save()
    check(restored.prefabs.find((p) => p.id === restored.entities.at(-1).prefab).recipe.seed === 4321,
      'Imported tree lost its recipe')
    folder('In scene')
    const seeded = [...el('scenePrefabs').children].find(card => card.title.includes('Seed 9532'))
    check(seeded, 'In scene lost the planted seed')
    seeded.ondblclick()
    const placedSeed = await save()
    check(placedSeed.prefabs.find(p => p.id === placedSeed.entities.at(-1).prefab).recipe.seed === 9532,
      'Placing the variant lost the seed')
    el('undo').click()
    el('sceneGround').click()
    check(!el('sceneContext').hidden && el('sceneEnvironment').hidden, 'Terrain inspector did not switch')
    el('landSize').value = 512
    el('landResolution').value = '129'
    el('landResize').click()
    const flat = await save()
    check(flat.terrain.size === 512 && flat.terrain.resolution === 129, 'Terrain resize failed')
    el('landJoin').click()
    check((await save()).terrain.chunks?.length === 2, 'Neighbour not joined')
    el('landRemove').click()
    check(!(await save()).terrain.chunks, 'Neighbour not removed')
    el('undo').click()
    check((await save()).terrain.chunks?.length === 2, 'Undo did not restore neighbour')
    el('redo').click()
    document.querySelector('[data-mode="grass"]').click()
    check(!el('brushPanel').hidden && document.querySelector('[data-brush="grass"]').ariaPressed === 'true',
      'Grass mode did not open its brush')
    const size = +el('terrainRadius').value
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ']', bubbles: true }))
    check(+el('terrainRadius').value > size, 'Bracket did not grow the brush')
    el('terrainRadius').value = size
    document.querySelector('[data-brush="grass"]').click()
    el('grassDensity').value = '2'
    pointer('pointerdown', x, y)
    pointer('pointerup', x, y)
    const patches = (await save()).grass
    check(patches.count && patches.layers.every((l) => l.asset === 'meadow'), 'Grass brush did not paint')
    document.querySelector('[data-brush="mow"]').click()
    pointer('pointerdown', x, y)
    pointer('pointerup', x, y)
    check(!(await save()).grass.count, 'Grass brush did not erase')
    el('undo').click()
    check(JSON.stringify((await save()).grass) === JSON.stringify(patches), 'Grass undo failed')
    document.querySelector('[data-brush="raise"]').click()
    pointer('pointerdown', x, y)
    pointer('pointerup', x, y)
    check((await save()).terrain.data !== flat.terrain.data, 'Terrain stroke not saved')
    el('undo').click()
    check((await save()).terrain.data === flat.terrain.data, 'Terrain undo failed')
    el('redo').click()
    const raised = await save()
    document.querySelector('[data-brush="smooth"]').click()
    pointer('pointerdown', x, y)
    pointer('pointerup', x, y)
    check((await save()).terrain.data !== raised.terrain.data, 'Smooth did not edit heights')
    el('undo').click()
    check((await save()).terrain.data === raised.terrain.data, 'Smooth undo did not restore hill')
    document.querySelector('[data-brush="paint"]').click()
    el('terrainLayer').value = 3
    for (const px of [x-90,x+90]) {
      pointer('pointerdown', px, y)
      pointer('pointerup', px, y)
    }
    const separated = (await save()).terrain.data
    el('undo').click()
    el('undo').click()
    pointer('pointerdown', x - 90, y)
    pointer('pointermove', x, area.top - 5)
    pointer('pointermove', x + 90, y)
    pointer('pointerup', x + 90, y)
    check((await save()).terrain.data === separated, 'Paint bridged a gap outside the viewport')
    el('undo').click()
    pointer('pointerdown', x - 90, y)
    pointer('pointermove', x + 90, y)
    pointer('pointerup', x + 90, y)
    check((await save()).terrain.data !== raised.terrain.data, 'Paint did not edit terrain')
    check((await save()).terrain.data !== separated, 'Fast paint stroke skipped intermediate samples')
    el('undo').click()
    check((await save()).terrain.data === raised.terrain.data, 'Paint undo did not restore hill')
    el('landJoin').click()
    document.querySelector('[data-transform="translate"]').click()
    folder('Asset Library')
    const hill = drag('English Oak')
    hill('dragover')
    const onHill = preview().position.toArray()
    check(preview().visible && onHill[1] > 0, 'Preview missed sculpted terrain')
    hill('drop')
    check(JSON.stringify((await save()).entities.at(-1).position) === JSON.stringify(onHill),
      'Tree did not land on the preview after joining terrain')
    el('undo').click()
    check(!preview() && (await save()).entities.length === raised.entities.length, 'Undo left a pending tree')
    el('sceneEntities').querySelector('[data-entity]').click()
    el('rootBake').click()
    check((await save()).entities[0].rootBake.ground.heights.length === 121, 'No frozen root patch')
    el('newBrush').click()
    el('brushMode').value = 'normal'
    el('brushRandom').value = 'fixed'
    el('brushRandom').onchange()
    el('brushSeed').value = 123
    el('brushVariants').value = 2
    el('brushMix').value = 40
    // Each placement on sculpted terrain requires a distinct root fit and bake.
    const density = [...el('brushFields').children].find(label => label.textContent.startsWith('Trees per dab'))
    density.querySelector('input').value = 2
    el('saveBrush').click()
    pointer('pointerdown', x + 60, y)
    pointer('pointerup', x + 60, y)
    const planted = await save()
    check(planted.brushes.length && planted.entities.length > restored.entities.length, 'Planting failed')
    check(planted.entities.some(e=>e.independent && e.tint && e.override != null), 'Missing independent colours')
    // Give the frozen patch a distinctive depth not present in the live terrain.
    planted.entities[0].rootBake.ground.heights.fill(-1)
    planted.prefabs.find(p => p.id === planted.entities[0].prefab).recipe.leafOpacity = 0.35
    await reopen(planted)
    const reloaded = await save()
    check(reloaded.prefabs.find(p => p.id === planted.entities[0].prefab)?.recipe.leafOpacity === 0.35,
      'Lost oak opacity on reload')
    check((await save()).brushes[0].id === planted.brushes[0].id, 'Lost brush')
    const create = name => {
      el('addObject').click()
      const button = [...el('objectMenu').children].find(b => b.textContent === name)
      check(button && el('objectMenu').matches(':popover-open'), 'Missing ' + name)
      button.click()
    }
    const quality = [...el('component-play').querySelectorAll('select')].find(s=>s.querySelector('[value="Mobile"]'))
    const root = name => el('component-roots').querySelector(`[data-${name}]`)
    root('add').click()
    root('bake').click()
    const network = (await save()).rootNetwork
    check(network?.bake?.tiles.length, 'Root bake missing')
    root('remove').click()
    check(!(await save()).rootNetwork, 'Root removal failed')
    el('undo').click()
    create('Scatter rocks…')
    check(!el('component-rocks').hidden, 'Rock tools hidden after context menu')
    await el('component-rocks').querySelector('button').onclick()
    const rocks = await save()
    check(rocks.models.length === 1 && rocks.entities.length > planted.entities.length + 1, 'No shared rock batch')
    el('sceneEntities').querySelector('[data-entity]').click()
    check(!el('cutWood').hidden, 'Wood tool missing')
    await el('cutWood').onclick()
    const workshop = document.querySelector('dialog.wood-editor[open]')
    check(workshop, 'Wood workshop did not open')
    const control = name => workshop.querySelector(`[name="${name}"]`)
    const parseGLB = bytes => JSON.parse(new TextDecoder().decode(
      bytes.subarray(20, 20 + new DataView(bytes.buffer).getUint32(12, true))))
    const exportWood = async () => {
      const originalURL = URL.createObjectURL
      let model
      URL.createObjectURL = blob => { model = blob; return originalURL(blob) }
      try { await control('export').onclick() } finally { URL.createObjectURL = originalURL }
      return new Uint8Array(await model.arrayBuffer())
    }
    const fresh = parseGLB(await exportWood())
    const leaf = fresh.materials.find(m => m.name === 'leaf')
    check(leaf?.alphaMode === 'BLEND' && leaf.pbrMetallicRoughness.baseColorFactor[3] === 0.35,
      'Wood GLB lost leaf opacity')
    const trunk = fresh.meshes[fresh.nodes.find(n => n.name === 'bark').mesh].primitives[0]
    check(fresh.accessors[trunk.attributes.POSITION].min[1] <= -1, 'Wood GLB lost frozen root depth')
    control('apply').click()
    check(!control('fall').disabled && control('condition').textContent.includes('Termites'), 'No termite forecast')
    control('advance').click()
    control('fall').click()
    check(control('pieces').length === 2 && +control('time').max === 180, 'Trunk did not break and fall')
    control('pass').value = 'moisture'
    control('apply').click()
    check(!control('replay').disabled && +control('time').value === 180, 'Treatment lost the fall replay')
    control('replay').click()
    check(+control('time').value === 0 && control('replay').textContent === 'Pause', 'Cannot replay treated crown')
    control('undo').click()
    check(!control('replay').disabled && !control('condition').textContent.includes('Moisture'), 'Undo lost fall')
    control('undo').click()
    check(control('pieces').length === 1 && !control('fall').disabled, 'Cannot undo fall')
    control('reset').click()
    check(control('fall').disabled, 'Reset retained infestation')
    control('pass').value = 'fire'
    control('apply').click()
    control('logs').onclick()
    check(control('pieces').length > 1 && +control('time').max === 180, 'No simulated logs')
    check(control('condition').textContent.includes('Bushfire'), 'Harvest lost scorch')
    control('time').value = 180
    control('time').oninput()
    const burntBytes = await exportWood()
    const burnt = parseGLB(burntBytes)
    const burntBark = burnt.materials[burnt.meshes[burnt.nodes.find(n=>n.name==='bark').mesh].primitives[0].material]
    const readMap = async texture => {
      const image = burnt.images[burnt.textures[texture.index].source]
      const view = burnt.bufferViews[image.bufferView]
      const offset = 28 + new DataView(burntBytes.buffer).getUint32(12, true) + (view.byteOffset || 0)
      const bytes = burntBytes.subarray(offset, offset + view.byteLength)
      return createImageBitmap(new Blob([bytes], { type: image.mimeType }))
    }
    const normals = await readMap(burntBark.normalTexture)
    check(normals.width === 1024, 'Burnt bark retained the original smooth normals')
    normals.close()
    const orm = await readMap(burntBark.pbrMetallicRoughness.metallicRoughnessTexture)
    const probe = document.createElement('canvas').getContext('2d')
    const sheen = await readMap(burntBark.extensions.KHR_materials_specular.specularTexture)
    probe.canvas.width = sheen.width
    probe.canvas.height = sheen.height
    probe.drawImage(sheen, 0, 0)
    const alpha = probe.getImageData(0, 0, sheen.width, sheen.height).data.filter((_,i)=>i%4===3)
    sheen.close()
    check(alpha.includes(0) && alpha.includes(255), 'Partial fire must dull only the charred patches')
    probe.canvas.width = 64
    probe.canvas.height = 64
    const cap = burnt.materials[burnt.meshes[burnt.nodes.find(n=>n.name==='end').mesh].primitives[0].material]
    const rim = await readMap(cap.extensions.KHR_materials_specular.specularTexture)
    probe.drawImage(rim, 0, 0, 64, 64)
    rim.close()
    check(probe.getImageData(32,32,1,1).data[3] === 255 && probe.getImageData(0,32,1,1).data[3] < 255,
      'Charred rim lost its specular mask')
    probe.drawImage(orm, 0, 0, 64, 64)
    orm.close()
    const roughness = probe.getImageData(0, 0, 64, 64).data.filter((_,i)=>i%4===1)
    check(roughness.some(v=>v>=250) && roughness.some(v=>v<215), 'Missing selective matte scorch')
    control('fixed').click()
    check(control('time').disabled, 'Pin did not invalidate the previous bake')
    control('fixed').click()
    check(!control('time').disabled && +control('time').value === 180, 'Unpin failed to settle wood')
    control('reset').click()
    control('sticks').onclick()
    control('time').value = 180
    control('time').oninput()
    check(control('pieces').selectedOptions[0].textContent.includes('Stick'), 'No harvested sticks')
    const count = control('pieces').length
    control('delete').click()
    check(control('pieces').length === count - 1, 'Deleting wood failed')
    control('undo').click()
    check(control('pieces').length === count, 'Undo wood deletion failed')
    control('aged').onclick()
    await control('save').onclick()
    check(!workshop.open, 'Wood export failed: ' + workshop.querySelector('[role=status]').textContent)
    const woodland = await save()
    check(woodland.models.length === 2 && woodland.entities.length === rocks.entities.length, 'No wood replacement')
    const woodBytes = Uint8Array.from(atob(woodland.models[1].data), c=>c.charCodeAt(0))
    const glb = parseGLB(woodBytes)
    for (const name of ['End grain','Exposed timber']) {
      const mats=glb.materials.filter(m=>m.name===name)
      check(mats.length===1 && mats[0].normalTexture && mats[0].pbrMetallicRoughness.baseColorTexture,
        'Missing shared wood textures for '+name)
    }
    el('undo').click()
    check((await save()).entities[0].prefab === planted.entities[0].prefab, 'Wood undo failed')
    await reopen(woodland)
    check(JSON.stringify((await save()).rootNetwork) === JSON.stringify(network), 'Root network not preserved')
    check((await save()).models.length === 2, 'Generated props lost')
    el('sceneEntities').querySelector(`[data-entity="${woodland.entities[0].id}"]`).click()
    check(el('cutWood').textContent === 'Edit wood…', 'Saved wood is not editable')
    await el('cutWood').onclick()
    const editWood = document.querySelector('dialog.wood-editor[open]')
    const editControl = name => editWood.querySelector(`[name="${name}"]`)
    check(editControl('pieces').length === count && +editControl('years').value === 50, 'Lost pieces or age')
    editControl('auto').checked = false
    editControl('delete').click()
    editControl('fresh').click()
    for (const pass of ['moisture', 'borers']) {
      editControl('pass').value = pass
      editControl('apply').click()
    }
    await editControl('save').onclick()
    const edited = await save()
    const woodPrefab = edited.prefabs.find(p => p.id === edited.entities[0].prefab)
    check(!editWood.open && edited.models.length === 2 && woodPrefab.wood.pieces.length === count - 1 &&
      woodPrefab.wood.years === 0, 'Workshop edits did not replace the single-use prefab')
    const [treated, untreated] = woodPrefab.wood.pieces
    check(treated.damage.moisture === 0.6 && treated.damage.borers === 0.6 && !untreated.damage,
      'Pass did not stay on one piece')
    const treatedModel = edited.models.find(m => m.id === woodPrefab.model)
    const ends = parseGLB(Uint8Array.from(atob(treatedModel.data), c=>c.charCodeAt(0)))
      .materials.filter(m => m.name === 'End grain').map(m => m.pbrMetallicRoughness)
    check(ends.length === 2 && ends[0].roughnessFactor !== ends[1].roughnessFactor &&
      ends[0].baseColorTexture.index !== ends[1].baseColorTexture.index, 'GLB lost separate treatments')
    el('undo').click()
    check((await save()).prefabs.find(p => p.id === woodPrefab.id).wood.years === 50, 'Wood edits not undoable')
    const scaled = structuredClone(woodland)
    scaled.entities[0].scale = [2, 3, 2]
    await reopen(scaled)
    el('sceneEntities').querySelector(`[data-entity="${scaled.entities[0].id}"]`).click()
    await el('cutWood').onclick()
    const reset = document.querySelector('dialog.wood-editor[open]')
    reset.querySelector('[name="reset"]').click()
    await reset.querySelector('[name="save"]').onclick()
    const standingScene = await save()
    const treePrefab = standingScene.prefabs.find(p => p.id === woodPrefab.id)
    check(!reset.open && standingScene.entities[0].scale.join() === '2,3,2' &&
      treePrefab.wood.base.kind === 'tree' && Math.abs(treePrefab.wood.pieces[0].stretch[4] - 1) < 1e-5,
      'Restore standing tree changed local size or instance scale')
    await reopen(woodland)
    el('sceneEntities').querySelectorAll('[data-entity]')[1].click()
    quality.value = 'Mobile'
    quality.onchange()
    const lod = el('component-play').querySelector('option[value="orbit"]').parentElement
    lod.value = 'orbit'
    lod.onchange()
    const bake = [...el('component-play').querySelectorAll('button')].find(b => b.textContent === 'Bake LODs')
    check(bake && !bake.hidden, 'Missing LOD bake action')
    await bake.onclick()
    const matches = (await save()).quality.lod.bakes
    check(Object.keys(matches ?? {}).length, 'No saved LOD matches')
    el('sceneEntities').querySelectorAll('[data-entity]')[1].click()
    el('component-materials').querySelector('button').click()
    await until(() => el('sgApply') && !el('sgApply').disabled, 'Material editor did not open')
    await el('sgApply').onclick()
    const styled = await save()
    check(styled.materials.length === 1 && styled.entities[1].materialId === styled.materials[0].id, 'Material link failed')
    canvas.dispatchEvent(new MouseEvent('contextmenu', { clientX: x, clientY: y, cancelable: true }))
    check(el('objectMenu').matches(':popover-open'), 'Right-click menu did not open')
    ;[...el('objectMenu').children].find(b => b.textContent === 'Camera').click()
    const withCamera = await save()
    check(withCamera.objects[0]?.id === withCamera.cameraId && withCamera.quality.shadows === 0, 'Missing camera or quality')
    el('sceneDelete').click()
    check((await save()).cameraId === null, 'Dangling camera after delete')
    el('undo').click()
    create('Point light')
    create('Spherical wind')
    create('Empty with Blueprint')
    const palette = [...document.querySelectorAll('dialog[open] .bp-list button')]
    for (const label of ['Start timer', 'Enter state', 'Custom event', 'Seeded random'])
      palette.find(button => button.textContent === label).click()
    document.querySelector('dialog[open] .bp-apply').click()
    const runtime = await save()
    check(runtime.objects.length === 4 && runtime.objects.at(-1).blueprintId === runtime.blueprints[0].id, 'Missing script')
    // Frame the planting instead of putting the Play camera inside the canopy.
    const camera = runtime.objects.find(o => o.id === runtime.cameraId)
    camera.position = [0, 12, 60]
    camera.rotation = [-0.12, 0, 0]
    await reopen(runtime)
    const authored = await save()
    check(JSON.stringify(authored.quality.lod.bakes) === JSON.stringify(matches), 'Lost LOD matches on reopen')
    check(authored.quality.lod.mode === 'orbit' && authored.brushes[0].seed === 123, 'Lost LOD or stroke seed')
    check(authored.objects.length === 4 && authored.blueprints.length === 1, 'Lost components on reopen')
    check(['startTimer', 'onEnter', 'onEvent', 'random'].every(type =>
      authored.blueprints[0].nodes.some(n => n.type === type)), 'Lost Studio nodes on reopen')
    const playback = name => el('toolbar-play').querySelector(`[aria-label="${name}"]`).click()
    const hinge = new DataTransfer()
    hinge.items.add(new File([await (await fetch('/hinge.glb')).blob()], 'Hinge.glb'))
    canvas.dispatchEvent(new DragEvent('drop', { dataTransfer: hinge, clientX: x, clientY: y, cancelable: true }))
    const modelPanel = el('component-animator')
    await until(() => modelPanel.textContent.includes('2 bones'), 'Rig not detected')
    check(el('sceneFolderPicker').value === 'Prefabs' && modelPanel.textContent.includes('Slide'), 'Missing model prefab or clips')
    const animator = name => modelPanel.querySelector(`[name="${name}"]`)
    animator('clip').value = '1'
    animator('clip').onchange()
    animator('speed').value = '1.5'
    animator('speed').onchange()
    animator('loop').click()
    const withRig = await save()
    const rig = withRig.entities.at(-1)
    check(rig.components.animator.clip === 1 && rig.components.animator.speed === 1.5 &&
      !rig.components.animator.loop, 'Animator settings not saved')
    modelPanel.querySelectorAll('button')[1].click()
    check(!(await save()).entities.at(-1).components, 'Remove Animator failed')
    modelPanel.querySelector('button').click()
    check((await save()).entities.at(-1).components.animator.clip === 0, 'Attach Animator failed')
    await reopen(withRig)
    el('sceneEntities').querySelector(`[data-entity="${rig.id}"]`).click()
    await until(() => animator('clip').value === '1', 'Animator not restored')
    playback('Play')
    await ticks(5)
    check(document.body.classList.contains('scenePlaying'), 'Play did not start')
    playback('Pause')
    const resume = el('toolbar-play').querySelector('[aria-label="Resume"]')
    resume.focus()
    playback('Resume')
    check(document.activeElement !== resume, 'Space would reactivate Pause instead of the Blueprint')
    await ticks()
    playback('Stop')
    const stopped = (await save()).entities.find(e => e.id === rig.id).components.animator
    check(Object.entries(rig.components.animator).every(([key, value]) => stopped[key] === value),
      'Play changed the authored Animator')
    check(!document.body.classList.contains('scenePlaying'), 'Play did not stop')
    check(JSON.stringify((await save()).objects) === JSON.stringify(authored.objects), 'Play changed saved objects')
    check(JSON.stringify((await save()).grass) === JSON.stringify(patches), 'Grass lost on reopen or Play')
    check((await save()).terrain.chunks?.length === 2, 'Lost chunks on reopen or Play')
    await el('component-lights').querySelector('button.primary').onclick()
    check((await save()).lighting.bake?.resolution === 513, 'Terrain lighting was not baked')
    el('export').click()
    const zip = el('toolbar-export').querySelector('button')
    check(zip.offsetWidth && !el('glb').offsetWidth, 'Wrong workspace export menu')
    let archive
    const createUrl = URL.createObjectURL
    URL.createObjectURL = blob => { archive = blob; return createUrl(blob) }
    try { await zip.onclick() } finally { URL.createObjectURL = createUrl }
    check(archive && (await archive.slice(0, 2).text()) === 'PK', 'Scene ZIP export failed')
    await fetch('/scene.zip', { method: 'POST', body: archive })
    const frame = document.createElement('iframe')
    frame.src = '/player/index.html'
    document.body.append(frame)
    const status = () => frame.contentDocument?.getElementById('status')
    await until(() => status()?.hidden || status()?.textContent.startsWith('Player error'), 'Player timeout')
    await ticks(6)
    check(status().hidden && frame.contentDocument.querySelector('canvas'), status().textContent)
    frame.remove()
    const compass = el('sceneCompass')
    const axes = [...compass.querySelectorAll('button')]
    const colors = node => [...node.querySelectorAll('circle')].map(c => c.getAttribute('fill')).sort().join()
    check(compass.querySelectorAll('path').length === 3 && colors(compass) === colors(el('gizmo')) &&
      getComputedStyle(compass, '::before').content === 'none', 'Compass differs from Mesh')
    for (const button of axes.slice(0, 3)) {
      const r = button.getBoundingClientRect()
      check(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === button, 'Axis hit target blocked')
      button.click()
      await ticks()
      const face = [...compass.querySelectorAll('text')].at(-1)
      check(face.textContent === button.textContent && Math.abs(+face.getAttribute('x') - 38) < 1,
        'Camera did not snap to ' + button.textContent)
    }
    axes[3].click()
    await ticks()
    check([...compass.querySelectorAll('circle')].every(c =>
      Math.hypot(c.getAttribute('cx') - 38, c.getAttribute('cy') - 38) > 5), 'Perspective reset failed')
    // Exercise the synchronous drop and undo paths at the scene limit, before LOD baking finishes.
    const dense = Array.from({ length: 19999 }, (_, i) => ({
      ...placed.entities[0], id: 'oak-' + i, position: [i % 140 - 70, 0, Math.floor(i / 140) - 70],
    }))
    await reopen({ ...placed, entities: dense })
    folder('Asset Library')
    const finalTree = drag('English Oak')
    finalTree('dragover')
    check(preview()?.visible, 'No preview in dense scene')
    finalTree('drop')
    check((await save()).entities.length === 20000, 'Dense drop failed')
    el('undo').click()
    check((await save()).entities.length === dense.length, 'Dense undo failed')
    await reopen(placed)
    el('openSettings').click()
    check(el('preferences').open && el('forest').textContent.includes('Legacy Terrain'), 'Legacy Terrain missing under Settings')
    await el('forest').onclick()
    check(document.body.classList.contains('forest') && !el('preferences').open, 'Legacy Terrain did not open')
    await report('PASS Scene Designer editing, terrain, components, Play/Stop, exported ZIP player and Legacy Terrain')
  } catch (error) {
    await report('FAIL ' + error.stack)
  }
})
