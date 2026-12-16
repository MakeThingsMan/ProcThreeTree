import * as T from 'three'
import { svg } from './icons.js'
import { axes as drawAxes } from './studio.js'

const $ = (id) => document.getElementById(id)
export function sceneDocks() {
  const main = document.querySelector('main')
  for (const [side, width] of [['right', 940], ['left', 680]]) {
    const narrow = matchMedia(`(max-width: ${width}px)`)
    const hidden = 'hide-' + side
    let desktopHidden = false
    if (narrow.matches) main.classList.add(hidden)
    narrow.addEventListener('change', () => {
      if (narrow.matches) desktopHidden = main.classList.contains(hidden)
      main.classList.toggle(hidden, narrow.matches || desktopHidden)
    })
  }
  for (const button of main.querySelectorAll('[data-dock]')) {
    button.onclick = () => {
      main.classList.remove('maximized')
      main.classList.toggle('hide-' + button.dataset.dock)
    }
  }
  $('sceneMax').onclick = () => main.classList.toggle('maximized')
  for (const split of main.querySelectorAll('.split[data-resize]')) {
    const side = split.dataset.resize
    const prop = { left: '--hierarchy', right: '--inspector', bottom: '--project' }[side]
    const resize = (value) => {
      const size = Math.max(side === 'right' ? 254 : 145, Math.min(value, 720))
      main.style.setProperty(prop + '-size', size + 'px')
      try { localStorage.setItem('scene' + prop, size) } catch {}
    }
    try {
      const value = Number(localStorage.getItem('scene' + prop))
      if (Number.isFinite(value) && value > 0) resize(value)
    } catch {}
    split.onpointerdown = (event) => split.setPointerCapture(event.pointerId)
    split.onpointermove = (event) => {
      if (!split.hasPointerCapture(event.pointerId)) return
      const rect = main.getBoundingClientRect()
      resize(side === 'bottom' ? rect.bottom - event.clientY :
        side === 'left' ? event.clientX - rect.left : rect.right - event.clientX)
    }
  }
}

export function transformInspector(change) {
  const fields = []
  for (const [prop, min, max] of [['position', -16384, 16384], ['rotation', -360, 360], ['scale', 0.01, 100]]) {
    const field = document.createElement('div')
    field.className = 'sceneField'
    field.innerHTML = '<span>' + prop[0].toUpperCase() + prop.slice(1) + '</span>'
    for (const [axis, letter] of [...'XYZ'].entries()) {
      const input = document.createElement('input')
      Object.assign(input, { type: 'number', min, max, step: 'any' })
      input.setAttribute('aria-label', prop + ' ' + letter)
      const k = prop === 'rotation' ? 180 / Math.PI : 1
      input.onchange = () => {
        if (!Number.isFinite(input.valueAsNumber)) return
        change(prop, axis, T.MathUtils.clamp(input.valueAsNumber, min, max) / k)
      }
      const label = document.createElement('b')
      label.textContent = letter
      field.append(label, input)
      fields.push({ prop, axis, input, k })
    }
    $('sceneXYZ').append(field)
  }
  return (items, label, root) => {
    $('sceneTransform').hidden = !items.length
    $('sceneObject').firstElementChild.outerHTML = svg(items.length ? 'Box' : root ? 'Boxes' : 'Mountain')
    $('sceneName').textContent = items.length > 1 ? items.length + ' objects' : label || (root ? 'Scene' : 'Terrain')
    if (!items.length) return
    for (const { prop, axis, input, k } of fields) {
      const value = items[0][prop][axis]
      const same = items.every((item) => item[prop][axis] === value)
      input.placeholder = same ? '' : '—'
      if (document.activeElement !== input) input.value = same ? String(+(value * k).toFixed(3)) : ''
    }
  }
}

export function viewCompass(camera, controls, invalidate) {
  const axes = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)]
  const [display, ...buttons] = $('sceneCompass').children
  const lastRotation = new T.Quaternion(0, 0, 0, 0)
  buttons.forEach((button, i) => {
    button.onclick = () => {
      const distance = controls.getDistance()
      const direction = axes[i]?.clone() ?? new T.Vector3(.85, .7, 1.1).normalize()
      if (i !== 1 && axes[i] && camera.position.clone().sub(controls.target).normalize().dot(direction) > .999)
        direction.negate()
      camera.position.copy(controls.target).addScaledVector(direction, distance)
      controls.update()
      invalidate()
    }
  })
  return () => {
    if (lastRotation.equals(camera.quaternion)) return
    lastRotation.copy(camera.quaternion)
    display.innerHTML = drawAxes(camera, (i, x, y, depth) => {
      Object.assign(buttons[i].style, {
        left: `${100 * x}%`, top: `${100 * y}%`, zIndex: Math.round((depth + 1) * 10),
      })
    })
  }
}
