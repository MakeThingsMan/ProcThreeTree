import * as T from 'three'

export function readWind(value = {}) {
  const { mode = 'directional', radius = 20, strength = 0.5, flutter = 1, pulse = 1 } = value
  if (
    !['directional', 'sphere'].includes(mode) ||
    ![radius, strength, flutter, pulse].every(Number.isFinite) ||
    radius < 0.1 ||
    radius > 8192 ||
    strength < 0 ||
    strength > 2 ||
    flutter < 0 ||
    flutter > 2 ||
    pulse < 0 ||
    pulse > 12
  )
    throw Error('Invalid wind zone.')
  return { mode, radius, strength, flutter, pulse }
}

export const breeze = (id) => ({
  id,
  kind: 'wind',
  name: 'Breeze',
  position: [0, 4, 0],
  rotation: [0, 0.6, 0],
  scale: [1, 1, 1],
  wind: readWind(),
})

export function windFields(objects) {
  return objects
    .filter((o) => o.kind === 'wind' && !o.hidden)
    .slice(0, 8)
    .map((o) => {
      const { mode, radius, strength, flutter, pulse } = o.wind,
        yaw = o.rotation[1]
      return [
        ...o.position,
        mode === 'sphere' ? radius * o.scale[0] : 0,
        Math.cos(yaw) * strength,
        -Math.sin(yaw) * strength,
        flutter,
        pulse,
      ]
    })
}

export function install(ctx) {
  for (const mode of ['directional', 'sphere']) {
    const name = mode === 'sphere' ? 'Spherical wind' : 'Directional wind'
    ctx.menu(name, (p) => {
      const item = {
        id: ctx.id(),
        kind: 'wind',
        name,
        position: p.toArray(),
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        wind: readWind({ mode }),
      }
      ctx.run({ objects: [[null, item]] })
      ctx.select([item.id])
    })
  }
  const panel = document.createElement('details')
  panel.open = true
  panel.innerHTML = `<summary>Wind zone</summary>
    <label>Shape<select name="mode"><option value="directional">Directional</option><option value="sphere">Sphere</option></select></label>
    <label>Radius (m)<input name="radius" type="number" min=".1" max="8192" step="any"></label>
    <label>Strength<input name="strength" type="range" min="0" max="2" step=".01"></label>
    <label>Leaf flutter<input name="flutter" type="range" min="0" max="2" step=".01"></label>
    <label>Pulse rate<input name="pulse" type="range" min="0" max="12" step=".1"></label>
    <p class="sceneEmpty">Rotate Y to aim. The first eight visible zones blend in Play mode.</p>`
  ctx.inspector.append(panel)
  const sphere = new T.LineSegments(
    new T.WireframeGeometry(new T.SphereGeometry(1, 16, 8)),
    new T.LineBasicMaterial({ color: 0x48aecf, transparent: true, opacity: 0.25 }),
  )
  const arrow = new T.ArrowHelper(new T.Vector3(1, 0, 0), new T.Vector3(), 5, 0x48aecf)
  ctx.world.add(sphere, arrow)
  function refresh() {
    const items = ctx.selected(),
      o = items.length === 1 && items[0]
    panel.hidden = !o?.wind
    arrow.visible = !panel.hidden && !ctx.playing()
    sphere.visible = arrow.visible && o.wind.mode === 'sphere'
    if (panel.hidden) return
    sphere.position.fromArray(o.position)
    sphere.scale.setScalar(o.wind.radius * o.scale[0])
    arrow.position.copy(sphere.position)
    arrow.setDirection(new T.Vector3(Math.cos(o.rotation[1]), 0, -Math.sin(o.rotation[1])))
    for (const input of panel.querySelectorAll('[name]')) {
      input.value = o.wind[input.name]
      input.parentElement.hidden = input.name === 'radius' && o.wind.mode !== 'sphere'
      input.onchange = () => {
        if (!input.checkValidity() || !input.value) return refresh()
        const wind = readWind({
          ...o.wind,
          [input.name]: input.name === 'mode' ? input.value : +input.value,
        })
        ctx.run({ objects: [[o, { ...o, wind }]] })
      }
    }
  }
  return {
    refresh,
    tick(time) {
      const fields = ctx.playing() ? windFields(ctx.current().objects) : []
      ctx.forest()?.updateWind(time, fields.length ? 1 : 0, { fields })
      ctx.propWind(time, fields.length ? 1 : 0, { fields })
    },
  }
}
