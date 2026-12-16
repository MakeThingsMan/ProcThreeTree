// ENTRY=test/brush-gpu.js node test/gpu.js
import { gpuBrush } from '../editor/paint/gpu-brush.js'
import { stroke } from '../editor/paint/brush.js'
import { sheet, pixels, size } from '../editor/paint/sheets.js'

const post = (path, body) => fetch('/' + path, { method: 'POST', body })
async function run() {
  const gpu = gpuBrush()
  if (!gpu) throw Error('GPU brush program failed')
  const idx = 4 * (size * 512 + 512)
  for (const projected of [false, true]) {
    const layer = sheet('leaf', 'Test')
    if (projected) {
      layer.depth = new Uint8Array(2 * pixels).fill(255)
      layer.depth.fill(0, idx / 2 + 2, idx / 2 + 4)
    }
    for (const tool of ['Brush', 'Airbrush', 'Mixer', 'Smudge', 'Blur', 'Eraser']) {
      const brush = { tool, radius: 225, hardness: 0.65, flow: 0.9, colour: [253, 50, 84] }
      const cpu = stroke(layer, brush, 680, 680)
      const samples = []
      for (let i = 0; i < 40; i++) {
        const then = performance.now()
        cpu(200 + i * 7, 260 + i * 4)
        if (i >= 10) samples.push(performance.now() - then)
      }
      samples.sort((a, b) => a - b)
      await post(
        'progress',
        `${projected ? '3D' : '2D'} ${tool} CPU median ${samples[15].toFixed(2)} ms, p95 ${samples[28].toFixed(2)} ms`,
      )
      layer.ink.fill(0)
      for (let i = 0; i < idx; i += 4) {
        layer.ink[i + 2] = 255
        layer.ink[i + 3] = 255
      }
      const s = gpu.start(layer, brush, 680, 680)
      s.draw(340, 340)
      s.preview()
      s.finish()
      const times = []
      const begin = performance.now()
      for (let i = 0; i < 20; i++) {
        const now = performance.now()
        s.draw(250 + i * 10, 300 + i * 4)
        s.preview()
        times.push(performance.now() - now)
      }
      s.finish()
      const elapsed = (performance.now() - begin) / 20
      const p95 = times.sort((a, b) => a - b)[18]
      if (projected && layer.ink[idx + 7]) throw Error('Paint leaked through a gap')
      if (tool === 'Eraser' ? layer.ink[idx - 1] > 20 : !layer.ink[idx + 3])
        throw Error('Missing stroke: ' + tool)
      await post(
        'progress',
        `${projected ? '3D' : '2D'} ${tool} submit p95 ${p95.toFixed(2)} ms, incl. GPU + final readback ${elapsed.toFixed(2)} ms/dab`,
      )
    }
  }
  await post('result', 'PASS large wet and dry tips, projected and unmasked')
}
run()
