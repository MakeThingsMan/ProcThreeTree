import * as T from 'three'
import { grassStroke, noGrass } from '../editor/grass-cover.js'
import { grassLayer } from '../editor/scene-grass.js'
import { landscape } from '../editor/scene-landscape.js'
import { readTerrain } from '../editor/scene-terrain.js'

const post = (name, body) => fetch('/' + name, { method: 'POST', body })
async function render() {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(1440, 900)
  let errors = ''
  renderer.debug.onShaderError = (gl, program, vert, frag) => {
    errors += gl.getProgramInfoLog(program) + gl.getShaderInfoLog(vert) + gl.getShaderInfoLog(frag)
  }
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 1.6, 0.02, 200)
  world.background = new T.Color(0xb6cfe2)
  world.fog = new T.FogExp2(0xb6cfe2, 0.018)
  const sun = new T.DirectionalLight(0xfff3d7, 2.9)
  sun.position.set(-40, 85, -30)
  world.add(sun, new T.HemisphereLight(0xf2f7ff, 0x647755, 2.15))
  const size = 36,
    resolution = 145
  const heights = Array.from({ length: resolution ** 2 }, (_, i) => {
    const x = (i % resolution) * 0.25 - 18,
      z = Math.floor(i / resolution) * 0.25 - 18
    return 0.29 * Math.sin(0.39 * x) * Math.cos(0.57 * z) + 0.023 * (z - 4) ** 2
  })
  const terrain = readTerrain({ size, resolution, heights })
  const land = landscape(terrain)
  land.grid.value = 0
  world.add(land.group)
  const field = grassLayer(world)
  let grass = noGrass()
  for (const [asset, density, scale, seed] of [
    ['meadow', 23, 1.42, 1],
    ['pasture', 1.8, 1.16, 7],
    ['Sweet Vernal Grass', 0.7, 1, 18],
    ['Kangaroo Grass', 0.085, 0.67, 14],
  ]) {
    grass = grassStroke({ terrain, grass }, [{ x: 0, z: 0 }], {
      asset,
      radius: 16,
      seed,
      density,
      scale,
      falloff: 0.12,
    })
  }
  field.update({ grass, terrain, quality: { preset: 'High' } })
  for (const [id, x, y, z, aim] of [
    ['field', 0, 1.65, 6, 0.14],
    ['near', 0, 0.43, 5, 0.25],
    ['middle', 1, 1.1, 7, 0.66],
  ]) {
    camera.position.set(x, y, z)
    camera.lookAt(0, aim, z - (id === 'near' ? 1.2 : 4))
    renderer.render(world, camera)
    if (errors) throw Error(errors)
    await post('grass-' + id, renderer.domElement.toDataURL())
  }
  field.dispose()
  land.dispose()
  await post(
    'result',
    `PASS ${grass.count} patches, ${renderer.info.render.triangles} triangles, ${renderer.info.render.calls} calls`,
  )
}
render().catch((e) => post('result', e.stack))
