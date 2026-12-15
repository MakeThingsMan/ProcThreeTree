import * as T from 'three'
import { createTree, bakeImpostor, assembleForest } from '../src/index.js'
const renderer = new T.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true })
renderer.setSize(128, 128)
const tree = createTree({ species: 'English Oak', branches: 6, forks: 3, resolution: 128 })
const atlas = bakeImpostor(renderer, tree, { grid: 3, tile: 64, supersample: 1, leafMask: true })
const plan = {
  instances: [0, 50, 100].map((x) => ({
    x,
    y: 0,
    z: 0,
    model: 0,
    yaw: 0,
    width: 1,
    height: 1,
    depth: 1,
    tint: [1, 0.4, 0.2],
  })),
}
const forest = assembleForest(plan, [tree], [atlas])
const scene = new T.Scene()
scene.add(forest, new T.HemisphereLight())
const cam = new T.PerspectiveCamera(60, 1, 0.1, 500)
const batch = forest.batches[0]
const gl = renderer.getContext()
let gpu
const target = batch.far.instanceColor.array
const original = gl.bufferData.bind(gl)
gl.bufferData = (dest, src, ...args) => {
  if (src === target) gpu = gl.getParameter(gl.ARRAY_BUFFER_BINDING)
  return original(dest, src, ...args)
}
const state = []
function step(x, z, render) {
  cam.position.set(x, atlas.center.y, z)
  cam.lookAt(x, atlas.center.y, 0)
  forest.updateLOD(cam)
  const q = {
    x,
    z,
    active: [...batch.active],
    ranges: structuredClone(batch.far.instanceColor.updateRanges),
  }
  if (render) {
    renderer.render(scene, cam)
    if (!gpu) throw Error('Missing GPU colour buffer')
    const arr = new Float32Array(target.length)
    gl.bindBuffer(gl.COPY_READ_BUFFER, gpu)
    gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, arr)
    if (gl.getError() !== gl.NO_ERROR) throw Error('Read failed')
    gl.bindBuffer(gl.COPY_READ_BUFFER, null)
    q.cpuRed = [target[0], target[3], target[6]]
    q.gpuRed = [arr[0], arr[3], arr[6]]
    q.equal = arr.every((v, i) => v === target[i])
  }
  state.push(q)
}
step(0, 18, true)
step(50, 18, false)
step(100, 18, true)
step(50, 180, true)
if (JSON.stringify(state.map((q) => q.active)) !== '[[0],[1],[2],[]]')
  throw Error('Expected three distinct near trees followed by a full stand of impostors')
// Keep all trees on the far draw while inspecting the centre tree close up.
cam.position.z = atlas.radius * 2
scene.remove(scene.children.find((node) => node.isHemisphereLight))
function pixels() {
  renderer.render(scene, cam)
  const data = new Uint8Array(128 * 128 * 4)
  gl.readPixels(0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, data)
  return data
}
function red() {
  return pixels().reduce((sum, value, i) => sum + (i % 4 === 0 ? value : 0), 0)
}
for (const lamp of [new T.PointLight(), new T.SpotLight()]) {
  lamp.position.copy(cam.position)
  lamp.intensity = 2000
  if (lamp.target) {
    lamp.target.position.set(50, atlas.center.y, 0)
    scene.add(lamp.target)
  }
  scene.add(lamp)
  const lit = red()
  lamp.distance = 0.1
  if (lit <= red()) throw Error(lamp.type + ' failed to illuminate far trees')
  scene.remove(lamp)
}
scene.add(new T.HemisphereLight())
const still = pixels()
batch.far.instanceColor.setXYZ(1, 0, 0, 0)
batch.far.instanceColor.needsUpdate = true
const blackLeaves = red()
batch.far.instanceColor.setXYZ(1, 1, 0.4, 0.2)
batch.far.instanceColor.needsUpdate = true
if (!blackLeaves || blackLeaves >= red()) throw Error('Expected leaf tint to spare billboard bark')
const fields = [[50, 0, 0, 5, 2, 0, 1, 0]]
forest.updateWind(0, 1, { fields })
const leaning = pixels()
forest.updateWind(1, 1, { fields })
if (pixels().every((v, i) => v === leaning[i])) throw Error('Wind did not animate the far tree')
fields[0][0] = 200
forest.updateWind(1, 1, { fields })
if (pixels().some((v, i) => v !== still[i])) throw Error('Wind moved an out-of-zone far tree')
forest.dispose()
atlas.dispose()
tree.dispose()
renderer.dispose()
fetch('/result', {
  method: 'POST',
  body: (state.some((q) => q.equal === false) ? 'FAIL' : 'PASS') + ' ' + JSON.stringify(state),
})
