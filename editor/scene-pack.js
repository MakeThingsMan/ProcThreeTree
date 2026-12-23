// Lossless packing for generated GLBs that live inside a saved scene. Neighbouring vertices
// are alike, so storing differences by byte plane makes a plant several times smaller.
// Exports are written from the unpacked geometry and stay ordinary glTF.
const name = 'TREEGEN_packed',
  limit = 128 * 1024 ** 2,
  // Generated positions and normals are rounded to these steps.
  fine = 8192
const sizes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 },
  widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }
const readers = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array }

function chunks(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const length = view.getUint32(12, true),
    start = 20 + length
  if (start + 8 > bytes.length || view.getUint32(start, true) > bytes.length - start - 8) throw Error('Invalid GLB.')
  return {
    json: JSON.parse(new TextDecoder().decode(bytes.subarray(20, start))),
    bin: bytes.slice(start + 8, start + 8 + view.getUint32(start, true)),
  }
}
function join(json, bin) {
  const text = new TextEncoder().encode(JSON.stringify(json))
  const head = Math.ceil(text.length / 4) * 4,
    body = Math.ceil(bin.length / 4) * 4
  const out = new Uint8Array(28 + head + body).fill(32, 20 + text.length, 20 + head)
  const view = new DataView(out.buffer)
  const words = [[0, 0x46546c67], [4, 2], [8, out.length], [12, head], [16, 0x4e4f534a], [20 + head, body], [24 + head, 0x004e4942]]
  for (const [at, value] of words) view.setUint32(at, value, true)
  out.set(text, 20)
  out.set(bin, 28 + head)
  return out
}
async function stream(bytes, transform, most = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader(),
    parts = []
  let total = 0
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    if ((total += part.value.length) > most) {
      await reader.cancel()
      throw Error('Model exceeds the decoded geometry budget.')
    }
    parts.push(part.value)
  }
  const out = new Uint8Array(total)
  total = 0
  for (const part of parts) {
    out.set(part, total)
    total += part.length
  }
  return out
}

// Turns words into differences from the element before, folds the sign away and groups bytes.
function filter(words, width) {
  const n = words.length,
    size = words.BYTES_PER_ELEMENT,
    top = size * 8 - 1,
    out = new Uint8Array(n * size)
  for (let i = 0; i < n; i++) {
    const d = ((words[i] - (i < width ? 0 : words[i - width])) << (31 - top)) >> (31 - top)
    const v = (d << 1) ^ (d >> 31)
    for (let b = 0; b < size; b++) out[b * n + i] = v >>> (8 * b)
  }
  return out
}
function restore(bytes, Type, width) {
  const n = bytes.length / Type.BYTES_PER_ELEMENT,
    words = new Type(n)
  for (let i = 0; i < n; i++) {
    let v = 0
    for (let b = 0; b < Type.BYTES_PER_ELEMENT; b++) v |= bytes[b * n + i] << (8 * b)
    words[i] = ((v >>> 1) ^ -(v & 1)) + (i < width ? 0 : words[i - width])
  }
  return words
}

export async function packGLB(bytes) {
  const { json, bin } = chunks(bytes)
  const views = []
  for (const { bufferView: index, componentType, type, count } of json.accessors ?? []) {
    const { byteOffset = 0, byteLength } = json.bufferViews[index]
    const size = sizes[componentType],
      width = widths[type]
    // Interleaved or padded data stays as it is.
    if (!width || byteLength !== count * size * width || byteOffset % size || views.some(([v]) => v === index)) continue
    let words = new readers[size](bin.buffer, byteOffset, count * width)
    let step = 0
    if (componentType === 5126) {
      const values = new Float32Array(bin.buffer, byteOffset, count * width)
      if (!values.every((v) => Number.isInteger(v * fine) && Math.abs(v) < 65536 && !Object.is(v, -0))) continue
      words = Uint32Array.from(values, (v) => v * fine)
      step = fine
    }
    bin.set(filter(words, width), byteOffset)
    views.push([index, size, width, step])
  }
  const packed = await stream(bin, new CompressionStream('deflate-raw'))
  const extensions = { ...json.extensions, [name]: { byteLength: bin.length, views } }
  return join({ ...json, extensionsUsed: [...(json.extensionsUsed ?? []), name], extensionsRequired: [...(json.extensionsRequired ?? []), name], extensions }, sized(packed))
}
// The compressed length must survive the padding of a GLB chunk.
function sized(bytes) {
  const out = new Uint8Array(4 + bytes.length)
  new DataView(out.buffer).setUint32(0, bytes.length, true)
  out.set(bytes, 4)
  return out
}

// Returns other GLBs unchanged.
export async function unpackGLB(bytes) {
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true)
  if (!new TextDecoder().decode(bytes.subarray(20, 20 + length)).includes(name)) return bytes
  const { json, bin: body } = chunks(bytes)
  const { byteLength, views } = json.extensions?.[name] ?? {}
  const size = new DataView(body.buffer).getUint32(0, true)
  if (!(byteLength <= limit) || !Array.isArray(views) || views.length > json.bufferViews?.length || size > body.length - 4) throw Error('Invalid packed model.')
  const bin = await stream(body.subarray(4, 4 + size), new DecompressionStream('deflate-raw'), byteLength)
  if (bin.length !== byteLength) throw Error('Invalid packed model.')
  for (const [index, wordSize, width, step] of views) {
    const Type = readers[wordSize],
      { byteOffset = 0, byteLength: span } = json.bufferViews?.[index] ?? {}
    if (!Type || !(width >= 1 && width <= 4) || !(byteOffset + span <= bin.length) || span % (wordSize * width) || byteOffset % wordSize)
      throw Error('Invalid packed model.')
    const words = restore(bin.slice(byteOffset, byteOffset + span), Type, width)
    const plain = step ? Float32Array.from(new Int32Array(words.buffer), (v) => v / step) : words
    bin.set(new Uint8Array(plain.buffer), byteOffset)
  }
  delete json.extensions[name]
  for (const key of ['extensionsUsed', 'extensionsRequired']) json[key] = json[key]?.filter((v) => v !== name)
  for (const key of ['extensions', 'extensionsUsed', 'extensionsRequired'])
    if (json[key] && !Object.keys(json[key]).length) delete json[key]
  return join(json, bin)
}
