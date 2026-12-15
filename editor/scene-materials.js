import { shaderGraph } from '../src/shader/schema.js'
import { svg } from './icons.js'
import { modelMaterials, surfaceStage } from './scene-materials-bake.js'

const materialLimit = 512

export function readMaterials(value = []) {
  if (!Array.isArray(value) || value.length > materialLimit) throw Error('Invalid scene material list.')
  const ids = new Set()
  return Array.from(value, (asset) => {
    if (
      !asset ||
      typeof asset !== 'object' ||
      Array.isArray(asset) ||
      Object.keys(asset).some((key) => !['id', 'name', 'graph'].includes(key)) ||
      typeof asset.id !== 'string' ||
      !/^[\w-]{1,80}$/.test(asset.id) ||
      ids.has(asset.id) ||
      !asset.graph ||
      typeof asset.graph !== 'object'
    )
      throw Error('Invalid or duplicate scene material.')
    ids.add(asset.id)
    const graph = shaderGraph(asset.graph)
    const { name = graph.name } = asset
    if (typeof name !== 'string' || !name.trim() || name.length > 54 || /[\x00-\x1f]/.test(name))
      throw Error('Invalid material name.')
    return { id: asset.id, name: name.trim(), graph }
  })
}

// Resolve after prefab/instance overrides so clearing the link restores the original shader.
export function materialRecipe(scene, entity, recipe) {
  if (!entity.materialId || !recipe) return recipe
  const asset = scene.materials?.find((item) => item.id === entity.materialId)
  return asset ? { ...recipe, shader: asset.graph } : recipe
}

export function materialLinks(entities, materialId) {
  return entities
    .filter((entity) => entity.materialId !== materialId)
    .map((entity) => {
      const next = { ...entity }
      if (materialId) next.materialId = materialId
      else delete next.materialId
      return [entity, next]
    })
}

export function install(ctx) {
  const models = modelMaterials(ctx)
  const panel = document.createElement('details')
  panel.open = true
  panel.innerHTML = `
    <summary>${svg('Palette')} Materials</summary>
    <label><span></span><select></select></label>
    <div class="dockActions">
      <button type="button"></button>
      <button type="button">${svg('GitFork')} Edit graph</button>
      <button type="button" aria-label="Delete material">${svg('Trash2')}</button>
    </div>
    <div class="sceneField" role="status"></div>`
  ctx.inspector.append(panel)
  const label = panel.querySelector('label span')
  const picker = panel.querySelector('select')
  const [create, edit, remove] = panel.querySelectorAll('button')
  const status = panel.querySelector('[role=status]')
  const selection = () => ctx.selected().filter((item) => item.prefab)
  const assets = () => ctx.current().materials ?? []
  const picked = () => assets().find((asset) => asset.id === picker.value)
  const linked = (id) => ctx.current().entities.filter((entity) => entity.materialId === id)
  let browsing, dialog

  function refresh() {
    const items = selection()
    const list = assets()
    const assigned = items[0]?.materialId
    const mixed = items.some((entity) => entity.materialId !== assigned)
    label.textContent = items.length ? 'Assigned' : 'Scene asset'
    picker.replaceChildren()
    if (mixed) {
      const option = new Option('Mixed', '(mixed)')
      option.disabled = true
      picker.add(option)
    }
    if (items.length || !list.length) picker.add(new Option(items.length ? 'Original' : 'None', ''))
    const names = new Map()
    for (const { name, id } of list) {
      const index = (names.get(name) ?? 0) + 1
      names.set(name, index)
      picker.add(new Option(index === 1 ? name : name + ' (' + index + ')', id))
    }
    if (items.length) picker.value = mixed ? '(mixed)' : (assigned ?? '')
    else if (list.some((asset) => asset.id === browsing)) picker.value = browsing
    const asset = picked()
    const playing = ctx.playing()
    picker.disabled = playing || !list.length
    create.textContent = items.length ? 'New & assign' : 'New graph'
    create.disabled = playing || list.length >= materialLimit
    edit.disabled = remove.disabled = playing || !asset
    const users = asset ? linked(asset.id) : []
    const count = users.length + (users.length === 1 ? ' instance' : ' instances')
    edit.title = 'Edit shared graph for ' + count
    remove.title = 'Delete material and restore originals on ' + count
    status.hidden = !asset
    if (!asset) return
    const { prefabs } = ctx.current()
    const staticIds = new Set(prefabs.filter((p) => p.model).map((p) => p.id))
    const stage = surfaceStage(asset.graph)
    const glb = { leaf: 'Foliage', bark: 'Bark' }[stage] ?? 'Original maps'
    status.textContent = count + (users.some((e) => staticIds.has(e.prefab)) ? ' · GLB · ' + glb : '')
  }

  picker.onchange = () => {
    const id = picked()?.id
    browsing = id
    const entities = materialLinks(selection(), id)
    if (entities.length) ctx.run({ entities })
    else refresh()
  }

  function commit(list, entities = []) {
    const settings = { materials: [assets(), list] }
    ctx.run(entities.length ? { settings, entities } : { settings })
  }

  remove.onclick = () => {
    const asset = picked()
    if (!asset) return
    commit(
      assets().filter((item) => item !== asset),
      materialLinks(linked(asset.id)),
    )
  }

  async function open(asset) {
    const scene = ctx.current()
    const items = selection()
    try {
      // The existing editor imports browser-only CSS. Load it only on interaction so scene
      // validation stays usable in Node. A graph-bearing recipe gives it its own preview tree.
      const { shaderEditor } = await import('./shader/editor.js')
      if (ctx.playing() || scene !== ctx.current() || document.querySelector('dialog[open]')) return
      const prefabs = new Map(scene.prefabs.map((p) => [p.id, p.recipe]))
      const source = items.map((e) => e.override ?? prefabs.get(e.prefab)).find(Boolean)
      const shader = shaderGraph(asset?.graph ?? source?.shader ?? 'anime')
      shader.name = asset?.name ?? 'Material ' + (assets().length + 1)
      const recipe = { species: 'English Oak', resolution: 256, ...source, shader }
      shaderEditor(
        { recipe, name: recipe.species + ' · Scene material' },
        {
          apply(value) {
            if (ctx.playing() || scene !== ctx.current())
              throw Error('Scene changed. Reopen the material.')
            if (!value && !asset) return
            const graph = value ?? { version: 1, name: asset.name }
            const [next] = readMaterials([{ id: asset?.id ?? ctx.id(), graph }])
            browsing = next.id
            if (asset) commit(assets().map((item) => (item === asset ? next : item)))
            else commit([...assets(), next], materialLinks(items, next.id))
          },
          close() {
            dialog = null
          },
        },
      )
      dialog = document.getElementById('shaderDialog')
    } catch (error) {
      ctx.notify(error.message)
    }
  }
  create.onclick = () => open()
  edit.onclick = () => open(picked())

  return {
    refresh,
    apply: models.apply,
    exit() {
      dialog?.close()
      models.clear()
    },
  }
}
