import { customOrgan, organShape } from '../src/designer.js'
import { foliageProfile } from '../src/foliage.js'
import { plantKind } from '../src/catalog.js'
import { presets } from '../src/rules.js'
import { treeFlower } from '../src/tree-flowers.js'
import { floweringShape, fruitShape, hasPatchMesh } from '../src/plants/catalog.js'

export function hasFruit(recipe) {
  const shape = organShape(recipe)
  return (
    fruitShape(shape) ||
    (recipe.organ === 'native' && shape === 'bloom' && foliageProfile(recipe).axillary === 'longstalk')
  )
}

// Keep the catalogue measurements and the first model opened by the editor in sync.
export function specimenDetail(name, profile = 'full') {
  if (profile !== 'full') return 'balanced'
  const shape = presets[name]?.shape
  if (
    ['Common Ninebark', 'American Elderberry', 'Black Chokeberry'].includes(name) ||
    hasPatchMesh(name) ||
    (plantKind[name] === 'tree' &&
      (floweringShape(shape) || fruitShape(shape) || customOrgan(presets[name]) || !!treeFlower({ ...presets[name], species: name })))
  )
    return 'closeup'
  return 'balanced'
}
