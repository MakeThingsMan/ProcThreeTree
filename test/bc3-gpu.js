import * as T from 'three'
import {
  createTree,
  bakeImpostor,
  compressImpostorAtlas,
  createImpostor,
  supportsBC3,
  encodeBC3,
  loadAtlas,
} from '../src/index.js'
import { lights, frame } from '../editor/studio.js'

const post = (name, body) => fetch('/' + name, { method: 'POST', body })
const check = (ok, msg) => {
  if (!ok) throw Error(msg)
}

function readPixels(renderer, scene, cam, size) {
  renderer.render(scene, cam)
  const gl = renderer.getContext()
  const buf = new Uint8Array(size * size * 4)
  gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, buf)
  check(gl.getError() === gl.NO_ERROR, 'GL error')
  return buf
}

async function run() {
  const size = 256
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true })
  renderer.setSize(size, size)
  const scene = new T.Scene()
  const cam = new T.PerspectiveCamera(28, 1, 0.1, 200)
  lights(scene)

  const tree = createTree({ species: 'English Oak', resolution: 128, branches: 6, forks: 3 })
  const rawAtlas = bakeImpostor(renderer, tree, { grid: 5, tile: 128, supersample: 2 })
  const t0 = performance.now()
  const bc3Atlas = compressImpostorAtlas(renderer, rawAtlas)
  const native = supportsBC3(renderer)
  check(bc3Atlas.colourFormat === (native ? 'bc3' : 'rgba8'), 'Unexpected atlas format')
  check(bc3Atlas.encodedColour.length === bc3Atlas.colourBytes, 'Stored payload mismatch')
  const blocks = native
    ? bc3Atlas.encodedColour
    : encodeBC3(bc3Atlas.encodedColour, rawAtlas.size, rawAtlas.size)
  const encodeMs = performance.now() - t0
  check(blocks.length * 4 === bc3Atlas.rawColourBytes, 'Expected 4x colour compression')

  // Also test loadAtlas roundtrip with BC3 colour + RGBA8 surface.
  const reloaded = loadAtlas(
    {
      version: 1,
      system: bc3Atlas.system,
      grid: bc3Atlas.grid,
      tile: bc3Atlas.tile,
      radius: bc3Atlas.radius,
      center: bc3Atlas.center.toArray(),
      settings: bc3Atlas.settings,
      colourFormat: 'bc3',
    },
    blocks,
    bc3Atlas.encodedSurface,
    { renderer },
  )

  const rawMesh = createImpostor(rawAtlas)
  const bc3Mesh = createImpostor(reloaded)
  scene.add(rawMesh, bc3Mesh)
  frame(tree, cam)

  rawMesh.visible = true
  bc3Mesh.visible = false
  const a = readPixels(renderer, scene, cam, size)
  rawMesh.visible = false
  bc3Mesh.visible = true
  const b = readPixels(renderer, scene, cam, size)

  let inter = 0,
    union = 0,
    diff = 0
  for (let i = 0; i < a.length; i += 4) {
    const x = a[i + 3] > 110,
      y = b[i + 3] > 110
    if (x && y) {
      inter++
      diff += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
    }
    if (x || y) union++
  }
  const iou = inter / union
  const mae = diff / (inter * 3)
  check(iou > 0.94 && mae < 6.0, `BC3 parity mismatch: IoU=${iou.toFixed(4)} MAE=${mae.toFixed(2)}`)

  rawMesh.dispose()
  bc3Mesh.dispose()
  reloaded.dispose()
  bc3Atlas.dispose()
  rawAtlas.dispose()
  tree.dispose()
  renderer.dispose()

  await post(
    'result',
    `PASS BC3 native=${native} colour ${bc3Atlas.rawColourBytes / 1024}KiB->${blocks.length / 1024}KiB (4.0x) encode=${encodeMs.toFixed(1)}ms IoU=${iou.toFixed(4)} RGB_MAE=${mae.toFixed(2)}/255`,
  )
}
run()
