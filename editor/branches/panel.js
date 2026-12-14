import { svg } from '../icons.js'
import './style.css'
export const $ = (id) => document.getElementById(id)
export const presets = {
  leafy: { width: 1, taper: 0.06, shoots: 9, reach: 1, foliage: 1 },
  twig: { width: 0.55, taper: 0.05, shoots: 2, reach: 0.65, foliage: 0.72 },
  bare: { width: 1.2, taper: 0.11, shoots: 0, reach: 1, foliage: 0 },
}
const fields = [
  ['width', 'Thickness', 0.2, 3, 0.05],
  ['taper', 'Tip width', 0.01, 0.8, 0.01],
  ['shoots', 'Side shoots', 0, 16, 1],
  ['reach', 'Shoot length', 0.2, 2, 0.05],
  ['foliage', 'Foliage', 0, 2, 0.05],
]
function range([key, title, min, max, step], actions) {
  const label = document.createElement('label')
  label.textContent = title
  const input = document.createElement('input'),
    output = document.createElement('output')
  Object.assign(input, { type: 'range', min, max, step, id: 'pencil-' + key })
  input.setAttribute('aria-label', title)
  const update = () => {
    input.style.setProperty('--pct', (100 * (input.value - min)) / (max - min) + '%')
    output.textContent = key === 'shoots' ? input.value : Math.round(100 * input.value) + '%'
  }
  input.oninput = update
  input.onchange = () => actions.set(key, +input.value)
  label.append(input, output)
  $('pencilFields').append(label)
  return (brush) => {
    input.value = brush[key]
    input.disabled = key === 'reach' && !brush.shoots
    update()
  }
}
export function branchPanel(actions) {
  const ranges = fields.map((f) => range(f, actions))
  const presetButtons = [...$('pencilPresets').children]
  for (const b of presetButtons) b.onclick = () => actions.preset(b.dataset.brush)
  const buttons = {
    New: actions.ground,
    Ground: actions.ground,
    Draw: () => actions.mode(false),
    Shape: () => actions.mode(true),
    Frame: () => $('frame').click(),
    Undo: actions.undo,
    Redo: () => $('redo').click(),
    Done: actions.done,
    Wood: actions.wood,
    Deselect: () => actions.select(null),
    Cut: actions.cut,
    Vary: actions.vary,
    Crown: actions.crown,
    Whorl: actions.whorl,
  }
  for (const [id, run] of Object.entries(buttons)) $('pencil' + id).onclick = run
  const list = $('pencilList')
  list.onclick = (e) => {
    const row = e.target.closest('[data-branch]')
    if (row) actions.select(+row.dataset.branch)
  }
  function show(on) {
    document.body.classList.toggle('drawing', on)
    for (const id of ['branchEditor', 'pencilBar', 'pencilHud']) $(id).hidden = !on
    $('drawBranches').setAttribute('aria-pressed', on)
    if (!on) $('inspector').classList.remove('open')
  }
  function history(blank) {
    $('pencilUndo').disabled = !blank && $('undo').disabled
    $('pencilRedo').disabled = blank || $('redo').disabled
  }
  function sync({ blank, wood, shape, brush, preset, sketch, id, species, height }) {
    const drawn = !!sketch.trunk,
      selected = id == null ? null : id === 0 ? sketch.trunk : sketch.branches.find((b) => b.id === id)
    $('pencilSpecies').textContent =
      species + ' · ' + (drawn || blank ? 'Drawn trunk' : 'Generated trunk')
    $('pencilUnits').textContent = 'Scale ' + Number(height.toFixed(2)) + ' m'
    $('pencilGround').hidden = drawn || blank || !!sketch.branches.length
    $('pencilNew').innerHTML = blank
      ? svg('Undo2') + ' Cancel new trunk'
      : svg('Sprout') + ' Start from ground'
    $('pencilGuide').textContent = blank
      ? 'Drag up to draw the trunk. Your first stroke replaces the tree as one undoable edit.'
      : shape
        ? 'Drag the curve to bend it or pull its tip. Move a branch by dragging its white base onto another stem. Scroll while dragging to change depth.'
        : 'Click wood to sprout a branch or drag to draw. Drag empty space to orbit. Scroll during a stroke to change depth.'
    $('pencilHint').textContent = blank
      ? 'Drag up from the ground to draw a trunk'
      : shape
        ? 'Pull a bend or tip · scroll for depth'
        : wood
          ? 'Wood only · X to show foliage'
          : 'Click to sprout · drag to draw'
    for (const [tool, on] of [
      ['Wood', wood],
      ['Draw', !shape],
      ['Shape', shape],
    ])
      $('pencil' + tool).setAttribute('aria-pressed', on)
    $('pencilWood').innerHTML = svg(wood ? 'Eye' : 'EyeOff')
    $('pencilWood').setAttribute('aria-label', wood ? 'Show foliage' : 'Show wood only')
    $('pencilWood').title = wood ? 'Show foliage (X)' : 'Show wood only (X)'
    $('pencilShape').disabled = blank || (!drawn && !sketch.branches.length)
    $('pencilFrame').disabled = $('pencilDraw').disabled = $('pencilWood').disabled = blank
    $('pencilBrush').hidden = blank
    for (const b of presetButtons) b.setAttribute('aria-pressed', b.dataset.brush === preset)
    $('pencilDetail').hidden = blank
    $('pencilSelected').textContent = selected ? (id === 0 ? 'Trunk' : 'Branch ' + id) : 'Brush settings'
    $('pencilDeselect').hidden = !selected
    $('pencilCut').hidden = $('pencilWhorl').hidden = !id
    $('pencilCrown').hidden = !selected || (id !== 0 && !!selected.foliage)
    $('pencilCrown').innerHTML = id
      ? svg('Sprout') + ' Grow foliage'
      : selected?.shoots
        ? svg('GitBranch') + ' Remove crown'
        : svg('TreeDeciduous') + ' Grow crown'
    $('pencilActions').hidden = !selected || (!id && !selected.shoots)
    $('pencilVary').disabled = !selected?.shoots
    for (const update of ranges) update(selected ?? brush)
    $('pencilTree').hidden = blank || (!drawn && !sketch.branches.length)
    $('pencilCount').textContent = sketch.branches.length
    const rows = [],
      children = new Map()
    for (const b of sketch.branches) {
      if (!children.has(b.parent)) children.set(b.parent, [])
      children.get(b.parent).push(b)
    }
    function row(key, b, level) {
      const length =
        b.points.reduce(
          ({ position, sum }, coords) => ({
            position: coords,
            sum: sum + Math.hypot(...coords.map((v, k) => v - position[k])),
          }),
          { position: [0, 0, 0], sum: 0 },
        ).sum * height
      rows.push(
        '<button data-branch="' +
          key +
          '" aria-pressed="' +
          (key === id) +
          '" style="--indent:' +
          Math.min(level, 5) +
          '">' +
          svg(key ? 'GitBranch' : 'TreeDeciduous') +
          (key ? 'Branch ' + key : 'Trunk') +
          '<small>' +
          Number(length.toFixed(2)) +
          ' m</small></button>',
      )
    }
    if (drawn) row(0, sketch.trunk, 0)
    function listChildren(parent, level) {
      for (const b of children.get(parent) ?? []) {
        row(b.id, b, level)
        listChildren(b.id, level + 1)
      }
    }
    listChildren(0, drawn ? 1 : 0)
    list.innerHTML = rows.join('')
    history(blank)
  }
  return { show, history, sync }
}
