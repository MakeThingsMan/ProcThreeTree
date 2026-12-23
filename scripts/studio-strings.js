import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { parseAst } from 'vite'
import {
  assetCatalog,
  assetTags,
  assetTagGroups,
  countryCatalog,
  brazilBiomes,
  madagascarCollections,
  ecuadorCollections,
} from '../src/catalog.js'
import { natureKinds, newGroups } from '../src/nature/catalog.js'
import { treeGroups } from '../src/plants/tree-records.js'
import { palettes } from '../src/plants/field.js'
import { regions } from '../src/plants/regions.js'
import { studyReference } from '../src/studies/index.js'
import { hangingPlants, hangingStyles } from '../src/hanging/plants.js'
import { options } from '../src/rules.js'
import { countryPalettes, natureCollections } from '../editor/catalog.js'
import { blueprintNodes } from '../editor/scene-blueprints-runtime.js'

const strings = new Map()
const title = (s) => s.replaceAll('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
const read = (path) => readFileSync(path, 'utf8')
function add(text, group = 'ui') {
  if (typeof text !== 'string') return
  text = text.replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim()
  if (!/[a-z]{2}/i.test(text.normalize('NFD').replace(/\p{M}/gu, '')) || strings.has(text) || /[<>`]|https?:|TREEGEN_VERSION_TOKEN/.test(text))
    return
  if (
    text.length > 500 ||
    /^[.#/]|^[\w-]+\.(?:js|zip|glb|css|png|json|webp|jpg|treegen|html)$/i.test(text)
  )
    return
  if (/^[a-zA-Z]+[A-Z][a-z]+[A-Za-z]*\d*$/.test(text) || /^[A-Z\d_]+$/.test(text)) return
  if (
    /[{}"]|(?:^| )(?:uniform|attribute|varying|vec[234]|map_\w+|newmtl|serializedVersion|row field|resizeGrip|[0-9a-f]{6} [0-9a-f]{6})\b/.test(
      text.replace(/\{\d\}/g, ''),
    )
  )
    return
  if (/^(sg-|Key[A-Z]$|\(pointer:|float |(?:const|let|var) |Axis3d|Redo2|Undo2)/.test(text)) return
  if (text.includes('=') && text !== 'Light = raised' && !text.includes('“leafCurl=0.2”')) return
  if (
    /^(?:X-(?:Error|Request|TreeGen)|EXT_|Grid3x3|Rotate3d|Trash2|px\) scale\(|\(prefers-|README\.|IMPORT\.|BlenderCLI|https?:|aria-)/.test(
      text,
    )
  )
    return
  if (
    /^[-\w.]+(?:_\w+|\.png|\.zip)|^[-.](?:\w|\{)|^([a-zA-Z]+ ){7,}[a-zA-Z]+$/.test(text) &&
    !/[A-Z]/.test(text[0])
  )
    return
  if (
    /^(?:bp-|TreeGen-|TREEGEN_|Hanging plants leaf$|LOD\{0\}|Morph_|Node_|species seed |bark barkType |leaf leafSize |[a-z]+ [a-z]+[A-Z][a-z]+$|mtllib |noopener noreferrer|export default factory|WEBGL_|null$|nil$)/.test(
      text,
    )
  )
    return
  if (/\{\d\}/.test(text)) {
    if (/^\{0\}[A-Z]|\{0\}px \{0\}px/.test(text)) return
    if (/\{\d\}\s*\{\d\}/.test(text) || text.replace(/\{\d\}/g, '').trim().length < 2) return
    let i = 0
    text = text.replace(/\{\d\}/g, () => `{${i++}}`)
    group = 'message'
  }
  if (!strings.has(text)) strings.set(text, group)
}
function markup(html, page = false) {
  const value = (s) => s.replaceAll('&amp;', '&').replaceAll('&nbsp;', ' ').replaceAll('&quot;', '"')
  function label(raw) {
    const text = value(raw).replace(/\s+/g, ' ').trim()
    // Literal page labels (including file extensions and format names) need
    // no JS identifier heuristics. Ignore the build-time version stamp.
    if (page && /[a-z]/i.test(text) && !text.includes('TREEGEN_VERSION_TOKEN')) strings.set(text, 'ui')
    else add(text)
  }
  for (const [, attr] of html.matchAll(
    /(?:aria-label|aria-description|label|title|placeholder|alt)="([^"]+)"/g,
  ))
    label(attr)
  for (const part of html.replace(/@([A-Z]\w*)/g, '<i>').split(/<[^>]*>/)) {
    if (part.includes('{0}')) add(value(part))
    for (const s of part.split(/\{\d\}/)) label(s)
  }
}
const string = (node) => node?.type === 'Literal' && typeof node.value === 'string'
const concat = (node) => node?.type === 'BinaryExpression' && node.operator === '+'
function pattern(node) {
  if (string(node)) return node.value
  if (node.type === 'TemplateLiteral') return node.quasis.map((q) => q.value.cooked).join('{0}')
  if (concat(node)) return pattern(node.left) + pattern(node.right)
  return '{0}'
}
function visit(node, parent, errorsOnly) {
  if (!node?.type) return
  const call = node.callee?.name ?? node.callee?.property?.name
  if (errorsOnly && /Error$/.test(call)) errorsOnly = false
  if (
    !errorsOnly &&
    (string(node) || node.type === 'TemplateLiteral' || (concat(node) && !concat(parent)))
  ) {
    const text = pattern(node)
    const fn = parent.callee?.name ?? parent.callee?.property?.name
    if (/<(?:\/?[a-z]+|!doctype)\b/i.test(text)) markup(text)
    else if (
      ![
        'svg',
        'createElement',
        'querySelector',
        'querySelectorAll',
        'getElementById',
        '$',
        'closest',
        'matches',
        'getAttribute',
        'addEventListener',
      ].includes(fn) &&
      !['className', 'id'].includes(parent.left?.property?.name) &&
      (/[A-Z]/.test(text[0]) ||
        /\s[a-z]|[a-z]\s/i.test(text) ||
        ['textContent', 'title', 'placeholder'].includes(parent.left?.property?.name))
    )
      add(text)
  }
  for (const v of Object.values(node)) {
    if (Array.isArray(v)) for (const child of v) visit(child, node, errorsOnly)
    else if (v?.type) visit(v, node, errorsOnly)
  }
}
markup(read('editor/index.html').replace(/<!--[\s\S]*?-->/g, ''), true)
for (const s of [
  'Language',
  'Automatic',
  'Preset statistics',
  'Preset',
  'Settings saved.',
  'Discard this paint session?',
  'Discard unapplied Blueprint changes?',
  'Blender bakes 5 seconds at 30 fps without keyboard input. Interactive controls and camera switching will not run. Continue?',
  'Search',
  'Tree',
  'Trees',
  'Draw calls',
  'Triangles',
  'Game triangles',
  'Mobile triangles',
  'Default',
  'Position',
  'Rotation',
  'Germany',
  'English',
  'Spanish',
  'Chinese',
  'Japanese',
  'German',
  'Remove filter',
  'Filter by',
  'History',
  'New scene',
  'View',
  'Trees per dab',
  'Sway {0} / {1} Hz · Primary flutter {2}–{3} Hz at this speed.',
  'Blades',
  'Fronds',
  'Stems',
  'Planes',
  'Surfaces',
  'Tris',
  'Cards',
  'Shoots',
  'Objects',
  'Instances',
  '{0} objects',
  '{0} prefabs',
  '{0} m terrain',
  '{0} selected',
  '{0} attached.',
  '{0} placements',
  '{0} triangles',
  '{0} game triangles',
  '{0} mobile triangles',
  '{0} leaves',
  '{0} draws',
  'Drag to move',
  'F to frame',
  'Delete to remove',
  'Right-drag to look',
  'Hold right mouse + WASD to fly',
  'Brush',
  'Airbrush',
  'Mixer',
  'Smudge',
  'Blur',
  'Eraser',
  'Sample',
  'Orbit',
  'Bark',
  'Leaves',
  'Leaf',
  'Root',
  'Roots',
  'Join',
  'Bloom',
  'Fruit',
  'Layer {0}',
  'Bark {0}',
  'Leaves {0}',
  'Mesh',
  'Scene',
  'Library',
  'File',
  'Edit',
  'Share',
  'Save',
  'Reset',
  'Yes',
  'No',
  'Open',
  'Close',
  'Delete {0} and detach it from {1} items?',
  '{0} of {1}',
  '{0} trees',
  '{0} instances',
  '{0} m high',
  '{0} m wide',
  '{0} ms build',
  '{0} branches',
  'Seed {0}',
  'LOD {0}',
  'Baking {0} / {1} views…',
  'Save {0} capsules as JSON',
  'Hide {0} settings',
  'Show {0} settings',
  'Filter by {0}',
  'Remove tag {0}',
  'Remove {0}',
  'Download {0}',
  'Select {0}',
  'Preview {0}',
  'Describe one tree in English. Try “A tall pine with birch bark”.',
  'Normal blend',
  '{0} yr',
  '{0} tris',
])
  add(s)
for (const spec of Object.values(blueprintNodes)) {
  add(spec.label)
  for (const [key, value] of Object.entries({ ...spec.params, ...spec.inputs })) {
    add(title(key))
    if (Array.isArray(value)) for (const name of value) add(title(name))
  }
}
for (const dir of ['editor', 'src']) {
  for (const file of readdirSync(dir, { recursive: true })
    .map((s) => s.replaceAll('\\', '/'))
    .sort()) {
    if (!file.endsWith('.js') || /^(locales\/|standalone|studies\/observations)/.test(file)) continue
    const path = `${dir}/${file}`
    visit(
      parseAst(read(path)),
      null,
      dir === 'src'
        ? !['shader/schema.js', 'shader/presets.js', 'studies/index.js'].includes(file)
        : /^(engines\/|tree-prompt\/(?!ui))/.test(file),
    )
  }
}
for (const s of [...Object.keys(assetTagGroups), ...Object.values(natureKinds)]) add(s, 'library')
for (const groups of [
  countryPalettes,
  countryCatalog,
  newGroups,
  natureCollections,
  brazilBiomes,
  madagascarCollections,
  ecuadorCollections,
])
  for (const { label } of Object.values(groups)) add(label, 'library')
for (const [name] of Object.values(treeGroups)) add(name, 'library')
for (const [, label] of [...regions, ...palettes]) add(label, 'library')
for (const asset of assetCatalog) {
  // Keep pre-Bohemia keys stable. New names and notes stay together even
  // when their English wording changes.
  const key = asset.id >= 1737 ? `asset.${asset.id}` : null
  add(asset.name, key ? `${key}.name` : 'asset')
  add(asset.alias, 'asset')
  add(asset.type, 'library')
  add(studyReference(asset.name).note, key ? `${key}.note` : 'reference')
  for (const variant of asset.variants) add(title(variant), 'library')
}
for (const { name } of hangingPlants) add(name, 'library')
for (const style of hangingStyles) add(style, 'option')
for (const tag of assetTags) add(title(tag), 'tag')
for (const [key, values] of Object.entries(options)) {
  if (['leafSource', 'barkSource', 'species'].includes(key)) continue
  for (const v of values) if (typeof v === 'string') add(title(v), 'option')
}

const pack = {}
for (const [s, group] of strings) {
  const slug = s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .match(/[a-z0-9]+/g)
    ?.slice(0, 8)
    .join('_')
  if (!slug) continue
  let key = group.includes('.') ? group : group + '.' + slug
  if (pack[key]) key += '_' + createHash('sha256').update(s).digest('hex').slice(0, 8)
  pack[key] = s
}
const path = 'editor/locales/en-US.json'
const data =
  JSON.stringify(
    Object.fromEntries(Object.entries(pack).sort(([a], [b]) => (a < b ? -1 : 1))),
    null,
    2,
  ) + '\n'
if (process.argv.includes('--check')) {
  if (read(path) !== data)
    throw Error('Regenerate the Studio language catalog with node scripts/studio-strings.js')
} else writeFileSync(path, data)
