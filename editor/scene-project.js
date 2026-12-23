import { plantedRecipe } from './scene-terrain.js'
import { assetThumbnail, setupAssetList } from './library.js'
import { setupFilters } from './library-filters.js'
import { variantRecipe } from '../src/catalog.js'
import { readProject, maxProjectFileSize } from './projects.js'
import { savedTrees } from './scene-recovery.js'
import { encodeModel } from './scene-models.js'
import { defaultAnimator } from './scene-animator.js'
import { packForBudget, sceneByteLimit } from './scene-document.js'
import { rules } from '../src/rules.js'
import { svg } from './icons.js'
import { sourceText } from './locales/index.js'

const $ = (id) => document.getElementById(id)
const library = 'Asset Library'
export const prefabMime = 'application/x-treegen-prefab'
export const assetName = (p) => p.name ?? p.recipe.species

function copyChoice(choice) {
  const copy = choice.cloneNode(false)
  copy.removeAttribute('id')
  if (choice.hasAttribute('label')) copy.label = sourceText(choice, 'label')
  if (choice.tagName === 'OPTION') copy.textContent = sourceText(choice)
  else copy.append(...Array.from(choice.children, copyChoice))
  return copy
}

function placedSources(scene, entities, copySettings = false) {
  const prefabs = new Map(scene.prefabs.map((p) => [p.id, p]))
  const items = new Map()
  for (const e of entities) {
    const p = prefabs.get(e.prefab)
    if (e.override) items.set(e.override, { key: 'override-' + e.id, recipe: e.override })
    else if (e.treeSeed != null) {
      const key = `${p.id}/${e.treeSeed}`
      if (!items.has(key))
        items.set(key, {
          key,
          name: `${assetName(p)} · ${e.treeSeed}`,
          recipe: plantedRecipe(e, p.recipe),
        })
    } else items.set(p.id, copySettings && p.model ? { ...p, components: e.components } : p)
  }
  return [...items.values()]
}

export function sceneProject({
  trees,
  current,
  history,
  notify,
  id,
  models,
  place,
  selection,
  select,
  editable,
  picking,
  dragging,
}) {
  const byName = new Map(trees.map((t) => [t.name, t]))
  const cards = $('scenePrefabs'),
    folders = $('sceneFolders'),
    picker = $('sceneFolderPicker')
  const chosen = new Map()
  const entries = new Map()
  let folder = library,
    saved = [],
    generation = 0
  const paths = ['Prefabs', 'Saved Trees', 'Imports', 'In scene', library]
  for (const [i, name] of paths.entries()) {
    const button = document.createElement('button')
    button.dataset.folder = name
    button.innerHTML = svg(['Boxes', 'Save', 'Folder', 'Trees', 'FolderOpen'][i] ?? 'Folder')
    button.append(name)
    button.onclick = () => browse(name)
    folders.append(button)
    picker.add(new Option(name, name))
  }
  picker.onchange = () => browse(picker.value)
  const search = $('sceneAssetSearch')
  const toggle = $('sceneFilterToggle')
  const panel = $('sceneFilters')
  const header = $('sceneDetailHead')
  const viewButtons = $('sceneLibraryViews')
  const controls = {
    search,
    plantKind: { value: 'tree' },
    total: trees.length,
    favourites: $('sceneFavourites'),
    category: $('sceneCategory'),
    plantVariant: $('sceneVariant'),
    addTag: $('sceneAddTag'),
    activeTags: $('sceneTags'),
  }
  // Reuse the populated Mesh choices, without its selected values or DOM ids.
  for (const key of ['category', 'addTag']) {
    controls[key].append(...Array.from($(key).children, copyChoice))
    controls[key].value = ''
  }
  const params = new URLSearchParams()
  const filters = setupFilters(params, refresh, controls)
  const tags = new Set(trees.flatMap((tree) => tree.tags))
  for (const key of ['category', 'addTag']) {
    for (const option of [...controls[key].options])
      if (option.disabled || (key === 'addTag' && option.value && !tags.has(option.value)))
        option.remove()
    for (const group of controls[key].querySelectorAll('optgroup:empty')) group.remove()
  }
  const catalog = setupAssetList({
    params,
    filters,
    trees: cards,
    select: $('sceneSort'),
    header,
    viewButtons,
    storage: 'treegen.scene.library.v1',
    bindCard: (card, item) => bind(card, 'catalog-' + item.id, item.name),
    onResults(items, view) {
      $('scenePath').textContent = `${library} · ${items.length}`
      $('sceneZoom').hidden = view !== 'grid'
      toggle.classList.toggle(
        'filtered',
        !!controls.activeTags.querySelector('button:not(.clearFilters)'),
      )
      entries.clear()
      for (const item of items) {
        const key = 'catalog-' + item.id
        entries.set(key, {
          key,
          recipe: { species: item.name, ...variantRecipe(item, controls.plantVariant.value) },
        })
      }
      reconcile()
    },
  })
  $('sceneZoom').oninput = (event) => {
    cards.style.setProperty('--tile', event.target.value + 'px')
    catalog.cards.list.layout()
  }
  function positionFilters() {
    const rect = toggle.getBoundingClientRect()
    panel.style.left =
      Math.max(6, Math.min(innerWidth - panel.offsetWidth - 6, rect.right - panel.offsetWidth)) + 'px'
    panel.style.bottom = innerHeight - rect.top + 6 + 'px'
    panel.style.maxHeight = Math.max(80, rect.top - 12) + 'px'
  }
  panel.ontoggle = () => {
    if (panel.matches(':popover-open')) positionFilters()
  }
  window.addEventListener('resize', () => {
    if (panel.matches(':popover-open')) positionFilters()
  })
  search.oninput = refresh
  function bind(card, key, species) {
    card.dataset.key = key
    if (species) card.dataset.species = species
    card.onclick = (e) => {
      if (!e.shiftKey && !e.ctrlKey && !e.metaKey) chosen.clear()
      if (chosen.has(key)) chosen.delete(key)
      else chosen.set(key, entries.get(key))
      update()
      picking()
    }
    card.draggable = true
    card.ondragstart = (e) => {
      e.dataTransfer.effectAllowed = 'copy'
      e.dataTransfer.setData(prefabMime, key)
      dragging(entries.get(key), e.dataTransfer)
    }
    card.ondragend = () => dragging(null)
    card.ondblclick = () => place(entries.get(key))
  }
  function browse(name) {
    folder = name
    search.value = ''
    cards.scrollTop = 0
    clear()
    refresh()
    picking()
  }
  function clear() {
    chosen.clear()
    update()
  }
  function update() {
    $('sceneAddPrefab').disabled = !chosen.size
    if (folder === library) {
      catalog.cards.select(new Set([...chosen.values()].map((source) => source.recipe.species)))
      return
    }
    for (const card of cards.querySelectorAll('[data-key]'))
      card.ariaPressed = String(chosen.has(card.dataset.key))
  }
  function sources(scene) {
    if (folder === 'Saved Trees') return saved
    if (folder === 'Prefabs' || folder === 'Imports')
      return scene.prefabs.filter((p) => (folder === 'Imports' ? p.imported : !p.imported || p.model))
    return placedSources(scene, scene.entities)
  }
  function reconcile() {
    const wasPicking = chosen.size
    for (const key of chosen.keys()) {
      if (!entries.has(key)) chosen.delete(key)
      else chosen.set(key, entries.get(key))
    }
    update()
    if (wasPicking) picking()
  }
  function refresh() {
    const query = search.value.trim().toLowerCase()
    picker.value = folder
    for (const entry of folders.children) entry.ariaPressed = String(entry.dataset.folder === folder)
    toggle.hidden = viewButtons.hidden = folder !== library
    cards.classList.toggle('projectFiles', folder !== library)
    if (folder === library) {
      catalog.refresh()
      return
    }
    panel.hidePopover()
    $('sceneZoom').hidden = false
    header.hidden = true
    cards.classList.remove('compact', 'details')
    $('scenePath').textContent = folder
    entries.clear()
    for (const source of sources(current())) {
      const key = source.id ?? source.key,
        name = assetName(source)
      const item = byName.get(source.recipe?.species)
      if (![name, item?.name, item?.botanicalName].some((s) => s?.toLowerCase().includes(query)))
        continue
      entries.set(key, source)
    }
    reconcile()
    cards.scrollTop = 0
    if (!entries.size) {
      const text = document.createElement('p')
      text.className = 'sceneEmpty'
      text.textContent = query
        ? 'No matching assets'
        : ({
            Prefabs:
              'Select trees in Asset Library and choose + Prefab, or save a selection in the Inspector.',
            Imports: 'Drop GLB models or TreeGen JSON files here, or choose Import.',
            'Saved Trees': 'Trees saved from Mesh in this browser appear here.',
          }[folder] ?? 'No objects in this scene')
      catalog.cards.list.clear(text)
      return
    }
    const files = new Map()
    catalog.cards.list.show([...entries], ([key, source]) => {
      if (files.has(key)) {
        const card = files.get(key)
        card.ariaPressed = String(chosen.has(key))
        return card
      }
      const name = assetName(source)
      const item = byName.get(source.recipe?.species)
      const card = document.createElement('button')
      bind(card, key, item?.name)
      card.ariaPressed = String(chosen.has(key))
      if (source.name) card.translate = false
      card.textContent = name
      card.title = [
        name,
        item?.botanicalName,
        source.recipe?.seed != null ? 'Seed ' + source.recipe.seed : '',
      ]
        .filter(Boolean)
        .join(' · ')
      if (item) {
        const img = new Image()
        Object.assign(img, { alt: '', loading: 'lazy', draggable: false, src: assetThumbnail(item.id) })
        card.prepend(img)
      } else {
        card.insertAdjacentHTML('afterbegin', svg('Box'))
        card.firstElementChild.classList.add('staticModel')
      }
      files.set(key, card)
      return card
    })
  }
  function selected() {
    if (chosen.size) return [...chosen.values()]
    return placedSources(current(), selection(), true)
  }
  function resolve(sources, copy = false) {
    const scene = current(),
      prefabs = [],
      names = new Set(scene.prefabs.map(assetName))
    const items = sources.map((source) => {
      if (source.id && !copy) return source
      const recipe = source.recipe && rules(source.recipe)
      if (!copy) {
        const existing = scene.prefabs.find(
          (p) =>
            !p.imported &&
            p.recipe &&
            p.recipe.species === recipe.species &&
            JSON.stringify(p.recipe) === JSON.stringify(recipe),
        )
        if (existing) return existing
      }
      const base = assetName(source).slice(0, 90)
      let name = base,
        suffix = 1
      while (names.has(name)) name = base + ' ' + ++suffix
      names.add(name)
      const p = {
        id: id(),
        name,
        ...(recipe ? { recipe } : { model: source.model }),
        ...(source.wood && { wood: source.wood }),
        ...(source.hanging && { hanging: source.hanging }),
      }
      if (source.components) p.components = structuredClone(source.components)
      prefabs.push([null, p])
      return p
    })
    if (scene.prefabs.length + prefabs.length > 512) {
      notify('This scene has reached its prefab limit.')
      return
    }
    if (prefabs.length) {
      const next = { ...scene, prefabs: [...scene.prefabs, ...prefabs.map(([, p]) => p)] }
      if (new Blob([JSON.stringify(packForBudget(next))]).size > sceneByteLimit) {
        notify('These prefabs exceed the scene save limit.')
        return
      }
    }
    return { items, prefabs }
  }
  function add() {
    const change = resolve(selected(), true)
    if (!change?.prefabs.length) return
    history.run({ prefabs: change.prefabs })
    browse('Prefabs')
  }
  $('sceneAddPrefab').onclick = add
  $('sceneMakePrefab').onclick = () => {
    clear()
    add()
  }
  function placement(prefab, point) {
    return {
      id: id(),
      prefab: prefab.id,
      position: point.toArray(),
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      ...(prefab.components && { components: structuredClone(prefab.components) }),
    }
  }
  async function importFiles(files, point) {
    if (!editable()) return
    const serial = generation,
      prefabs = [],
      assets = []
    try {
      if (files.length + current().prefabs.length > 512) throw Error('Too many prefabs.')
      let budget = sceneByteLimit
      for (const file of files) {
        const name =
          file.name
            .replace(/\.[^.]+$/, '')
            .trim()
            .slice(0, 100) || 'Imported'
        const p = { id: id(), imported: true, name }
        if ((budget -= file.size) < 0) throw Error('Choose fewer files.')
        if (/\.glb$/i.test(file.name)) {
          if (file.size > 12 * 1024 ** 2) throw Error('Choose an embedded GLB up to 12 MiB.')
          const data = encodeModel(new Uint8Array(await file.arrayBuffer()))
          const model = await models.load(data)
          if (model.clips.length) p.components = { animator: defaultAnimator() }
          p.model = data
        } else {
          if (!/\.json$/i.test(file.name) || file.size > maxProjectFileSize)
            throw Error('Choose a GLB or a TreeGen JSON tree up to 3 MiB.')
          const project = readProject(JSON.parse(await file.text()))
          if (!byName.has(project.species)) throw Error('Choose a tree recipe.')
          p.recipe = rules(project)
        }
        if (generation !== serial || !editable()) return
        prefabs.push(p)
      }
      const scene = current()
      // Resolve references only after the last await: Undo may have removed a reused model.
      const byData = new Map(scene.models.map((m) => [m.data, m.id]))
      for (const p of prefabs) {
        if (!p.model) continue
        if (!byData.has(p.model)) {
          const model = { id: id(), data: p.model }
          byData.set(model.data, model.id)
          assets.push(model)
        }
        p.model = byData.get(p.model)
      }
      const placed = point ? prefabs.map((p) => placement(p, point)) : []
      const next = {
        ...scene,
        entities: [...scene.entities, ...placed],
        prefabs: [...scene.prefabs, ...prefabs],
        models: [...scene.models, ...assets],
      }
      if (
        next.entities.length > 20000 ||
        next.models.length > 512 ||
        next.prefabs.length > 512 ||
        new Blob([JSON.stringify(packForBudget(next))]).size > sceneByteLimit
      )
        throw Error('These imports exceed the scene save limit.')
      history.run({
        models: assets.map((m) => [null, m]),
        prefabs: prefabs.map((p) => [null, p]),
        entities: placed.map((e) => [null, e]),
      })
      browse(prefabs.every((p) => p.model) ? 'Prefabs' : 'Imports')
      if (placed.length) select(placed.map((e) => e.id))
    } catch (error) {
      notify('Import failed: ' + error.message)
    } finally {
      models.retain(current().models)
    }
  }
  $('sceneImport').onclick = () => $('sceneFiles').click()
  $('sceneFiles').onchange = () => {
    const files = [...$('sceneFiles').files]
    $('sceneFiles').value = ''
    return importFiles(files)
  }
  const dock = $('sceneAssets')
  dock.ondragover = (e) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    dock.classList.add('fileOver')
  }
  dock.ondragleave = (e) => {
    if (!dock.contains(e.relatedTarget)) dock.classList.remove('fileOver')
  }
  dock.ondrop = (e) => {
    dock.classList.remove('fileOver')
    if (!e.dataTransfer.files.length) return
    e.preventDefault()
    return importFiles([...e.dataTransfer.files])
  }
  async function open() {
    const serial = ++generation
    clear()
    try {
      const list = await savedTrees()
      if (serial !== generation) return
      saved = list
        .filter((p) => byName.has(p.species))
        .map((recipe, i) => ({ key: 'saved-' + i, name: recipe.species + ' · ' + recipe.seed, recipe }))
      if (folder === 'Saved Trees') refresh()
    } catch {
      /* File import remains available without browser storage. */
    }
  }
  return {
    open,
    placement,
    importFiles,
    refresh,
    changed(command) {
      if (folder === 'In scene' || (command.prefabs?.length && ['Prefabs', 'Imports'].includes(folder)))
        refresh()
    },
    clear,
    resolve,
    selected,
    picked: () => [...chosen.values()],
    get: (key) => entries.get(key),
    close() {
      panel.hidePopover()
      generation++
    },
  }
}
