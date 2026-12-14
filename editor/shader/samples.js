import { compileStage } from '../../src/shader/compiler.js'
import { shaderNodes } from '../../src/shader/schema.js'

// Evaluate the very same instructions as the bake, at a grid of source texel
// centres. Even a 4K material needs only side² evaluations for all node tiles.
export function sampleGraph(stage, rows, maps, tiles, channel = 'albedo') {
  if (!maps || stage === 'vertex' || !tiles.length) return
  const pixels = maps.albedo.image.data,
    n = maps.albedo.image.width,
    orm = maps.orm.image.data,
    normal = maps.normal.image.data
  const env = { pixels, n, orm, normal },
    program = compileStage(stage, rows, env)
  const { port, r } = program,
    leaf = stage === 'leaf'
  const alpha = port('opacity'),
    relief = port('relief')
  const side = tiles[0].canvas.width
  const items = tiles.map(({ canvas, node }) => {
    const ctx = canvas.getContext('2d'),
      img = ctx.createImageData(side, side)
    const output = node.type === 'surface'
    const loc = output ? port(channel) : program.slot(node.id)
    return {
      ctx,
      img,
      bytes: img.data,
      output,
      loc,
      type: node.type,
      colour: output
        ? channel === 'albedo' || channel === 'normal'
        : shaderNodes[node.type].output === 'color',
    }
  })
  for (let y = 0, i = 0; y < side; y++) {
    const py = n - 1 - Math.floor(((y + 0.5) * n) / side)
    env.v = (py + 0.5) / n
    for (let x = 0; x < side; x++, i += 4) {
      const px = Math.floor(((x + 0.5) * n) / side),
        j = (env.j = 4 * (py * n + px))
      env.u = (px + 0.5) / n
      program.run()
      for (const { bytes: d, loc, colour, type, output } of items) {
        if (colour) {
          const data = output && channel === 'normal' ? normal : pixels
          for (let c = 0; c < 3; c++) d[i + c] = loc ? 255 * r[loc + c] : data[j + c]
          if (output && channel === 'normal' && (loc || relief)) {
            const k = relief ? Math.min(4, Math.max(0, r[relief])) : 1
            const a = (d[i] - 128) * k,
              b = (d[i + 1] - 128) * k,
              c = Math.max(1, d[i + 2] - 128),
              f = 127 / Math.hypot(a, b, c)
            d[i] = 128 + a * f
            d[i + 1] = 128 + b * f
            d[i + 2] = 128 + c * f
          }
        } else {
          const value =
            output && channel === 'opacity'
              ? pixels[j + 3] * (alpha ? r[alpha] : 1)
              : loc
                ? r[loc] * 255
                : orm[j + ['ao', 'roughness', 'metallic', 'height'].indexOf(channel)]
          d[i] = d[i + 1] = d[i + 2] = value
        }
        d[i + 3] =
          leaf && (output ? channel === 'albedo' : ['cel', 'texture', 'luma'].includes(type))
            ? pixels[j + 3] * (alpha && output ? r[alpha] : 1)
            : 255
      }
    }
  }
  for (const { ctx, img } of items) ctx.putImageData(img, 0, 0)
}
