// ENTRY=test/paint-gpu.js node test/gpu.js
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createTree } from '../src/index.js'
import { bakeImpostor } from '../src/impostor.js'
import { glb, obj, textures, lodBundle } from '../editor/export.js'
import { strFromU8, unzipSync } from 'fflate'
import { frame, lights } from '../editor/studio.js'
import { snapshot } from '../editor/compare.js'
import { capture, paintSurface } from '../editor/paint/projection.js'
import { sheet, size, savePaint } from '../editor/paint/sheets.js'
import { stroke } from '../editor/paint/brush.js'
import { flatten } from '../editor/paint/wrap.js'

const post = (file, body) => fetch('/' + file, { method: 'POST', body })
const check = (test, msg) => {
  if (!test) throw Error(msg)
}
async function run() {
  const tree = createTree({ species: 'English Oak', seed: 11, resolution: 256, barkResolution: 256 })
  const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true })
  renderer.setSize(768, 768)
  const camera = new T.PerspectiveCamera(28, 1, 0.01, 300)
  frame(tree, camera)
  const scene = new T.Scene()
  lights(scene)
  const surface = (tree.paintSurface = paintSurface(tree))
  const tiles = ['bark', 'leaf'].map((target) => {
    const l = sheet(target, 'Tile')
    stroke(
      l,
      { tool: 'Brush', radius: 120, colour: [214, 111, 60], flow: 1, hardness: 0.7 },
      size,
      size,
    )(310, 310)
    return l
  })
  surface.materials(tiles)
  const layers = []
  function render(model) {
    scene.add(model)
    renderer.render(scene, camera)
    const bytes = new Uint8Array(768 * 768 * 4)
    const gl = renderer.getContext()
    gl.readPixels(0, 0, 768, 768, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    check(gl.getError() === 0, 'WebGL error')
    scene.remove(model)
    return coverage(bytes)
  }
  function coverage(bytes) {
    let bark = 0,
      leaf = 0
    for (let i = 0; i < bytes.length; i += 4) {
      if (bytes[i] > 140 && bytes[i + 1] < 60 && bytes[i + 2] > 140) bark++
      if (bytes[i] < 60 && bytes[i + 1] > 140 && bytes[i + 2] > 140) leaf++
    }
    return { bark, leaf }
  }
  render(tree)
  for (const target of ['bark', 'leaf']) {
    const l = Object.assign(sheet(target, target), capture(renderer, camera, tree, target))
    layers.push(l)
    surface.sync(layers)
    const colour = target === 'bark' ? [255, 0, 255] : [0, 255, 255]
    const draw = stroke(l, { tool: 'Brush', radius: 280, colour, flow: 1, hardness: 1 }, size, size)
    const now = performance.now()
    draw(512, target === 'bark' ? 800 : 292)
    surface.update(layers.length - 1)
    await post('progress', target + ' dab + stage: ' + (performance.now() - now).toFixed(2) + ' ms')
    const live = render(tree)
    await post('progress', JSON.stringify(live))
    check(live[target] > 150, 'Missing ' + target + ' paint')
    if (target === 'bark') check(!live.leaf, 'Leaf tint before leaf stroke')
  }
  const live = render(tree)
  await post('paint-live', renderer.domElement.toDataURL())
  tree.recipe.paint = savePaint(layers, true, tiles)
  const pinned = snapshot(tree)
  surface.sync([])
  check(JSON.stringify(render(pinned)) === JSON.stringify(live), 'Pinned projection changed')
  pinned.dispose()
  surface.restore(tree.recipe.paint)
  check(JSON.stringify(render(tree)) === JSON.stringify(live), 'Changed after recipe reload')
  const atlas = bakeImpostor(renderer, tree, { system: 'billboard', tile: 256, supersample: 1 })
  const bytes = new Uint8Array(atlas.size ** 2 * 4)
  renderer.readRenderTargetPixels(atlas.target, 0, 0, atlas.size, atlas.size, bytes)
  atlas.dispose()
  const billboard = coverage(bytes)
  await post('progress', 'Billboard ' + JSON.stringify(billboard))
  check(billboard.bark > 20 && billboard.leaf > 20, 'Billboard lost projected paint')
  const before = performance.now()
  const results = flatten(tree)
  check(results.length === 2, 'Missing UV override')
  await post(
    'progress',
    `Wrap ${results.map((r) => r.overlay.width)} in ${Math.round(performance.now() - before)} ms, recipe ${JSON.stringify(tree.recipe.paint).length} bytes`,
  )
  for (const binary of [true, false]) {
    const data = await glb(tree, binary)
    const { scene: model } = await new GLTFLoader().parseAsync(data, '')
    const reloaded = render(model)
    await post('progress', JSON.stringify(reloaded))
    await post('paint-reload', renderer.domElement.toDataURL())
    for (const target of ['bark', 'leaf']) {
      check(
        reloaded[target] > live[target] * 0.65 && reloaded[target] < live[target] * 1.35,
        'Reloaded coverage for ' + target,
      )
    }
    let count = 0
    model.traverse((m) => {
      if (m.isMesh) count += m.geometry.index.count
    })
    check(count === tree.stats.triangles * 3, 'Export changed triangle count')
  }
  const files = unzipSync(await textures(tree))
  for (const target of ['bark', 'leaf']) {
    for (const key of [
      'albedo',
      'normal',
      'roughness',
      'height',
      'ao',
      'paint-overlay',
      'paint-albedo',
    ]) {
      check(files[`${target}-${key}.png`]?.length > 100, `Missing ${target} ${key} texture`)
    }
  }
  const lods = unzipSync(
    await lodBundle(renderer, tree, null, {
      profile: 'game',
      system: 'none',
      count: 2,
      format: 'glb-scenes',
    }),
  )
  const { scenes } = await new GLTFLoader().parseAsync(lods['model.glb'].buffer, '')
  check(scenes.length === 2, 'LOD scene count')
  for (const target of ['bark', 'leaf']) {
    const base = scenes.map((scene) => {
      let map
      scene.traverse((m) => {
        if (m.material?.name === target) map = m.material.map
      })
      return map
    })
    check(base[0] && base[0] === base[1], `LOD ${target} base texture not shared`)
  }
  for (const scene of scenes) {
    let painted = 0
    scene.traverse((m) => {
      if (m.material?.name.includes('paint')) painted++
    })
    check(painted >= 2, 'Missing LOD material overrides')
  }
  const archive = unzipSync(await obj(tree))
  const mtl = strFromU8(archive['tree.mtl'])
  const mesh = strFromU8(archive['tree.obj'])
  for (const target of ['bark', 'leaf']) {
    check(mesh.includes(`usemtl ${target}-paint`), `Missing ${target} paint in OBJ`)
    check(mtl.includes(`map_Pr ${target}-roughness.png`), `Missing ${target} roughness in MTL`)
    check(archive[`${target}-paint.png`]?.length > 100, `Missing ${target} OBJ texture`)
  }
  check(mesh.match(/^f /gm).length === tree.stats.triangles, 'OBJ triangle count')
  await post('result', 'PASS projection, texture ZIP, OBJ, LODs, recipe and painted GLB/glTF reloads')
}
run()
