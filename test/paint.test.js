import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4 } from 'three'
import { composite } from '../editor/paint/wrap.js'
import { sheet, savePaint, loadPaint, pixels, size, limit } from '../editor/paint/sheets.js'
import { stroke } from '../editor/paint/brush.js'
import { readProject } from '../editor/projects.js'
import { createTree } from '../src/index.js'
import { paintSurface } from '../editor/paint/projection.js'

const center = size / 2
const pixel = (center * size + center) * 4
const red = [255, 0, 0],
  blue = [0, 0, 255]
test('2D paint rebuilds material channels, preserves cutouts and restores clean source maps', () => {
  const tree = createTree({ species: 'English Oak', resolution: 256, barkResolution: 256 })
  const surface = paintSurface(tree)
  const original = { ...tree.maps }
  const layers = ['leaf', 'bark'].map((target) => {
    const l = sheet(target, 'Light')
    l.relief = 1.3
    tip(l, 'Brush', [255, 250, 224], 365)(420, 395)
    return l
  })
  const paint = savePaint([], false, layers)
  surface.load(readProject({ species: 'English Oak', paint }).paint)
  for (const name of ['leaf', 'bark']) {
    const { albedo, orm, normal } = tree.maps[name]
    const base = original[name]
    assert.equal(tree.getObjectByName(name).material.map, albedo)
    const changed = (a, b, c) => a.image.data.some((v, i) => i % 4 === c && v !== b.image.data[i])
    assert(changed(albedo, base.albedo, 0))
    assert(!changed(albedo, base.albedo, 3))
    assert(changed(normal, base.normal, 0))
    for (const c of [0, 1, 3]) assert(changed(orm, base.orm, c))
    assert(!changed(orm, base.orm, 2))
  }
  surface.load(undefined)
  for (const name of ['leaf', 'bark']) assert.equal(tree.maps[name], original[name])
})
function paper() {
  const layer = sheet('leaf', 'Highlights')
  layer.bias = 3
  layer.matrix = new Matrix4().identity().toArray()
  layer.depth = new Uint8Array(2 * pixels)
  for (let i = 0; i < layer.depth.length; i += 2) layer.depth[i] = 128
  return layer
}
function tip(layer, tool, colour = red, radius = 15) {
  return stroke(layer, { tool, colour, radius, flow: 1, hardness: 1 }, size, size)
}
test('a projected sheet excludes gaps in the foreground and hidden points at the same UV', () => {
  const layer = paper()
  layer.depth[pixel / 2 + 2] = 0
  tip(layer, 'Brush')(center, center)
  assert.deepEqual([...layer.ink.slice(pixel, pixel + 4)], [...red, 255])
  assert.equal(layer.ink[pixel + 7], 0)
  const base = [0, 0, 0]
  assert.equal(composite([layer], 0, 0, 0, base), 1)
  assert.deepEqual(base, [1, 0, 0])
  layer.matrix[11] = 1
  assert.equal(composite([layer], 0, 0, 0.1, base), 0)
  assert.equal(composite([layer], 0, 0, -0.1, base), 0)
})
test('compressed raw paint, camera, blend and UV override survive a plant JSON round trip', () => {
  const layer = paper()
  layer.view = [0, 0, 1, 0, 0, 0]
  layer.opacity = 0.6
  layer.blend = 2
  tip(layer, 'Brush')(center, center)
  const paint = savePaint([layer, sheet('bark', 'Shadow')], true)
  assert(paint.layers[0].data.length < 100000)
  const project = readProject(JSON.parse(JSON.stringify({ species: 'English Oak', paint })))
  assert(project.paint.optimized)
  assert.deepEqual(loadPaint(project.paint), [layer, sheet('bark', 'Shadow')])
  assert.throws(() => loadPaint({ ...paint, layers: Array(limit + 1).fill(layer) }))
  assert.throws(() => loadPaint({ ...paint, layers: [{ ...paint.layers[0], data: 'AwA=' }] }))
  assert.throws(() => loadPaint({ ...paint, layers: [{ ...paint.layers[0], target: 'other' }] }))
})
test('airbrush builds up, mixer picks up pigment, and eraser restores transparency', () => {
  const layer = paper()
  const spray = tip(layer, 'Airbrush')
  spray(center, center)
  const alpha = layer.ink[pixel + 3]
  spray(center, center)
  assert(alpha > 0 && alpha < layer.ink[pixel + 3] && layer.ink[pixel + 3] < 255)
  tip(layer, 'Mixer', blue)(center, center)
  assert(layer.ink[pixel] > 0 && layer.ink[pixel + 2] > 0)
  tip(layer, 'Eraser')(center, center)
  assert.equal(layer.ink[pixel + 3], 0)
})
test('wet brushes soften and drag ink without losing colour to transparent black', () => {
  const layer = paper()
  tip(layer, 'Brush', red, 4)(center, center)
  tip(layer, 'Blur', red, 24)(center, center)
  assert.equal(layer.ink[pixel + 16], 255)
  assert(layer.ink[pixel + 19] > 0 && layer.ink[pixel + 19] < 255)
  const drag = tip(layer, 'Smudge')
  drag(center, center)
  drag(center + 12, center)
  assert.equal(layer.ink[pixel + 48], 255)
  assert(layer.ink[pixel + 51] > 0)
})
test('sheet order, blend mode and opacity determine flattened linear colour', () => {
  const layer = paper()
  tip(layer, 'Brush')(center, center)
  const top = paper()
  tip(top, 'Brush', blue)(center, center)
  top.opacity = 0.25
  const base = [0, 1, 0]
  composite([layer, top], 0, 0, 0, base)
  assert.deepEqual(base, [0.75, 0, 0.25])
  top.blend = 1
  composite([layer, top], 0, 0, 0, base)
  assert.deepEqual(base, [0.75, 0, 0])
  top.blend = 2
  composite([layer, top], 0, 0, 0, base)
  assert.deepEqual(base, [1, 0, 0.25])
})
