import { BufferAttribute } from 'three'
import { eucalypts } from './plants/australian-trees.js'

// A narrow blade becomes a proxy for a spray when its projected length
// falls below 3% of the view. The offset from its petiole keeps that
// attachment fixed. Pack it alongside the span already measured for wind.
function sprayScale(p) {
  return p.shape === 'lance' &&
    p.leafSource === 'native' &&
    p.leafForm === 'native' &&
    !p.planes &&
    !p.epiphytes &&
    (p.organ === 'native' || p.organ === 'none')
    ? (eucalypts[p.species]?.sprayScale ?? 1)
    : 1
}

export function sprayShader(material, p) {
  const scale = sprayScale(p)
  if (scale <= 1) return
  const original = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + '-spray'
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer)
    shader.uniforms.sprayGain = { value: scale - 1 }
    shader.vertexShader =
      'attribute vec3 sprayOffset; uniform float sprayGain;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        mat4 sprayView = modelViewMatrix;
        #ifdef USE_INSTANCING
          sprayView *= instanceMatrix;
        #endif
        vec3 offsetFromStem = sprayOffset * wind.w * 1.25;
        float stemDepth = -(sprayView * vec4(position - offsetFromStem, 1.)).z;
        float viewSpan = isPerspectiveMatrix(projectionMatrix) ? max(.001, stemDepth) : 1.;
        float projected = .5 * wind.w * length(sprayView[1].xyz) * projectionMatrix[1][1] / viewSpan;
        transformed += offsetFromStem * sprayGain * (1. - smoothstep(.006, .03, projected));`,
      )
  }
}

// Nature grids use bits 0–13 for tessellation and topology.
export const flutterGrid = 1 << 14

// One RGBA8 attribute per vertex. Keep the base grid even on detailed
// models because the lower LODs are reconstructed from those samples.
export function leafWind(g, leaves, p) {
  const pos = g.attributes.position
  if (!pos.count || g.hasAttribute('wind')) return
  const packed = new Uint8Array(pos.count * 4)
  const attr = new BufferAttribute(packed, 4, true)
  g.setAttribute('wind', attr)
  const stride = g.userData.bladeStride ?? pos.count / leaves
  const grids = (p.asset === 'nature' || g.userData.epiphytes) && g.lodGrids
  if (!grids && (!g.rigLinks?.length || !Number.isInteger(stride))) {
    // Crossed cards bend together, including vertices on intersecting planes.
    if (p.planes)
      for (let i = 0; i < pos.count; i++)
        attr.setXYZW(
          i,
          Math.max(0, Math.min(1, pos.getY(i) / p.height)),
          0.4,
          0.62,
          Math.min(1, p.height),
        )
    return
  }
  const offsets =
    sprayScale(p) > 1 && [6, 9].includes(stride)
      ? new BufferAttribute(new Int8Array(pos.count * 3), 3, true)
      : null
  if (offsets) g.setAttribute('sprayOffset', offsets)
  const points = pos.array
  const distance = (a, b) =>
    Math.hypot(points[a] - points[b], points[a + 1] - points[b + 1], points[a + 2] - points[b + 2])
  function fill(start, end, id, width, rows, detail = false) {
    const root = ((detail ? id * stride : start) + (width >> 1)) * 3
    const span = Math.max(0.0001, distance(root, root + (rows - 1) * width * 3))
    const hash = Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(p.seed, 0x27d4eb2d)
    const phase = hash >>> 24,
      flex = (hash >>> 12) & 255,
      size = Math.min(255, Math.round(span * 255))
    for (let i = start; i < end; i++) {
      const weight = detail
        ? Math.min(1, distance(root, i * 3) / span)
        : Math.floor((i - start) / width) / (rows - 1)
      const j = i * 4
      packed[j] = Math.round(weight * 255)
      packed[j + 1] = phase
      packed[j + 2] = flex
      packed[j + 3] = size
      if (offsets && span < 1 && size) {
        const k = i * 3
        const unit = 255 / (size * 1.25)
        offsets.setXYZ(
          i,
          (points[k] - points[root]) * unit,
          (points[k + 1] - points[root + 1]) * unit,
          (points[k + 2] - points[root + 2]) * unit,
        )
      }
    }
  }
  if (grids) {
    // A single mesh contains stems, flowers and blades of different sizes.
    // Pin the first row of each live blade and leave structural patches still.
    let start = g.userData.hostVertices ?? 0
    for (let k = 0; k < grids.length; k += 3) {
      const rows = grids[k] + 1,
        width = grids[k + 1] + 1
      const end = start + rows * width
      if (grids[k + 2] & flutterGrid) fill(start, end, k / 3, width, rows)
      start = end
    }
    if (p.asset === 'nature' || !leaves) return
  }
  const width = stride === 294 ? 49 : stride === 873 ? 97 : 3
  const rows = stride / width
  for (let id = 0; id < leaves; id++) fill(id * stride, (id + 1) * stride, id, width, rows)
  const detail = g.rigDetails
  for (let i = 0; i < (detail?.length ?? 0); i += 2)
    fill(
      detail[i],
      detail[i + 2] ?? g.userData.hostVertices ?? pos.count,
      detail[i + 1],
      width,
      rows,
      true,
    )
}
