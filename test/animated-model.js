// A two-joint hinge with an unnamed animation target and two different clips.
export function animatedModel(modify = () => {}) {
  const bufferViews = [],
    accessors = [],
    buffers = []
  let byteLength = 0
  function attribute(type, count, values, extra = {}) {
    const array = new Float32Array(values)
    buffers.push(Buffer.from(array.buffer))
    const bufferView =
      bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: array.byteLength }) - 1
    byteLength += array.byteLength
    return accessors.push({ bufferView, count, type, componentType: 5126, ...extra }) - 1
  }
  const attributes = {
    POSITION: attribute('VEC3', 3, [0, 0, 0, 1, 0, 0, 0, 1, 0], { min: [0, 0, 0], max: [1, 1, 0] }),
    NORMAL: attribute('VEC3', 3, [0, 0, 1, 0, 0, 1, 0, 0, 1]),
    WEIGHTS_0: attribute('VEC4', 3, [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
    JOINTS_0: attribute('VEC4', 3, new Array(12).fill(0), { componentType: 5121 }),
  }
  buffers.at(-1)[8] = 1
  const input = attribute('SCALAR', 2, [0, 1], { min: [0], max: [1] })
  const animations = ['Lift', 'Slide'].map((name, i) => ({
    name,
    channels: [{ sampler: 0, target: { node: 2, path: 'translation' } }],
    samplers: [{ input, output: attribute('VEC3', 2, [0, 0, 0, i, 1 - i, 0]) }],
  }))
  const doc = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0, 1] }],
    nodes: [{ mesh: 0, skin: 0 }, { name: 'Base', children: [2] }, {}],
    skins: [{ joints: [1, 2] }],
    animations,
    meshes: [{ primitives: [{ attributes }] }],
    buffers: [{ byteLength }],
    bufferViews,
    accessors,
  }
  modify(doc, attribute)
  doc.buffers[0].byteLength = byteLength
  const text = JSON.stringify(doc)
  const json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4))
  const words = (...values) => Buffer.from(new Uint32Array(values).buffer)
  return Buffer.concat([
    words(0x46546c67, 2, 28 + json.length + byteLength, json.length, 0x4e4f534a),
    json,
    words(byteLength, 0x004e4942),
    ...buffers,
  ])
}
