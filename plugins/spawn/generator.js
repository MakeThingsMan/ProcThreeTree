import { grow } from '../../src/grow.js'
import { rules } from '../../src/rules.js'
import { leafWind } from '../../src/leaf-wind.js'
import { growthParameters } from '../../src/growth.js'
import { generateMaps } from '../../src/maps.js'
import { createMeshLOD } from '../../src/lod.js'
import { assetCatalog, variantRecipe } from '../../src/catalog.js'
import { nativeLeaf } from '../../src/plants/native-leaves.js'
import { usesBranchCards, plantKind, isTreeMesh } from '../../src/plants/catalog.js'
import { branchCardTiles } from '../../src/plants/gum-spray.js'
import { foliageProfile } from '../../src/foliage.js'
import { organShape } from '../../src/designer.js'
import { treeFlower } from '../../src/tree-flowers.js'
import { isRigid } from '../../src/nature/catalog.js'
import { cutEnds } from '../../src/cut-wood.js'
import { specimenDetail } from '../../editor/detail.js'
import { Mesh, Color } from 'three'
export { assetCatalog, createMeshLOD }
const byId = new Map(assetCatalog.map((a) => [a.id, a]))

// The same steps as ThreeJSTreeGen, without its Three.js materials.
export function createModel(input) {
  const recipe = rules(input),
    parameters = { ...growthParameters(recipe) }
  const { wood, foliage, leaves } = grow(recipe)
  leafWind(foliage, leaves, parameters)
  const children = [
    ['bark', wood],
    ['leaf', foliage],
  ].map(([name, geometry]) => Object.assign(new Mesh(geometry), { name }))
  return {
    recipe,
    parameters,
    children,
    name: parameters.species,
    stats: { leaves, triangles: (wood.index.count + foliage.index.count) / 3 },
  }
}
export function recipeOf(id, variant, seed, resolution) {
  const item = byId.get(id)
  if (!item) return null
  // The Studio's own rule for which models it opens as full plants rather than cards.
  return {
    species: item.name,
    detail: specimenDetail(item.name),
    ...variantRecipe(item, item.variants?.[variant]),
    seed,
    ...(resolution && item.kind !== 'rock' ? { resolution } : {}),
  }
}
export function paint(model) {
  const maps = { bark: generateMaps(model.recipe, 'bark'), leaf: generateMaps(model.recipe, 'leaf') }
  if (cutEnds(model.parameters)) maps.cut = generateMaps(model.recipe, 'cut')
  return maps
}
// How TreeGen's own material treats this model's leaves, as numbers for one shader.
// Half the trunk's width about a meter up, or 0 for what has no single trunk.
function trunk(model) {
  const { position: p } = model.children[0].geometry.attributes,
    all = []
  if (model.parameters.height < 2.5) return 0
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) > 0.3 && p.getY(i) < 1.5) all.push(Math.hypot(p.getX(i), p.getZ(i)))
  if (!all.length) return 0
  const r = all.sort((a, b) => a - b)[Math.floor(all.length * 0.6)]
  return r < Math.min(1.6, 0.12 * model.parameters.height) ? r : 0
}
export function look(model) {
  const p = model.parameters,
    native = nativeLeaf(p),
    cards = usesBranchCards(p)
  const geometry = model.children[1].geometry
  let tufts = 0
  if (geometry.userData.coniferShoots || ['kanuka', 'rangiora'].includes(foliageProfile(p).marks))
    tufts = 1
  else if (cards && plantKind[p.species] === 'shrub') {
    const tiles = branchCardTiles(p, organShape(p))
    tufts = tiles.includes(2) ? 2 : tiles.includes(3) ? 3 : 4
  }
  const panel = !native ? 0 : native.herb ? 3 : cards && !p.legacyBranchCards ? 1 : 2
  const petals =
    treeFlower(p) || (foliageProfile(p).axillary === 'ulmo' && organShape(p) === 'bloom')
      ? isTreeMesh(p)
        ? 2
        : 1
      : 0
  const under = new Color(p.underside ?? '#ffffff')
  return {
    trunk: trunk(model),
    under: [under.r, under.g, under.b, p.undersideMix ?? 0],
    transmission: p.transmission ?? 1,
    height: p.height,
    wind: isRigid(p) ? 0 : p.asset === 'nature' ? Math.min(1, p.height * 0.55) : 1,
    tufts,
    panel,
    petals,
  }
}
