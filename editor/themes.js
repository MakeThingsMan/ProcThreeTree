// Keep appearance preferences out of recipes, undo and the renderer.
import { svg } from './icons.js'
import './themes.css'

// ID, name, colour scheme and an optional group. IDs appear in saved preferences and links.
const choices = [
  ['light', 'Grove', 'light'],
  ['coast', 'Coast', 'light'],
  ['alpine', 'Alpine', 'light'],
  ['sandstone', 'Sandstone', 'light'],
  ['orchid', 'Orchid', 'light'],
  ['linen', 'Linen', 'light'],
  ['meadow', 'Meadow', 'light'],
  ['blossom', 'Blossom', 'light'],
  ['dark', 'Pine', 'dark'],
  ['midnight', 'Midnight', 'dark'],
  ['graphite', 'Graphite', 'dark'],
  ['plum', 'Plum', 'dark'],
  ['ember', 'Ember', 'dark'],
  ['lagoon', 'Lagoon', 'dark'],
  ['moss', 'Moss', 'dark'],
  ['aurora', 'Aurora', 'dark'],
  ['dusk', 'Dusk', 'dark'],
  ['cocoa', 'Cocoa', 'dark'],
  ['carbon', 'Carbon', 'dark'],
  ['spring', 'Cherry spring', 'light', 'season'],
  ['autumn', 'Maple autumn', 'dark', 'season'],
  ['halloween', 'Pumpkin night', 'dark', 'season'],
  ['winter', 'First snow', 'light', 'season'],
  ['christmas', 'Christmas', 'light', 'season'],
  ['contrast', 'High contrast', 'dark', 'access'],
]
const valid = (id) => id === 'system' || choices.some(([value]) => value === id)
const storageKey = 'tree-theme'
const filterKey = 'tree-theme-filter'
const festiveKey = 'tree-festive'
const lightsKey = 'tree-lights'
const filters = {
  all: () => true,
  light: ([, , mode]) => mode === 'light',
  dark: ([, , mode]) => mode === 'dark',
  season: ([, , , group]) => group === 'season',
}
const read = (key) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key, value) => {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

export function setupThemes() {
  const root = document.documentElement
  const launcher = document.getElementById('theme')
  const picker = document.getElementById('themePicker')
  const grid = document.getElementById('themeGrid')
  const media = matchMedia('(prefers-color-scheme: dark)')
  const urlTheme = new URLSearchParams(location.search).get('theme')
  const saved = read(storageKey)
  let selected = valid(urlTheme) ? urlTheme : valid(saved) ? saved : 'system'
  let preview = null
  let settle = 0,
    hover = 0
  const tabs = [...picker.querySelectorAll('[data-filter]')]
  const festive = new Set(['christmas', 'winter'])
  const festiveRow = document.getElementById('festiveRow')
  const festiveToggle = document.getElementById('festiveToggle')
  festiveToggle.checked = read(festiveKey) !== 'off'
  root.classList.toggle('festive', festiveToggle.checked)
  // "off" for the string lights, otherwise a palette with an optional steady glow.
  const storedLights = (read(lightsKey) ?? 'on warm twinkle').split(' ')
  const treeLights = {
    on: storedLights[0] !== 'off',
    palette: storedLights.includes('colour') ? 'colour' : 'warm',
    twinkle: storedLights.includes('twinkle') && !matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
  const lightButton = document.getElementById('treeLights')
  const lightOptions = document.getElementById('treeLightOptions')
  const lightToggle = document.getElementById('treeLightToggle')
  const twinkleToggle = document.getElementById('twinkleToggle')
  const lightChoices = [...picker.querySelectorAll('[data-lights]')]
  function setLights(next) {
    Object.assign(treeLights, next)
    const { on, palette, twinkle } = treeLights
    lightToggle.checked = on
    twinkleToggle.checked = twinkle
    twinkleToggle.disabled = !on
    lightButton.classList.toggle('lit', on)
    lightButton.setAttribute('aria-pressed', String(on))
    for (const choice of lightChoices) {
      choice.disabled = !on
      choice.setAttribute('aria-pressed', String(choice.dataset.lights === palette))
    }
    if (!next) return
    write(lightsKey, [on ? 'on' : 'off', palette, twinkle ? 'twinkle' : 'steady'].join(' '))
    document.dispatchEvent(new Event('themechange'))
  }
  setLights()
  lightToggle.onchange = () => setLights({ on: lightToggle.checked })
  twinkleToggle.onchange = () => setLights({ twinkle: twinkleToggle.checked })
  lightButton.onclick = () => setLights({ on: !treeLights.on })
  for (const choice of lightChoices) choice.onclick = () => setLights({ palette: choice.dataset.lights })

  for (const [id, name] of choices) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.choice = id
    button.innerHTML = `
      <span aria-hidden="true" class="themeSample" data-theme="${id}">
        <span></span>${svg('TreePine')}<span></span>
      </span>
      <span class="themeName"><b>${name}</b>${svg('Check')}</span>`
    grid.append(button)
  }
  const buttons = [...picker.querySelectorAll('[data-choice]')]
  const system = () => (media.matches ? 'dark' : 'light')
  const resolve = (id) => choices.find(([value]) => value === (id === 'system' ? system() : id))
  function render() {
    const [id, , scheme] = resolve(preview || selected)
    if (root.dataset.theme !== id) {
      root.classList.add('themeSwitch')
      root.dataset.theme = id
      root.classList.toggle('dark', scheme === 'dark')
      cancelAnimationFrame(settle)
      settle = requestAnimationFrame(() => {
        settle = requestAnimationFrame(() => root.classList.remove('themeSwitch'))
      })
      document.dispatchEvent(new Event('themechange'))
    }
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.choice === selected))
    }
    document.getElementById('systemTheme').textContent = resolve('system')[1]
    festiveRow.hidden = !festive.has(id)
    lightOptions.hidden = id !== 'christmas'
    launcher.title = 'Editor theme · ' + (selected === 'system' ? 'System' : resolve(selected)[1])
  }
  function show(id) {
    clearTimeout(hover)
    if (preview === id) return
    preview = id
    render()
  }
  // Moving between swatches skips the themes in between.
  function showSoon(id) {
    clearTimeout(hover)
    hover = setTimeout(() => show(id), id ? 70 : 120)
  }
  function filter(next) {
    const match = filters[next] ?? filters.all
    for (const [i, choice] of choices.entries()) grid.children[i].hidden = !match(choice)
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.filter === next))
    grid.scrollTop = 0
  }
  function position() {
    const rect = launcher.getBoundingClientRect()
    const width = picker.offsetWidth || Math.min(472, innerWidth - 16)
    const left = Math.max(8, Math.min(rect.x + rect.width / 2 - width / 2, innerWidth - width - 8))
    picker.style.left = left + 'px'
    picker.style.top = rect.bottom + 7 + 'px'
  }
  function commit(id, restoreFocus = true) {
    if (!valid(id)) throw RangeError('Unknown theme')
    selected = id
    write(storageKey, id)
    // A shared link can preview a theme. An explicit choice takes precedence on reload.
    if (urlTheme !== null) {
      try {
        const url = new URL(location.href)
        url.searchParams.delete('theme')
        history.replaceState(history.state, '', url)
      } catch {}
    }
    clearTimeout(hover)
    preview = null
    render()
    picker.hidePopover()
    if (restoreFocus) launcher.focus({ preventScroll: true })
  }
  for (const button of buttons) {
    const id = button.dataset.choice
    button.onclick = () => commit(id)
    button.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') showSoon(id)
    }
    button.onpointerleave = () => showSoon(null)
    button.onfocus = () => {
      if (button.matches(':focus-visible')) show(id)
    }
    button.onblur = () => show(null)
  }
  picker.addEventListener('beforetoggle', (e) => {
    const opening = e.newState === 'open'
    launcher.setAttribute('aria-expanded', String(opening))
    if (opening) position()
    else show(null)
  })
  picker.addEventListener('toggle', (e) => {
    if (e.newState !== 'open') return
    position()
    const current = grid.querySelector('[aria-pressed="true"]')
    // A hidden current theme would make the picker look like nothing is chosen.
    if (current?.hidden) filter('all')
    current?.scrollIntoView({ block: 'nearest' })
  })
  for (const tab of tabs)
    tab.onclick = () => {
      filter(tab.dataset.filter)
      write(filterKey, tab.dataset.filter)
    }
  festiveToggle.onchange = () => {
    root.classList.toggle('festive', festiveToggle.checked)
    write(festiveKey, festiveToggle.checked ? 'on' : 'off')
  }
  window.addEventListener('resize', () => {
    if (picker.matches(':popover-open')) position()
  })
  picker.addEventListener('keydown', (e) => {
    e.stopPropagation()
    const shown = buttons.filter((button) => !button.hidden)
    const index = shown.indexOf(e.target)
    if (index < 0) return
    // The first button follows the system and spans the row above the grid.
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const next = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      ArrowUp: index <= columns ? 0 : index - columns,
      ArrowDown: index === 0 ? 1 : index + columns,
      Home: 0,
      End: shown.length - 1,
    }[e.key]
    if (typeof next !== 'number') return
    e.preventDefault()
    shown[Math.max(0, Math.min(shown.length - 1, next))].focus()
  })
  media.addEventListener('change', render)
  filter(Object.hasOwn(filters, read(filterKey) ?? '') ? read(filterKey) : 'all')
  render()
  return {
    state: () => ({
      selected,
      active: resolve(selected)[0],
      choices: [['system', 'Follow system', 'auto'], ...choices].map(([id, name, mode]) => ({
        id,
        name,
        mode,
      })),
    }),
    select: (id) => commit(id, false),
    treeLights,
  }
}
