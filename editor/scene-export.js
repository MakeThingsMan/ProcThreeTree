import { strToU8, zipSync } from 'fflate'
import { download } from './export.js'
import { svg } from './icons.js'
import { readScene, sceneByteLimit } from './scene-document.js'
import { sceneGLB } from './scene-export-glb.js'
import { readTargets } from './scene-export-player.js'
import playerSource from './scene-export-player.js?raw'

const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>TreeGen Scene</title>
  <style>
    body { margin: 0; background: #202428; color: #eee; font: 14px system-ui, sans-serif }
    canvas { display: block }
    #status { position: fixed; inset: 12px auto auto 12px; background: #202428; padding: 10px }
  </style>
  <script type="importmap">
    {"imports":{
      "three":"https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js",
      "three/addons/":"https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/"
    }}
  </script>
</head>
<body>
  <div role="status" id="status">Loading scene…</div>
  <script type="module">
    const status = document.querySelector('#status')
    function report(error) {
      status.hidden = false
      status.textContent = 'Player error: ' + error.message + '. See README.txt for launch instructions.'
    }
    try {
      const {default: play} = await import('./player.js')
      const {default: createRuntime} = await import('./runtime.js')
      const {attachTreeWind} = await import('./wind.js')
      const {windFields} = await import('./zones.js')
      const {terrainPass} = await import('./lighting.js')
      await play(createRuntime, report, {attachTreeWind, windFields, terrainPass})
      status.hidden = true
    } catch (error) {
      report(error)
    }
  </script>
</body>
</html>
`

const instructions = `TreeGen Scene

Unzip this folder. In a terminal here, start a local HTTP server with Python 3:
  python3 -m http.server 8000 --bind 127.0.0.1
On Windows use py -m http.server 8000 --bind 127.0.0.1
Open http://127.0.0.1:8000/ in a recent browser with WebGL 2 and import maps.
Keep this folder together when publishing to any static HTTP(S) host.

The player loads Three.js 0.187.0 and GLTFLoader from jsDelivr over the internet.
For offline use, copy the three@0.187.0 package to ./three/ and replace
https://cdn.jsdelivr.net/npm/three@0.187.0/ with ./three/ in the index.html import map.

Open scene.json in TreeGen Studio to edit the project. Export again after edits.
scene.glb contains baked tree and terrain geometry, props, cameras and lights.
Use a glTF 2.0 viewer supporting EXT_mesh_gpu_instancing and KHR_lights_punctual.
Node extras entityId and entityIds map objects and instance slots to scene.json.
The player starts from the active camera or the saved Studio view. Blueprints run
through runtime.js and use the keyboard bindings configured in the project.
`

// runtimeSource is a build-owned, self-contained factory expression, e.g.
// (() => { ...bundled blueprint interpreter...; return createRuntime })().
// Only Studio's trusted bundle goes into the module. User data stays in JSON.
export async function sceneArchive(ctx, player = playerSource) {
  if (typeof ctx.runtimeSource !== 'string' || !ctx.runtimeSource.trim())
    throw Error('The blueprint runtime is missing from this Studio build.')
  if (typeof player !== 'string' || !player.trim()) throw Error('Missing Three.js player source.')
  await ctx.ready()
  if (ctx.playing()) throw Error('Stop Play before exporting.')
  const packed = ctx.pack()
  const json = strToU8(JSON.stringify(packed))
  if (json.byteLength > sceneByteLimit) throw Error('Project exceeds the scene save limit.')
  readScene(packed)
  const scene = ctx.current()
  const targets = readTargets(packed)
  for (const item of [...scene.entities, ...(scene.objects ?? [])]) {
    const target = targets.get(item.id)
    if (!target || target.blueprintId !== item.blueprintId)
      throw Error('Missing player target or blueprint binding for ' + item.id)
  }
  if (scene.blueprints?.length && scene.blueprints.length !== packed.blueprints?.length)
    throw Error('The packed project is missing blueprints.')
  const glb = await sceneGLB(scene, {
    forest: ctx.forest(),
    props: ctx.props(),
    terrain: ctx.terrain(),
    camera: ctx.renderCamera(),
    baked: ctx.baked?.(),
    bakeMaterial: ctx.bakeMaterial,
  })
  return zipSync(
    {
      'scene.glb': new Uint8Array(glb),
      'scene.json': [json, { level: 6 }],
      'player.js': strToU8(player),
      'wind.js': strToU8(ctx.sources.wind),
      'zones.js': strToU8(ctx.sources.zones),
      'lighting.js': strToU8(ctx.sources.lighting),
      'runtime.js': strToU8('const factory =\n' + ctx.runtimeSource + '\nexport default factory\n'),
      'index.html': strToU8(page),
      'README.txt': strToU8(instructions),
    },
    { level: 0 },
  )
}

export function install(ctx) {
  const button = document.createElement('button')
  button.type = 'button'
  button.innerHTML = svg('Download') + 'Export ZIP'
  button.title = 'Export GLB, editable scene and Three.js player'
  ctx.toolbar.append(button)
  let busy = false
  function refresh() {
    button.disabled = busy || ctx.playing()
  }
  async function exportZip() {
    if (busy || ctx.playing()) return
    busy = true
    refresh()
    button.setAttribute('aria-busy', 'true')
    ctx.notify('Preparing scene export…')
    try {
      const zip = await sceneArchive(ctx)
      download(zip, 'TreeGen-Scene.zip')
      ctx.notify('Scene exported. Unzip and follow README.txt to launch the player.')
    } catch (error) {
      ctx.notify('Scene export failed: ' + error.message)
    } finally {
      busy = false
      button.removeAttribute('aria-busy')
      refresh()
    }
  }
  button.onclick = exportZip
  refresh()
  return { refresh, exportZip }
}
