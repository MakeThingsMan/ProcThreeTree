import * as T from 'three'
import { rules } from '../src/rules.js'
import { assetThumbnail } from './library.js'

// The thumbnails have transparent margins that vary with the shape of the crown.
function footprint(image) {
  const canvas = document.createElement('canvas')
  const size = (canvas.width = canvas.height = 96)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0, size, size)
  const pixels = ctx.getImageData(0, 0, size, size).data
  let top = size,
    bottom = 0,
    left = size,
    right = 0
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (pixels[(y * size + x) * 4 + 3] < 40) continue
      top = Math.min(y, top)
      if (y > bottom) {
        bottom = y
        left = x
      }
      right = x
    }
  }
  return {
    x: (left + right + 1) / (2 * size),
    y: 1 - (bottom + 1) / size,
    height: (bottom + 1 - top) / size,
  }
}

export function placementPreview({ world, camera, cache, options, catalog, invalidate }) {
  let current
  const pending = new Map()
  const loader = new T.TextureLoader()
  const plane = new T.PlaneGeometry()
  const blank = document.createElement('canvas')
  blank.width = blank.height = 1

  function dispose(ghost) {
    ghost.group.removeFromParent()
    for (const mesh of ghost.group.children) mesh.material.dispose()
    ghost.texture.dispose()
  }
  function clear() {
    if (!current) return
    dispose(current)
    current = null
    invalidate()
  }
  function prepare(choice, warm, transfer) {
    clear()
    const { source, scale, yaw } = choice
    if (!source.recipe) return
    const recipe = rules(source.recipe)
    const item = catalog.get(recipe.species)
    if (!item) return
    transfer?.setDragImage(blank, 0, 0)
    const group = new T.Group()
    group.name = 'Tree placement preview'
    group.visible = false
    world.add(group)
    const material = new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
      side: T.DoubleSide,
      alphaTest: 0.05,
    })
    const card = new T.Mesh(plane, material)
    card.visible = false
    group.add(card)
    const ghost = (current = { choice, group, card })
    ghost.texture = loader.load(assetThumbnail(item.id), (texture) => {
      if (ghost !== current && !ghost.committed) return
      const base = footprint(texture.image)
      const size = (recipe.height * scale) / base.height
      texture.colorSpace = T.SRGBColorSpace
      material.map = texture
      card.scale.set(size, size, 1)
      card.position.set((0.5 - base.x) * size, (0.5 - base.y) * size, 0)
      card.visible = group.children.length === 1
      invalidate()
    })
    if (!warm) return
    cache
      .warm(recipe, options(recipe))
      .then((model) => {
        if (!model || current !== ghost) return
        card.visible = false
        group.rotation.y = yaw
        for (const mesh of model.children) {
          const preview = new T.Mesh(
            mesh.geometry,
            new T.MeshBasicMaterial({
              map: mesh.material.map,
              side: mesh.material.side,
              transparent: true,
              alphaTest: 0.1,
              opacity: 0.6,
              depthWrite: false,
            }),
          )
          preview.scale.setScalar(scale)
          group.add(preview)
        }
        invalidate()
      })
      .catch(() => {
        // A regular build on drop reports generation errors.
      })
  }
  function move(point) {
    if (!current) return
    const { group } = current
    group.visible = !!point
    if (point) {
      group.position.copy(point)
      if (group.children.length === 1)
        group.rotation.y = Math.atan2(camera.position.x - point.x, camera.position.z - point.z)
    }
    invalidate()
  }
  function commit(choice, point, id) {
    if (current?.choice !== choice) return
    // Leave a cheap stand-in until the instanced forest contains this placement.
    const { group, card } = current
    for (const mesh of [...group.children]) {
      if (mesh === card) continue
      mesh.material.dispose()
      group.remove(mesh)
    }
    card.visible = !!card.material.map
    move(point)
    current.committed = true
    pending.set(id, current)
    current = null
  }
  function finish(present) {
    for (const [id, ghost] of pending) {
      if (present?.has(id)) continue
      ghost.committed = false
      dispose(ghost)
      pending.delete(id)
    }
  }
  return { prepare, move, clear, commit, finish }
}
