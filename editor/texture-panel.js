import { section } from './controls.js'
import { channels, textureSettings } from '../src/texture-images.js'
import { partKey } from './parts.js'
import { bareShoots } from '../src/plants/catalog.js'

async function decode(file, limit) {
  const image = await createImageBitmap(file, { colorSpaceConversion: 'none' })
  try {
    const size = Math.min(limit, Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, size, size)
    const raw = ctx.getImageData(0, 0, size, size).data
    let text = ''
    for (let i = 0; i < raw.length; i += 8192) text += String.fromCharCode(...raw.subarray(i, i + 8192))
    return { size, data: btoa(text) }
  } finally {
    image.close()
  }
}

export function texturePanel(root, recipe, notify, change) {
  const panel = section(root, 'Custom textures', 'Layers2')
  panel.open = !!recipe.images
  panel.insertAdjacentHTML(
    'beforeend',
    '<p>Use a single square image per map. Include transparency for foliage. Save JSON to keep imported images.</p>',
  )
  for (const [target, name] of [
    ['bark', 'Bark'],
    ['leaf', 'Leaf'],
    ['card', 'Branch card'],
    ['cut', 'Cut wood'],
  ]) {
    if (target === 'card' && (!recipe.branchCards || bareShoots(recipe))) continue
    if (target === 'cut' && !recipe.images?.cut && !partKey('cut', recipe)) continue
    const maps = recipe.images?.[target] ?? {}
    const box = section(panel, name, 'Layers2')
    box.open = !!recipe.images?.[target]
    if (target === 'card' && recipe.branchCards === 'off')
      box.insertAdjacentHTML('beforeend', '<p>Enable Branch cards in Shape to display this texture.</p>')
    if (target === 'cut')
      box.insertAdjacentHTML('beforeend', '<p>One image holds every cut end. Export the current maps first to see where each one sits.</p>')
    for (const [key, label] of Object.entries(channels)) {
      if ((target === 'bark' || target === 'cut') && key === 'opacity') continue
      const row = document.createElement('div')
      row.className = 'row field'
      row.textContent = label
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = 'image/png,image/jpeg,image/webp'
      input.hidden = true
      input.setAttribute('aria-label', name + ' ' + label)
      const set = (image) => {
        const images = textureSettings({ ...recipe.images, [target]: { ...maps, [key]: image } })
        change(Object.keys(images).length ? images : undefined)
      }
      const button = document.createElement('button')
      button.textContent = maps[key] ? 'Replace' : 'Import'
      button.onclick = () => input.click()
      input.onchange = async () => {
        if (!input.files.length) return
        try {
          const limit =
            target === 'bark' && !recipe.stemCount
              ? recipe.barkResolution || recipe.resolution
              : target === 'cut'
                ? recipe.resolution
                : recipe.resolution / 2
          set(await decode(input.files[0], Math.min(limit, 2048)))
        } catch (error) {
          notify(error.message)
        } finally {
          input.value = ''
        }
      }
      row.append(input, button)
      if (maps[key]) {
        const remove = document.createElement('button')
        remove.textContent = 'Remove'
        remove.onclick = () => set(null)
        row.append(remove)
      }
      box.append(row)
    }
  }
}
