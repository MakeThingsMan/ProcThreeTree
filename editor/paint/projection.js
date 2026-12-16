import * as T from 'three'
import { size, pixels, limit, loadPaint } from './sheets.js'
import { textureStack } from './material.js'

export function projection(camera, tree) {
  camera.updateMatrixWorld()
  tree.updateWorldMatrix(true, true)
  return camera.projectionMatrix
    .clone()
    .multiply(camera.matrixWorldInverse)
    .multiply(tree.matrixWorld)
    .toArray()
}

// Store log eye distance, not post-perspective Z: the near plane can be
// centimetres from the camera while the far side of the crown is metres away.
export function capture(renderer, camera, tree, target) {
  const matrix = projection(camera, tree)
  const scene = new T.Scene()
  const buffer = new T.WebGLRenderTarget(size, size)
  const old = renderer.getRenderTarget()
  const clear = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha()
  const rgba = new Uint8Array(pixels * 4)
  try {
    for (const mesh of tree.children) {
      if (!mesh.visible || !mesh.material.visible || !mesh.material.opacity) continue
      const copy = new T.Mesh(
        mesh.geometry,
        new T.ShaderMaterial({
          side: T.DoubleSide,
          uniforms: {
            albedo: { value: mesh.material.map },
            cutoff: { value: mesh.name === 'leaf' ? 0.43 : 0 },
            selected: { value: +(mesh.name === target) },
          },
          vertexShader: `varying vec2 coord;
          void main(){ coord=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
          fragmentShader: `uniform sampler2D albedo;
          uniform float cutoff, selected;
          varying vec2 coord;
          void main(){
            if(texture2D(albedo,coord).a<cutoff) discard;
            float z=clamp(floor(32768.5-2048.*log2(gl_FragCoord.w)),1.,65535.)*selected;
            gl_FragColor=vec4(floor(z/256.),mod(z,256.),0.,255.)/255.;
          }`,
        }),
      )
      copy.matrixAutoUpdate = false
      copy.matrix.copy(mesh.matrixWorld)
      scene.add(copy)
    }
    renderer.setRenderTarget(buffer)
    renderer.setClearColor(0, 0)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(buffer, 0, 0, size, size, rgba)
  } finally {
    renderer.setRenderTarget(old)
    renderer.setClearColor(clear, alpha)
    buffer.dispose()
    for (const mesh of scene.children) mesh.material.dispose()
  }
  const depth = new Uint8Array(2 * pixels)
  for (let i = 0; i < pixels; i++) {
    const src = (i ^ (pixels - size)) * 4
    depth[2 * i] = rgba[src]
    depth[2 * i + 1] = rgba[src + 1]
  }
  const p = camera.projectionMatrix.elements
  const bias = Math.min(128, 1 + 8 / Math.min(p[0], p[5]))
  return { matrix, depth, bias }
}

const fragment = /* glsl */ `
uniform highp sampler2DArray paperInk, paperDepth;
uniform int paperCount;
uniform mat4 paperMatrix[${limit}];
uniform vec4 paperSettings[${limit}];
vec3 painted(vec3 base,vec3 paperPosition){
  for(int i=0;i<paperCount;i++){
    vec4 p=paperMatrix[i]*vec4(paperPosition,1.);
    if(p.w<=0. || any(greaterThan(abs(p.xyz),vec3(p.w)))) continue;
    vec4 opt=paperSettings[i];
    ivec3 cell=ivec3(clamp((p.xy/p.w*vec2(.5,-.5)+.5)*${size}.,0.,${size - 1}.), opt.x);
    vec4 ink=texelFetch(paperInk,cell,0);
    if(ink.a==0.) continue;
    float z=dot(texelFetch(paperDepth,cell,0).rg,vec2(65280.,255.));
    if(z<.5 || abs(z-(32768.+2048.*log2(p.w)))>opt.y) continue;
    vec3 c=sRGBTransferEOTF(ink).rgb;
    if(opt.w==1.) c*=base;
    if(opt.w==2.) c=1.-(1.-base)*(1.-c);
    if(opt.w==3.) c=mix(2.*base*c,1.-2.*(1.-base)*(1.-c),step(.5,base));
    base=mix(base,c,ink.a*opt.z);
  }
  return base;
}`

function texture(count, channels) {
  const map = new T.DataArrayTexture(new Uint8Array(pixels * channels * count), size, size, count)
  if (channels === 2) map.format = T.RGFormat
  map.needsUpdate = true
  return map
}

// One pair of samplers for the whole stack. Only the active slice is uploaded
// while painting. Rest-space positions keep the projection attached during wind.
export function paintSurface(tree) {
  const textures = textureStack(tree)
  let ink,
    depth,
    layers = [],
    saved
  const passes = tree.children.map(({ material, name }) => {
    const compile = material.onBeforeCompile,
      key = material.customProgramCacheKey
    const uniforms = {
      paperInk: { value: null },
      paperDepth: { value: null },
      paperCount: { value: 0 },
      paperMatrix: { value: Array.from({ length: limit }, () => new T.Matrix4()) },
      paperSettings: { value: Array.from({ length: limit }, () => new T.Vector4()) },
    }
    material.customProgramCacheKey = () => key.call(material) + (ink ? '-paint' : '')
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer)
      if (!ink) return
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader =
        'varying vec3 paperPosition;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\npaperPosition=position;',
        )
      shader.fragmentShader =
        'varying vec3 paperPosition;\n' +
        fragment +
        '\n' +
        shader.fragmentShader.replace(
          '#include <alphatest_fragment>',
          '#include <alphatest_fragment>\ndiffuseColor.rgb=painted(diffuseColor.rgb,paperPosition);',
        )
    }
    return { material, name, uniforms }
  })
  function dispose() {
    ink?.dispose()
    depth?.dispose()
    ink = depth = null
  }
  function update(index) {
    ink.image.data.set(layers[index].ink, index * pixels * 4)
    ink.addLayerUpdate(index)
    ink.needsUpdate = true
  }
  function sync(next, skip = -1) {
    const previous = layers
    layers = next
    const count = layers.length
    const resized = count !== (ink?.image.depth ?? 0)
    if (resized) {
      dispose()
      if (count) {
        ink = texture(count, 4)
        depth = texture(count, 2)
      }
      for (const { material } of passes) material.needsUpdate = true
    }
    for (const { uniforms: u, name } of passes) {
      u.paperInk.value = ink
      u.paperDepth.value = depth
      u.paperCount.value = 0
      layers.forEach((layer, i) => {
        if (i === skip || !layer.visible || !layer.matrix || layer.target !== name) return
        const j = u.paperCount.value++
        u.paperMatrix.value[j].fromArray(layer.matrix)
        u.paperSettings.value[j].set(i, layer.bias, layer.opacity, layer.blend)
        if (resized || layer.depth !== previous[i]?.depth || !previous[i]?.visible) {
          depth.image.data.set(layer.depth, i * pixels * 2)
          depth.addLayerUpdate(i)
          depth.needsUpdate = true
        }
        if (resized || layer.ink !== previous[i]?.ink || !previous[i]?.visible) update(i)
      })
    }
  }
  function restore(paint) {
    sync(loadPaint(paint))
    textures.sync(loadPaint(paint, true))
  }
  return {
    projectionFor(name) {
      const uniforms = passes.find((pass) => pass.name === name)?.uniforms
      if (uniforms?.paperCount.value) return { fragment, uniforms }
    },
    sync,
    update,
    restore,
    get layers() {
      return layers
    },
    dispose() {
      dispose()
      textures.dispose()
    },
    base: textures.base,
    materials: textures.sync,
    get textures() {
      return textures.layers
    },
    load(paint) {
      if (paint !== saved) restore(paint)
      else textures.sync(textures.layers)
      saved = paint
    },
    commit(paint) {
      saved = paint
    },
  }
}
