import { shaderKey, shaderSize } from '../src/shader/schema.js'
import { geometryKeys, leafMapKeys, barkMapKeys, cutMapKeys } from '../src/designer.js'
import { cutEnds, cutSize } from '../src/cut-wood.js'
import { conditionMaterial } from '../src/conditions.js'
import { autumnMix } from '../src/autumn.js'
import { growthParameters } from '../src/growth.js'
import * as T from 'three'
import { meshAtlas, usesBranchCards } from '../src/plants/catalog.js'
import { shootScale } from '../src/plants/shrub-shoot.js'
import { grow } from '../src/grow.js'
import { generateMaps, createMaps } from '../src/maps.js'

// Dependency lists are also the cache keys. A change to a colour that influences
// vertex tint must invalidate geometry as well as the corresponding texture.
const fields = {
  geometry: (
    'species seed habit variant planes coastalExposure windAngle detail curveRes ringRes ' +
    'bark barkType barkScale scars development leanZ height heightMode radius bend ' +
    'trunkNoise trunkNoiseScale trunkSmooth lean flare surfaceRoots branches start spread ' +
    'lift twist forks tipRadius irregularity density leafSize droop shape leaf tips variation weathering'
  ).split(' '),
  bark: (
    'species seed resolution barkResolution bark barkType barkDevelopment ridges ' +
    'roughness weathering lichen scars'
  ).split(' '),
  leaf: 'species seed resolution shape leaf tips spots veins'.split(' '),
}
const meshFields = {
  geometry: [...fields.geometry, ...geometryKeys],
  bark: [...fields.bark, ...barkMapKeys],
  leaf: [
    ...fields.leaf,
    ...leafMapKeys,
    'development',
    'habit',
    'transmission',
    'underside',
    'undersideMix',
  ],
}
const planeFields = {
  geometry: fields.geometry,
  leaf: [...fields.leaf, 'roughness'],
}
const stoneFields = {
  geometry: 'species seed variant detail height width depth roundness fractures layers pores'.split(' '),
  bark: (
    'species seed variant resolution matrix mineral roundness fractures layers pores ' +
    'relief roughness grain lichen'
  ).split(' '),
}
const natureFields = {
  geometry: 'species detail seed variant spread lean height variation leaf tips'.split(' '),
  leaf: 'species seed resolution roughness veins'.split(' '),
}
// End grain has a part of its own, so sliders for bark or height leave it alone.
export const parts = [...Object.keys(fields), 'cut']
// Workers need the original layer targets to select the atlas, not their pixel data.
export function workerRecipe({ paint, ...source }) {
  if (source.legacyBranchCards)
    source.paint = { cardAtlas: paint.cardAtlas, textures: paint.textures.map(({ target }) => ({ target })) }
  return source
}
function imageKey(part, { images, stemCount }) {
  if (!images || part === 'geometry') return ''
  const sets = part === 'leaf' ? [images.leaf, images.card, stemCount && images.bark] : [!stemCount && images.bark]
  return sets.some(Boolean) ? '|images:' + JSON.stringify(sets) : ''
}

// Without any cut or broken end there is nothing to prepare.
export const empty = (part, key) => part === 'cut' && !key
function cutKey(recipe) {
  if (recipe.asset || recipe.planes) return ''
  const p = conditionMaterial(growthParameters(recipe))
  const ends = cutEnds(p)
  return ends && [ends, cutSize(p, ends), p.species, p.seed, p.habit, p.bark, p.youngBark, ...cutMapKeys.map((k) => p[k]), recipe.images?.cut && JSON.stringify(recipe.images.cut)].join('|')
}

export function partKey(part, recipe) {
  if (part === 'cut') return cutKey(recipe)
  const base =
    sourceKey(part, recipe) +
    imageKey(part, recipe) +
    (part !== 'geometry' && recipe.shader?.output?.[part + 'Size']
      ? '|size:' + shaderSize(recipe, part)
      : '')
  const key = shaderKey(recipe.shader, part === 'geometry' ? 'vertex' : part)
  return key ? base + '|shader:' + key : base
}
function sourceKey(part, recipe) {
  if (recipe.asset === 'rock') {
    if (part === 'leaf') return 'stone-empty'
    return 'stone|' + stoneFields[part].map((k) => recipe[k]).join('|')
  }
  if (recipe.asset === 'nature') {
    if (part === 'bark') return 'cutout'
    if (recipe.stemCount) {
      const keys = part === 'geometry' ? [...natureFields.geometry, ...geometryKeys, 'stemCount',
        'stemThickness', 'branchCount', 'subBranches', 'bladeCount', 'bladeScale']
        : [...natureFields.leaf, ...leafMapKeys, 'leaf', 'tips']
      return 'bamboo|' + keys.map((key) => recipe[key]).join('|')
    }
    return 'nature|' + natureFields[part].map((k) => recipe[k]).join('|')
  }
  if (part === 'bark' && recipe.planes) return 'cutout'
  recipe = growthParameters(recipe)
  if (part !== 'geometry') recipe = conditionMaterial(recipe)
  // Later autumn edits change vertex colours only. Reuse the leaf atlas.
  if (part === 'leaf' && recipe.autumn) recipe = { ...recipe, autumn: autumnMix(recipe) }
  const keys = recipe.planes ? planeFields[part] : meshFields[part]
  const values = keys.map((k) =>
    part === 'bark' && k === 'resolution' ? recipe.barkResolution || recipe.resolution : recipe[k],
  )
  if (part !== 'bark' && recipe.frondWidth)
    values.push(recipe.frondWidth, recipe.frondArch, recipe.unfurl)
  if (part === 'leaf' && recipe.planes) values.push(recipe.variant, recipe.density, recipe.variation)
  if (part !== 'bark' && recipe.patchCards) values.push('cards' + recipe.patchCards)
  if (part === 'leaf' && meshAtlas(recipe)) values.push(recipe.detail)
  if (part === 'leaf' && usesBranchCards(recipe))
    values.push(recipe.detail, recipe.bark, recipe.youngBark, recipe.organDensity, recipe.organSize, shootScale(recipe))
  return (
    values.join('|') +
    (part === 'geometry' && (recipe.leafRounding || recipe.crownShade !== undefined)
      ? `|light${recipe.leafRounding}:${recipe.crownShade}`
      : '') +
    (part === 'geometry' && recipe.baseRoots ? '|roots' + recipe.baseRoots : '') +
    (part !== 'bark' && recipe.cardSpan ? '|' + recipe.cardSpan : '') +
    (part === 'geometry' && recipe.branchSketch
      ? '|sketch:' + JSON.stringify(recipe.branchSketch)
      : '') +
    (recipe.phenology ? '|day' + JSON.stringify(recipe.phenology) : '') +
    (recipe.prairieMesh && part !== 'bark' ? '|prairieMesh' : '') +
    (part === 'geometry' && recipe.growth ? '|' + JSON.stringify(recipe.growth) : '') +
    (recipe.epiphytes && part !== 'bark'
      ? '|mounts' + (part === 'geometry' ? JSON.stringify(recipe.epiphytes) : '')
      : '') +
    (recipe.deadStubs && part === 'geometry' ? '|stubs' + JSON.stringify(recipe.deadStubs) : '') +
    (recipe.rootSite && part === 'geometry' ? '|site' + JSON.stringify(recipe.rootSite) : '')
  )
}

export function packGeometry(g, transfer) {
  g.computeBoundingBox()
  const { min, max } = g.boundingBox
  return {
    meshlets:
      g.meshlets && Object.fromEntries(Object.entries(g.meshlets).map(([key, a]) => [key, transfer(a)])),
    bounds: [...min, ...max],
    branchLayout: g.branchLayout,
    rootBuds: g.rootBuds,
    lodGrids: g.lodGrids && transfer(g.lodGrids),
    tipCaps: g.tipCaps && transfer(g.tipCaps),
    tipSources: g.tipSources && transfer(g.tipSources),
    rigLinks: g.rigLinks && transfer(g.rigLinks),
    leafFrames: g.leafFrames && transfer(g.leafFrames),
    rigDetails: g.rigDetails && transfer(g.rigDetails),
    userData: g.userData,
    index: transfer(g.index.array),
    attribs: Object.entries(g.attributes).map(([name, a]) => [
      name,
      transfer(a.array),
      a.itemSize,
      a.normalized,
    ]),
  }
}

export function packMaps(maps, transfer) {
  const data = {}
  for (const [name, texture] of Object.entries(maps)) data[name] = transfer(texture.image.data)
  if (maps.albedo.mipmaps.length)
    data.mips = maps.albedo.mipmaps.slice(1).map((mip) => transfer(mip.data))
  return data
}

export function prepare(part, recipe) {
  const buffers = []
  const transfer = (a) => {
    buffers.push(a.buffer)
    return a
  }
  if (part === 'geometry') {
    const { wood, foliage, leaves } = grow(recipe)
    return {
      data: { wood: packGeometry(wood, transfer), foliage: packGeometry(foliage, transfer), leaves },
      buffers,
    }
  }
  const maps = generateMaps(recipe, part)
  return { data: maps && packMaps(maps, transfer), buffers }
}

export function hydrate(part, recipe, data) {
  if (!data) return null
  if (part !== 'geometry')
    return createMaps(
      data,
      Math.sqrt(data.albedo.length / 4),
      recipe.asset === 'rock' && part === 'bark' ? 'stone' : part,
    )
  function unpack({
    bounds,
    index,
    attribs,
    meshlets,
    userData,
    branchLayout,
    rootBuds,
    lodGrids,
    tipCaps,
    tipSources,
    rigLinks,
    rigDetails,
    leafFrames,
  }) {
    const g = new T.BufferGeometry()
    for (const [name, array, n, normalized] of attribs)
      g.setAttribute(name, new T.BufferAttribute(array, n, normalized))
    if (meshlets) g.meshlets = meshlets
    if (branchLayout) g.branchLayout = branchLayout
    if (rootBuds) g.rootBuds = rootBuds
    if (lodGrids) g.lodGrids = lodGrids
    if (tipCaps) g.tipCaps = tipCaps
    if (tipSources) g.tipSources = tipSources
    if (rigLinks) g.rigLinks = rigLinks
    if (leafFrames) g.leafFrames = leafFrames
    if (rigDetails) g.rigDetails = rigDetails
    if (userData) g.userData = userData
    g.setIndex(new T.BufferAttribute(index, 1))
    g.boundingBox = new T.Box3(new T.Vector3().fromArray(bounds), new T.Vector3().fromArray(bounds, 3))
    g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere())
    return g
  }
  const wood = unpack(data.wood),
    foliage = unpack(data.foliage)
  return {
    wood,
    foliage,
    leaves: data.leaves,
    bounds: wood.boundingBox.clone().union(foliage.boundingBox),
  }
}
