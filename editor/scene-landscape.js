import * as T from 'three'
import { layers, randomStream, sampleStep, sampleTiles, tileSize } from './scene-terrain.js'
import { chunkDimensions, chunks, span } from './scene-chunks.js'

export const tones = [0x6d8451, 0x81583a, 0x787778, 0xc6ad80, 0x674329].map(
  (color) => new T.Color(color),
)

export function landscape(terrain) {
  const group = new T.Group()
  const meshes = new Map()
  const { resolution: n, size } = terrain,
    step = sampleStep(terrain)
  const random = randomStream(7421)
  const bytes = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < bytes.length; i += 4) {
    bytes.fill(168 + random() * 87, i, i + 3)
    bytes[i + 3] = 255
  }
  const noise = new T.DataTexture(bytes, 256, 256)
  noise.generateMipmaps = true
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.magFilter = T.LinearFilter
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.needsUpdate = true
  const material = new T.MeshStandardMaterial({ vertexColors: true, map: noise, roughness: 1 })
  const grid = { value: 4 }
  const cursor = { value: new T.Vector3(0, 0, -1) }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { grid, cursor })
    shader.fragmentShader =
      `uniform float grid; uniform vec3 cursor;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 ground = vMapUv * 12.;
      diffuseColor.rgb *= .78 + texture2D(map, vMapUv * .074).r * .28;
      if (grid > 0.) {
        vec2 p = ground/grid;
        vec2 edge = abs(fract(p-.5)-.5) / max(fwidth(p),vec2(.00001));
        float line = 1.-smoothstep(0.,.9,min(edge.x,edge.y));
        diffuseColor.rgb *= 1. - .34 * line * (1.-smoothstep(.05,.45,length(fwidth(p))));
      }
      if(cursor.z>0.){
        float d=distance(ground,cursor.xy);
        float edge = 1.-smoothstep(0.,max(.02,1.6*fwidth(d)),abs(d-cursor.z));
        diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.13,.58,1.), edge + .24 * max(0.,1.-d/cursor.z));
      }`,
      )
  }
  function update(t, indices) {
    const keys = indices ? sampleTiles(t, indices, 1) : meshes.keys()
    const normal = new T.Vector3(),
      color = new T.Color()
    for (const key of keys) {
      if (!meshes.has(key)) continue
      const {
        geometry,
        userData: { a, b, cols, rows },
      } = meshes.get(key)
      const attr = geometry.attributes
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const x = a + i,
            z = b + j,
            index = z * n + x,
            v = j * (cols + 1) + i
          const u = x * step - size / 2,
            w = z * step - size / 2,
            h = t.heights
          attr.position.setXYZ(v, u, h[index], w)
          attr.uv.setXY(v, u / 12, w / 12)
          const height = (i) => (t.mask?.[i] === 0 ? h[index] : h[i])
          normal
            .set(
              height(index - (x > 0 ? 1 : 0)) - height(index + (x < n - 1 ? 1 : 0)),
              2 * step,
              height(index - (z > 0 ? n : 0)) - height(index + (z < n - 1 ? n : 0)),
            )
            .normalize()
          attr.normal.setXYZ(v, normal.x, normal.y, normal.z)
          color.setScalar(0)
          for (let k = 0; k < layers.length; k++) {
            const weight = t.weights[index * layers.length + k] / 255
            color.r += tones[k].r * weight
            color.g += tones[k].g * weight
            color.b += tones[k].b * weight
          }
          attr.color.setXYZ(v, color.r, color.g, color.b)
        }
      for (const value of Object.values(attr)) value.needsUpdate = true
      geometry.computeBoundingSphere()
      geometry.computeBoundingBox()
    }
  }
  const cells = chunks(terrain)
  const radius = (span(cells) - 1) / 2
  const dimensions = chunkDimensions(terrain)
  const steps = dimensions.resolution - 1
  for (const [x, z] of cells) {
    const parent = terrain.chunks ? new T.Group() : group
    if (terrain.chunks) {
      parent.name = `Terrain ${x},${z}`
      parent.userData.chunk = { x: x * dimensions.size, z: z * dimensions.size, ...dimensions }
      group.add(parent)
    }
    for (let b = (z + radius) * steps; b < (z + radius + 1) * steps; b += tileSize)
      for (let a = (x + radius) * steps; a < (x + radius + 1) * steps; a += tileSize) {
        const cols = Math.min(tileSize, n - 1 - a),
          rows = Math.min(tileSize, n - 1 - b)
        const geometry = new T.PlaneGeometry(1, 1, cols, rows)
        geometry.setAttribute(
          'color',
          new T.BufferAttribute(new Float32Array((cols + 1) * (rows + 1) * 3), 3),
        )
        const mesh = new T.Mesh(geometry, material)
        mesh.userData = { a, b, cols, rows }
        mesh.receiveShadow = true
        meshes.set(a / tileSize + ':' + b / tileSize, mesh)
        parent.add(mesh)
      }
  }
  update(terrain)
  const tiles = [...meshes.values()]
  return {
    group,
    hit: (ray) => ray.intersectObjects(tiles, false)[0]?.point,
    grid,
    cursor,
    update,
    dispose() {
      for (const mesh of meshes.values()) mesh.geometry.dispose()
      material.dispose()
      noise.dispose()
    },
  }
}
