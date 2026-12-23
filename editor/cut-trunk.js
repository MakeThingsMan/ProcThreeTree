import { choice, slider } from './controls.js'
import { svg } from './icons.js'
import { limits, options } from '../src/rules.js'

// Trees and shrubs can be sawn through. A drawn tree keeps its drawing, and an
// uprooted one lies there with its whole trunk.
export function supportsCut(model) {
  return model.cutHeight != null && !model.branchSketch && model.habit !== 'uprooted'
}

// A stump about as tall as the trunk is thick, or a low stool on a shrub.
function firstCut({ height, radius }) {
  const metres = Math.min(0.25 * height, Math.max(0.3, 2 * radius))
  return Math.max(0.01, metres < 0.1 ? Number(metres.toFixed(2)) : Math.round(20 * metres) / 20)
}

export function cutTrunkPanel(root, target, { stems, change, begin, commit, inspect }) {
  const panel = document.createElement('section')
  const on = target.cutHeight > 0
  panel.className = 'growth'
  panel.innerHTML = `<button class="growthToggle" role="switch" id="cutTrunk" aria-checked="${on}">${svg('Axe')}${stems ? 'Cut stems' : 'Cut trunk'}<span></span></button><div class="site"></div>`
  root.append(panel)
  const toggle = panel.firstElementChild,
    site = panel.lastElementChild
  site.hidden = !on
  // The first cut is a fresh one. Switching off and on again brings back the last.
  const draft = {
    cutHeight: on ? target.cutHeight : firstCut(target),
    cutAngle: target.cutAngle,
    cutBranches: target.cutBranches,
    ...(target.regrowthYears != null && { regrowthYears: on ? target.regrowthYears : 0 }),
  }
  toggle.onclick = () => {
    begin?.()
    site.hidden = !site.hidden
    toggle.setAttribute('aria-checked', String(!site.hidden))
    if (site.hidden) target.cutHeight = 0
    else Object.assign(target, draft)
    change(true, site.hidden ? 'off' : 'on')
  }
  function set(key, value, done) {
    if (done && draft[key] !== value) begin?.()
    draft[key] = value
    Object.assign(target, draft)
    change(done)
  }
  const field = (name, key, step, unit, bounds = limits[key]) =>
    slider(site, name, key, step, unit, draft, bounds, (v, done) => set(key, +v, done), begin, commit)
  field('Cut height', 'cutHeight', 0.01, 'm', [0.01, target.height])
  field('Cut angle', 'cutAngle', 1, '°')
  choice(
    site,
    'Lower branches',
    draft.cutBranches,
    options.cutBranches.map((v) => [v, { keep: 'Keep', clear: 'Remove' }[v]]),
    (v) => set('cutBranches', v, true),
  )
  if (draft.regrowthYears != null) field('Years since cut', 'regrowthYears', 0.1, '')
  site.insertAdjacentHTML('beforeend', '<div class="inspection"><button id="inspectCut"></button></div>')
  site.querySelector('#inspectCut').onclick = inspect
  const hint = document.createElement('p')
  hint.textContent = draft.regrowthYears != null
    ? 'Zero years is a fresh cut. Later, new shoots grow below it. Change the colour and weathering of the wood under Material.'
    : 'Change the colour and weathering of the wood under Material.'
  site.append(hint)
}
