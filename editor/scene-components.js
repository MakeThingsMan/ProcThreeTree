import { install as playback } from './scene-play.js'
import { install as animation } from './scene-animator.js'
import { install as lighting } from './scene-lighting.js'
import { install as materials } from './scene-materials.js'
import { bakeMaterial } from './scene-materials-bake.js'
import { install as blueprints } from './scene-blueprints.js'
import { install as wind } from './scene-wind.js'
import { install as publish } from './scene-export.js'
import runtime from './scene-blueprints-runtime.js?raw'
import windSource from '../src/wind.js?raw'
import zoneSource from './scene-wind.js?raw'
import lightingSource from './scene-lighting-bake.js?raw'
import { shaderEditor } from './shader/editor.js'

const $ = (id) => document.getElementById(id)

export function sceneComponents(ctx) {
  const menu = $('objectMenu')
  let point
  function show(x, y, p) {
    if (!ctx.editable()) return
    point = p
    menu.showPopover()
    menu.style.left = Math.max(0, Math.min(x, innerWidth - menu.offsetWidth - 4)) + 'px'
    menu.style.top = Math.max(0, Math.min(y, innerHeight - menu.offsetHeight - 4)) + 'px'
  }
  ctx.canvas.addEventListener('contextmenu', (e) => {
    if (!ctx.editable()) return
    e.preventDefault()
    show(e.clientX, e.clientY, ctx.ground(e) ?? ctx.controls.target.clone())
  })
  $('sceneHierarchy').oncontextmenu = (e) => {
    if (e.target.matches('input')) return
    e.preventDefault()
    show(e.clientX, e.clientY, ctx.controls.target.clone())
  }
  $('addObject').onclick = () => {
    const rect = $('addObject').getBoundingClientRect()
    show(rect.left, rect.bottom, ctx.controls.target.clone())
  }
  ctx.menu = (name, add) => {
    const button = document.createElement('button')
    button.textContent = name
    button.setAttribute('role', 'menuitem')
    button.onclick = () => {
      menu.hidePopover()
      if (ctx.current().objects.length >= 2048) return ctx.notify('Maximum 2048 objects.')
      add(point.clone().clampScalar(-16384, 16384))
    }
    menu.append(button)
  }
  function mount(name, install) {
    const inspector = document.createElement('div'),
      toolbar = document.createElement('div')
    inspector.id = 'component-' + name
    toolbar.id = 'toolbar-' + name
    $('sceneComponents').append(inspector)
    $('sceneActions').append(toolbar)
    return install({ ...ctx, inspector, toolbar })
  }
  const play = mount('play', playback)
  const lights = mount('lights', lighting)
  const winds = mount('wind', wind)
  const animator = mount('animator', animation)
  const scripts = mount('scripts', blueprints)
  ctx.shaderEditor = shaderEditor
  const surfaces = mount('materials', materials)
  ctx.baked = lights.baked
  ctx.sources = { wind: windSource, zones: zoneSource, lighting: lightingSource }
  ctx.templates = Object.fromEntries(
    Object.entries(
      import.meta.glob('./engines/templates/*', { query: '?raw', import: 'default', eager: true }),
    ).map(([path, text]) => [path.split('/').pop(), text]),
  )
  ctx.bakeMaterial = bakeMaterial
  ctx.runtimeSource = `(() => {\n${runtime.replace(/^export /gm, '')}\nreturn createRuntime\n})()`
  const exporter = mount('export', publish)
  const modules = [play, lights, winds, animator, scripts, surfaces, exporter]
  return {
    play,
    lights,
    surfaces,
    refresh() {
      for (const mod of modules) mod.refresh()
    },
    tick(time, dt) {
      for (const mod of modules) mod.tick?.(time, dt)
    },
    exit() {
      menu.hidePopover()
      for (const mod of modules) mod.exit?.()
    },
  }
}
