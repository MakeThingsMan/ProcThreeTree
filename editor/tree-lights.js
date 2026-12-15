// String lights for conifers in the Christmas theme. They belong to the viewport only:
// materials are swapped for one synchronous draw and nothing is added to the tree, so
// recipes, model and engine exports, impostor captures and PNG snapshots stay clean.
import * as T from 'three'
import { assetCatalog } from '../src/catalog.js'
import { random } from '../src/rules.js'

const conifers = new Set(
  assetCatalog.filter((item) => item.isTree && item.tags.includes('conifer')).map((item) => item.name),
)
export const isLitSpecies = (species) => conifers.has(species)

export const lightPalettes = {
  warm: ['#ffa64a', '#ffae58', '#ffb766'],
  colour: ['#ff2a1c', '#18d04a', '#2a6bff', '#ffa21f', '#ff36a0'],
}
const ROWS = 48,
  SECTORS = 40,
  KEEP = 12

// Sort a sample of the crown into cells around the trunk, so each bulb can hang on real foliage.
function crownCells(tree, rng) {
  const { position, index } = {
    position: tree.children[1].geometry.attributes.position,
    index: tree.children[1].geometry.index,
  }
  const box = new T.Box3(),
    p = new T.Vector3()
  const stride = Math.max(1, Math.floor(index.count / 160000))
  const points = []
  for (let i = 0; i < index.count; i += stride) {
    p.fromBufferAttribute(position, index.getX(i))
    box.expandByPoint(p)
    points.push(p.x, p.y, p.z)
  }
  if (!points.length) return null
  const height = Math.max(0.001, box.max.y - box.min.y)
  const row = (y) => Math.min(ROWS - 1, Math.floor(((y - box.min.y) / height) * ROWS))
  // Follow a leaning or curved leader.
  const axis = Array.from({ length: ROWS }, () => [0, 0, 0])
  for (let i = 0; i < points.length; i += 3) {
    const a = axis[row(points[i + 1])]
    a[0] += points[i]
    a[1] += points[i + 2]
    a[2]++
  }
  for (const [i, a] of axis.entries()) {
    if (a[2]) ((a[0] /= a[2]), (a[1] /= a[2]))
    else if (i) axis[i] = [...axis[i - 1]]
  }
  const cells = Array.from({ length: ROWS * SECTORS }, () => ({ seen: 0, reach: 0, points: [] }))
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i], points[i + 1], points[i + 2]]
    const r = row(y),
      dx = x - axis[r][0],
      dz = z - axis[r][1],
      radius = Math.hypot(dx, dz)
    const sector = Math.floor(((Math.atan2(dz, dx) / (2 * Math.PI) + 1) % 1) * SECTORS) % SECTORS
    const cell = cells[r * SECTORS + sector]
    cell.reach = Math.max(cell.reach, radius)
    cell.seen++
    const slot = cell.points.length < KEEP ? cell.points.length : Math.floor(rng() * cell.seen)
    if (slot < KEEP) cell.points[slot] = [x, y, z, radius]
  }
  const reach = axis.map((_, r) => {
    let sum = 0
    for (let s = 0; s < SECTORS; s++) sum += cells[r * SECTORS + s].reach
    return sum / SECTORS
  })
  return { box, height, cells, axis, reach }
}

// Wind one string from the lowest boughs to the leader. Most bulbs sit near the branch tips
// and some go deeper, as in a hand-dressed tree.
export function placeBulbs(tree, seed = 1) {
  const rng = random((tree.recipe.seed ^ 0x2512) + seed)
  const crown = crownCells(tree, rng)
  if (!crown) return { bulbs: [], height: 1, box: new T.Box3() }
  const { box, height, cells, reach } = crown
  let area = 0
  for (const r of reach) area += (2 * Math.PI * r * height) / ROWS
  const total = T.MathUtils.clamp(Math.round((area / (height * height)) * 950), 260, 1100)
  const along = Math.sqrt(area / total / 1.7),
    pitch = along * 1.7
  const bulbs = []
  let angle = rng() * 6.28,
    y = 0
  for (let guard = 0; y < height && guard < 4000; guard++) {
    const at = Math.min(ROWS - 1, Math.floor((y / height) * ROWS))
    const radius = Math.max(reach[at], height * 0.012)
    const step = Math.min(1.3, along / radius) * (0.8 + rng() * 0.4)
    angle += step
    y += (pitch * step) / (2 * Math.PI)
    const wave = y + Math.sin(angle * 5.3) * pitch * 0.3
    const r = T.MathUtils.clamp(Math.floor((wave / height) * ROWS), 0, ROWS - 1)
    const s = Math.floor((((angle / (2 * Math.PI)) % 1) + 1) * SECTORS) % SECTORS
    const cell = cells[r * SECTORS + s]
    if (!cell.points.length) continue
    const target = cell.reach * (rng() < 0.24 ? 0.4 + rng() * 0.3 : 0.84 + rng() * 0.16)
    let best = cell.points[0]
    for (const point of cell.points)
      if (Math.abs(point[3] - target) < Math.abs(best[3] - target)) best = point
    bulbs.push({ x: best[0], y: best[1], z: best[2], phase: rng(), order: bulbs.length })
  }
  return { bulbs, height, box, spacing: along }
}

const linear = (hex) => new T.Color(hex)

// Every bulb adds to a coarse volume of colour and mean direction. The tree and the snow read
// it back, so hundreds of lights cost two texture lookups.
function lightVolume(bulbs, box, height) {
  const pad = height * 0.09
  const min = box.min.clone().subScalar(pad),
    size = box.getSize(new T.Vector3()).addScalar(2 * pad)
  const cell = Math.max(size.y / 64, size.x / 48, size.z / 48)
  const n = ['x', 'y', 'z'].map((k) => Math.max(4, Math.ceil(size[k] / cell)))
  size.set(n[0], n[1], n[2]).multiplyScalar(cell)
  const count = n[0] * n[1] * n[2]
  const colour = new Float32Array(count * 4),
    way = new Float32Array(count * 4)
  const range = Math.ceil((height * 0.085) / cell),
    soft = (cell * 0.75) ** 2,
    fade = height * 0.026
  for (const { x, y, z, rgb } of bulbs) {
    const c = [(x - min.x) / cell - 0.5, (y - min.y) / cell - 0.5, (z - min.z) / cell - 0.5]
    const from = c.map((v) => Math.max(0, Math.floor(v) - range)),
      to = c.map((v, i) => Math.min(n[i] - 1, Math.ceil(v) + range))
    for (let k = from[2]; k <= to[2]; k++)
      for (let j = from[1]; j <= to[1]; j++)
        for (let i = from[0]; i <= to[0]; i++) {
          const dx = (c[0] - i) * cell,
            dy = (c[1] - j) * cell,
            dz = (c[2] - k) * cell
          const d2 = dx * dx + dy * dy + dz * dz,
            d = Math.sqrt(d2)
          // Needles absorb the light quickly, which keeps each pool of light distinct.
          const e = (soft / (d2 + soft)) * Math.exp(-d / fade)
          const o = 4 * (i + n[0] * (j + n[1] * k))
          for (let q = 0; q < 3; q++) colour[o + q] += e * rgb[q]
          way[o] += (e * dx) / (d + 1e-5)
          way[o + 1] += (e * dy) / (d + 1e-5)
          way[o + 2] += (e * dz) / (d + 1e-5)
          way[o + 3] += e
        }
  }
  // Expose for the bulbs' own surroundings, so a sapling and a tall fir glow alike.
  let sum = 0
  for (const { x, y, z } of bulbs) {
    const i = Math.floor((x - min.x) / cell),
      j = Math.floor((y - min.y) / cell),
      k = Math.floor((z - min.z) / cell)
    sum += way[4 * (i + n[0] * (j + n[1] * k)) + 3]
  }
  const gain = bulbs.length / Math.max(1e-6, sum)
  for (let o = 0; o < way.length; o += 4) {
    for (let q = 0; q < 3; q++) {
      colour[o + q] = T.DataUtils.toHalfFloat(Math.min(60, colour[o + q] * gain))
      way[o + q] = way[o + q] / Math.max(1e-6, way[o + 3])
    }
    way[o + 3] = 1
  }
  const texture = (data, type) => {
    const t = new T.Data3DTexture(data, ...n)
    t.format = T.RGBAFormat
    t.type = type
    t.minFilter = t.magFilter = T.LinearFilter
    t.unpackAlignment = 1
    t.needsUpdate = true
    return t
  }
  return {
    min,
    size,
    colour: texture(Uint16Array.from(colour), T.HalfFloatType),
    way: texture(
      Uint8Array.from(way, (v) => Math.round(v * 127.5 + 127.5)),
      T.UnsignedByteType,
    ),
  }
}

// Light spilling on the snow around the trunk.
function groundPool(bulbs, height) {
  const n = 96,
    radius = height * 1.5
  const sum = new Float32Array(n * n * 3)
  const step = Math.max(1, Math.floor(bulbs.length / 260))
  let peak = 0
  for (let b = 0; b < bulbs.length; b += step) {
    const { x, y, z, rgb } = bulbs[b]
    const h = Math.max(y, height * 0.05)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const dx = ((i + 0.5) / n - 0.5) * 2 * radius - x,
          dz = ((j + 0.5) / n - 0.5) * 2 * radius - z
        const e = h / (dx * dx + dz * dz + h * h) ** 1.5
        for (let q = 0; q < 3; q++) peak = Math.max(peak, (sum[(j * n + i) * 3 + q] += e * rgb[q]))
      }
  }
  const data = new Uint16Array(n * n * 4)
  for (let i = 0; i < n * n; i++)
    for (let q = 0; q < 3; q++) data[i * 4 + q] = T.DataUtils.toHalfFloat(sum[i * 3 + q] / (peak || 1))
  const map = new T.DataTexture(data, n, n, T.RGBAFormat, T.HalfFloatType)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return { map, radius }
}

const additive = {
  transparent: true,
  depthWrite: false,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneFactor,
  // The page shows through the canvas. Add light to it without making the canvas opaque.
  blendSrcAlpha: T.ZeroFactor,
  blendDstAlpha: T.OneFactor,
}
const twinkleGLSL = `
uniform float time, twinkle;
float shine(float phase){
  float a=sin(time*(1.1+phase*1.7)+phase*61.);
  return mix(1.,.5+.62*smoothstep(-.9,.5,a),twinkle);
}`

// Faceted C7 bulb: dark socket, then a pointed glass.
const profile = [
  [0, -0.5],
  [0.3, -0.5],
  [0.3, 0.05],
  [0.5, 0.35],
  [0.44, 0.95],
  [0.2, 1.4],
  [0, 1.55],
].map(([x, y]) => new T.Vector2(x, y))

function bulbMesh(bulbs, size, uniforms) {
  const shape = new T.LatheGeometry(profile, 7)
  const sp = shape.attributes.position,
    count = sp.count
  const position = new Float32Array(bulbs.length * count * 3),
    colour = new Float32Array(bulbs.length * count * 4),
    index = new Uint32Array(bulbs.length * shape.index.count)
  const q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3(),
    v = new T.Vector3()
  for (const [b, bulb] of bulbs.entries()) {
    dir.set(Math.sin(bulb.phase * 40), 0.8 - bulb.phase * 1.5, Math.cos(bulb.phase * 97)).normalize()
    q.setFromUnitVectors(up, dir)
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(sp, i)
      const glass = v.y > 0
      v.multiplyScalar(size).applyQuaternion(q)
      position.set([bulb.x + v.x, bulb.y + v.y, bulb.z + v.z], (b * count + i) * 3)
      const c = glass ? bulb.rgb.map((x) => 0.35 + x * 1.25) : [0.012, 0.03, 0.018]
      colour.set([...c, glass ? bulb.phase : -1], (b * count + i) * 4)
    }
    for (let i = 0; i < shape.index.count; i++)
      index[b * shape.index.count + i] = shape.index.getX(i) + b * count
  }
  shape.dispose()
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(position, 3))
  geometry.setAttribute('tint', new T.BufferAttribute(colour, 4))
  geometry.setIndex(new T.BufferAttribute(index, 1))
  return new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `attribute vec4 tint;varying vec3 colour;${twinkleGLSL}
      void main(){
        #include <begin_vertex>
        colour=tint.rgb*(tint.a<0.?1.:shine(tint.a));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
      }`,
      fragmentShader: `varying vec3 colour;
      void main(){gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
}

function wireMesh(bulbs, spacing) {
  const position = []
  const steps = 4
  for (let i = 1; i < bulbs.length; i++) {
    const a = bulbs[i - 1],
      b = bulbs[i]
    const length = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
    if (length > spacing * 2.2) continue
    const at = (t) => [
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t - length * 0.22 * t * (1 - t),
      a.z + (b.z - a.z) * t,
    ]
    for (let s = 0; s < steps; s++) position.push(...at(s / steps), ...at((s + 1) / steps))
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  return new T.LineSegments(geometry, new T.LineBasicMaterial({ color: 0x13301f }))
}

// The camera's glare around each bulb. It reaches in front of nearby needles but stays
// behind a whole bough.
function glareMesh(bulbs, size, height, uniforms) {
  const n = bulbs.length
  const position = new Float32Array(n * 12),
    corner = new Float32Array(n * 8),
    tint = new Float32Array(n * 16),
    index = new Uint32Array(n * 6)
  for (const [b, bulb] of bulbs.entries()) {
    for (let i = 0; i < 4; i++) {
      position.set([bulb.x, bulb.y, bulb.z], (b * 4 + i) * 3)
      corner.set([i & 1 ? 1 : -1, i & 2 ? 1 : -1], (b * 4 + i) * 2)
      tint.set([...bulb.rgb, bulb.phase], (b * 4 + i) * 4)
    }
    index.set(
      [0, 1, 2, 2, 1, 3].map((i) => i + b * 4),
      b * 6,
    )
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(position, 3))
  geometry.setAttribute('corner', new T.BufferAttribute(corner, 2))
  geometry.setAttribute('tint', new T.BufferAttribute(tint, 4))
  geometry.setIndex(new T.BufferAttribute(index, 1))
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      ...additive,
      uniforms: { ...uniforms, size: { value: size * 11 }, lift: { value: height * 0.02 } },
      vertexShader: `attribute vec2 corner;attribute vec4 tint;
      uniform float size,lift;varying vec2 at;varying vec3 colour;varying float spin,near;${twinkleGLSL}
      void main(){
        #include <begin_vertex>
        vec4 view=modelViewMatrix*vec4(transformed,1.);
        // Keep distant bulbs at least a couple of pixels wide.
        float radius=max(size*(.75+.5*fract(tint.a*7.3)),-view.z*.0062);
        // Up close the glass itself is visible, so the glare eases off.
        near=smoothstep(.012,.06,radius/-view.z);
        view.xyz*=1.-lift/max(lift*2.,length(view.xyz));
        view.xy+=corner*radius;
        at=corner;spin=tint.a*1.6;colour=tint.rgb*shine(tint.a);
        gl_Position=projectionMatrix*view;
      }`,
      fragmentShader: `varying vec2 at;varying vec3 colour;varying float spin,near;
      void main(){
        float r=length(at);if(r>1.)discard;
        float edge=1.-r;
        float core=exp(-r*r*150.);
        float halo=.16*exp(-r*r*16.)+.05*edge*edge;
        float a=atan(at.y,at.x)+spin;
        float rays=pow(abs(cos(a*3.)),26.)*.2*exp(-r*5.5);
        vec3 light=colour*(halo+rays+core*1.4*(1.-near*.8))+vec3(1.,.95,.86)*core*.85*(1.-near);
        light*=1.-near*.35;
        gl_FragColor=vec4(light*edge,1.);
      }`,
    }),
  )
  mesh.renderOrder = 6
  return mesh
}

// Soft bloom of the whole tree in the cold air.
function hazeMesh(box, rgb) {
  const size = box.getSize(new T.Vector3())
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      ...additive,
      depthTest: false,
      uniforms: {
        centre: { value: box.getCenter(new T.Vector3()) },
        span: { value: new T.Vector2(Math.max(size.x, size.z) * 1.15, size.y * 0.85) },
        tint: { value: new T.Color(...rgb) },
      },
      vertexShader: `uniform vec3 centre;uniform vec2 span;varying vec2 at;
      void main(){at=position.xy;vec4 v=viewMatrix*vec4(centre,1.);v.xy+=at*span;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `uniform vec3 tint;varying vec2 at;
      void main(){float r=length(at);float f=max(0.,1.-r);gl_FragColor=vec4(tint*.2*f*f*(.4+f),1.);}`,
    }),
  )
  mesh.renderOrder = 5
  return mesh
}

function snowMesh(pool, height) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        map: { value: pool.map },
        poolRadius: { value: pool.radius },
        radius: { value: height * 5 },
        scale: { value: height },
      },
      vertexShader: `uniform float radius;varying vec2 at;
      void main(){at=position.xy*vec2(1.,-1.)*radius;gl_Position=projectionMatrix*modelViewMatrix*vec4(at.x,0.,at.y,1.);}`,
      fragmentShader: `uniform sampler2D map;uniform float poolRadius,radius,scale;varying vec2 at;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
        float r=length(at);
        vec2 p=at/scale;
        float drift=.55*noise(p*5.)+.3*noise(p*13.+4.)+.15*noise(p*41.);
        vec3 snow=vec3(.05,.085,.15)*(.72+.6*drift);
        vec2 uv=at/(2.*poolRadius)+.5;
        float inside=1.-smoothstep(.1,1.,r/poolRadius);
        vec3 glow=texture2D(map,uv).rgb*inside;
        snow+=glow*(.62+.5*drift)*.62;
        float fade=1.-smoothstep(.12,1.,r/radius);
        gl_FragColor=vec4(snow,fade*fade);
        #include <colorspace_fragment>
      }`,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = -2
  return mesh
}

const lightPars = `
uniform highp sampler3D tlColour,tlWay;
uniform vec3 tlMin,tlSize;
uniform float tlGain;
varying vec3 tlAt;
`
function litMaterial(source, leaf, uniforms) {
  const m = source.clone()
  if (leaf) {
    // Bulbs need real depth inside the crown.
    m.transparent = false
    m.opacity = 1
    m.depthWrite = true
    m.depthTest = true
    m.blending = T.NormalBlending
    m.alphaTest = 0.43
    m.alphaToCoverage = false
  }
  m.customProgramCacheKey = () => source.customProgramCacheKey() + '-treelights'
  m.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      'varying vec3 tlAt;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        'tlAt=position;\n#include <project_vertex>',
      )
    shader.fragmentShader =
      lightPars +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `{
          vec3 cell=(tlAt-tlMin)/tlSize;
          vec3 light=texture(tlColour,cell).rgb*tlGain;
          vec3 way=texture(tlWay,cell).xyz*2.-1.;
          vec3 toward=normalize((viewMatrix*vec4(way+1.e-4,0.)).xyz);
          float facing=dot(normal,toward)*min(1.,length(way)*1.6);
          // Needles pass some light through, bark does not.
          light*=${leaf ? '.3+.35*abs(facing)+.75*max(0.,facing)' : '.2+1.1*max(0.,facing)'};
          // Frosted tips catch more light than dark green pigment alone.
          vec3 skin=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33))),${leaf ? '.1' : '.1'})+${leaf ? '.01' : '.01'};
          vec3 lit=skin*light;
          outgoingLight+=1.-exp(-lit);
        }
        #include <opaque_fragment>`,
      )
  }
  return m
}

export function treeLights(scene, sunlight, redraw) {
  const options = { on: false, palette: 'warm', twinkle: true }
  const shared = { time: { value: 0 }, twinkle: { value: 1 } }
  const volume = {
    tlColour: { value: null },
    tlWay: { value: null },
    tlMin: { value: new T.Vector3() },
    tlSize: { value: new T.Vector3(1, 1, 1) },
    tlGain: { value: 6.5 },
  }
  const cache = new Map()
  let group, geometry, palette, owned, next
  function clear() {
    if (!group) return
    for (const mesh of group.children) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    for (const texture of owned) texture.dispose()
    group = geometry = null
  }
  function release() {
    clearTimeout(next)
    clear()
    for (const { material } of cache.values()) material.dispose()
    cache.clear()
  }
  function build(tree) {
    clear()
    geometry = tree.children[1].geometry
    palette = options.palette
    const { bulbs, height, box, spacing } = placeBulbs(tree)
    const colours = lightPalettes[palette].map((hex) => linear(hex).toArray())
    for (const bulb of bulbs)
      bulb.rgb =
        palette === 'warm'
          ? colours[Math.floor(bulb.phase * colours.length)]
          : colours[bulb.order % colours.length]
    // Saturated colours carry less light than warm white.
    volume.tlGain.value = palette === 'warm' ? 6.5 : 12
    const mean = [0, 1, 2].map((q) => bulbs.reduce((s, b) => s + b.rgb[q], 0) / (bulbs.length || 1))
    const size = T.MathUtils.clamp(height * 0.0036, 0.004, 0.1)
    const light = lightVolume(bulbs, box, height),
      pool = groundPool(bulbs, box.max.y)
    owned = [light.colour, light.way, pool.map]
    volume.tlColour.value = light.colour
    volume.tlWay.value = light.way
    volume.tlMin.value.copy(light.min)
    volume.tlSize.value.copy(light.size)
    group = new T.Group()
    group.name = 'treeLights'
    const globes = bulbMesh(bulbs, size, shared),
      wire = wireMesh(bulbs, spacing),
      glare = glareMesh(bulbs, size, height, shared)
    // Ride the same breeze as the branches.
    tree.bindImpostorWind({ material: globes.material, customDepthMaterial: glare.material })
    tree.bindImpostorWind({ material: wire.material, customDepthMaterial: new T.ShaderMaterial() })
    group.add(snowMesh(pool, box.max.y), globes, wire, hazeMesh(box, mean), glare)
    for (const mesh of group.children) mesh.frustumCulled = false
    group.userData.count = bulbs.length
  }
  function material(mesh) {
    const source = mesh.material
    let entry = cache.get(source)
    if (!entry || entry.version !== source.version) {
      entry?.material.dispose()
      entry = { version: source.version, material: litMaterial(source, mesh.name === 'leaf', volume) }
      cache.set(source, entry)
      source.addEventListener('dispose', function gone() {
        source.removeEventListener('dispose', gone)
        cache.get(source)?.material.dispose()
        cache.delete(source)
      })
    }
    for (const key of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap', 'wireframe'])
      entry.material[key] = source[key]
    return entry.material
  }
  return {
    options,
    release,
    get count() {
      return group?.userData.count ?? 0
    },
    draw(tree, model, render) {
      shared.time.value = performance.now() / 1000
      shared.twinkle.value = Number(options.twinkle)
      // Twinkling needs a slow clock, not the display's full frame rate.
      clearTimeout(next)
      if (options.twinkle) next = setTimeout(redraw, 60)
      if (geometry !== tree.children[1].geometry || palette !== options.palette) build(tree)
      const meshes = model.children,
        before = meshes.map((mesh) => mesh.material)
      const lamps = scene.children.filter((o) => o.isLight),
        levels = lamps.map((o) => [o.intensity, o.color.clone()])
      try {
        meshes.forEach((mesh) => (mesh.material = material(mesh)))
        // Moonlight.
        for (const lamp of lamps) {
          lamp.intensity *= lamp === sunlight ? 0.1 : lamp.isHemisphereLight ? 0.13 : 0.35
          lamp.color.lerp(new T.Color(0x5f8fe0), 0.8)
        }
        scene.add(group)
        return render()
      } finally {
        scene.remove(group)
        lamps.forEach((lamp, i) => {
          lamp.intensity = levels[i][0]
          lamp.color.copy(levels[i][1])
        })
        meshes.forEach((mesh, i) => (mesh.material = before[i]))
      }
    },
  }
}
