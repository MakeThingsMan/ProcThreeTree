import { createForestModel } from '../../src/forest/model.js'
import { packGeometry, packMaps } from '../parts.js'
import { bakeLevels } from '../../src/forest/orbit.js'

self.onmessage = ({ data: { input, options } }) => {
  try {
    if (options.bake) {
      self.postMessage({ result: bakeLevels(input, options) })
      return
    }
    const tree = createForestModel(input, options)
    const buffers = []
    function transfer(array) {
      buffers.push(array.buffer)
      return array
    }
    const pack = (level) => ({
      wood: packGeometry(level.children[0].geometry, transfer),
      foliage: packGeometry(level.children[1].geometry, transfer),
      leaves: level.stats.leaves,
    })
    self.postMessage(
      {
        recipe: tree.recipe,
        geometry: pack(tree),
        reductions: tree.reductions?.map(pack),
        orbitErrors: tree.orbitErrors,
        bark: packMaps(tree.maps.bark, transfer),
        leaf: packMaps(tree.maps.leaf, transfer),
        cut: tree.maps.cut && packMaps(tree.maps.cut, transfer),
      },
      [...new Set(buffers)],
    )
    tree.dispose()
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
