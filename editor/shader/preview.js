import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { shaderAttributes } from '../../src/shader/canopy.js'
import { shaderKey } from '../../src/shader/schema.js'
import { shaderGLSL } from '../../src/shader/compiler.js'
import { shaderSpan, previewPositions } from '../../src/shader/bake.js'
import { applyLeafLighting } from '../../src/tree.js'
import { woodParts } from '../../src/wood-parts.js'
import { frame, studioLights } from '../studio.js'

// The graph editor previews the original buffers directly. Replacing a graph
// cannot affect the scene's material programs, texture bytes, history or wind.
function program(mat, kind, source, span, unlit, fields, parameters) {
  // Sawn ends keep their own wood under a graph for bark.
  const surface = { bark: 'tgBark', leaf: 'tgLeaf' }[kind]
  mat.toneMapped = !unlit
  mat.customProgramCacheKey = () => source.vertex + (source[kind] ?? kind) + unlit + fields
  mat.onBeforeCompile = (shader) => {
    if (kind === 'leaf' && !unlit) applyLeafLighting(shader, parameters)
    shader.uniforms.tgSpan = { value: span }
    shader.vertexShader =
      (fields ? 'attribute vec4 tgField;\n' : '') +
      source.common +
      '\nuniform float tgSpan;\n' +
      source.vertex +
      '\n' +
      shader.vertexShader
        .replace(
          '#include <color_vertex>',
          `#include <color_vertex>
      vColor.rgb=tgTint(position,normal,color.rgb,${kind === 'leaf' ? '1.0' : '0.0'},tgSpan,${fields ? 'tgField' : 'vec4(0.0)'});`,
        )
        .replace('#include <begin_vertex>', 'vec3 transformed=tgPosition(position,tgSpan);')
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
      objectNormal=tgNormal(position,normal,tgSpan);`,
        )
    if (unlit)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>',
      )
    if (!surface) return
    shader.fragmentShader =
      source.common +
      '\n' +
      source[kind] +
      '\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
       vec4 tgTex=sRGBTransferOETF(texture2D(map,vMapUv));
       vec4 tgORM=texture2D(roughnessMap,vRoughnessMapUv);
       vec3 tgNormalRGB=texture2D(normalMap,vNormalMapUv).xyz;
       float tgRelief;
       ${surface}(map,vMapUv,tgTex,tgORM,tgNormalRGB,tgRelief);
       diffuseColor *= sRGBTransferEOTF(tgTex);`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*tgORM.g;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*tgORM.b;')
        .replace(
          '#include <normal_fragment_maps>',
          T.ShaderChunk.normal_fragment_maps
            .replace(/texture2D\( normalMap, vNormalMapUv \)\.xyz/g, 'tgNormalRGB')
            .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale*tgRelief;'),
        )
        .replace(
          '#include <aomap_fragment>',
          T.ShaderChunk.aomap_fragment.replace(/texture2D\( aoMap, vAoMapUv \).r/g, 'tgORM.r'),
        )
  }
  mat.needsUpdate = true
}

export function shaderPreview(canvas, tree, report) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.01, 200)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = true
  const studio = studioLights(scene)
  function lighting(mode) {
    const [power, sky, rimPower, angle, bounce, x, y, z] = {
      daylight: [3.55, 1.88, 1.05, -48, 0.86, -5, 8, 5],
      overcast: [0.48, 3.08, 0.23, 24, 0.76, 3, 10, 4],
      backlight: [4.65, 1.42, 0.42, -30, 0.75, -3, 3, -7],
      evening: [3.87, 1.34, 0.7, 65, 0.64, 8, 2, 3],
    }[mode]
    studio.update({ power, sky, rimPower, angle, bounce }, mode === 'evening' ? 'warm' : 'day')
    studio.sun.position.set(x, y, z)
  }
  lighting('daylight')
  const span = shaderSpan(tree.children.map((m) => m.geometry))
  const models = woodParts(tree).map((m) => {
    const plain = m.material.clone(),
      active = plain.clone()
    if (m.name === 'leaf') {
      plain.onBeforeCompile = (shader) => applyLeafLighting(shader, tree.parameters)
      plain.customProgramCacheKey = () => 'preview-leaf'
    }
    plain.wireframe = active.wireframe = false
    const geometry = new T.BufferGeometry().copy(m.geometry)
    const mesh = new T.Mesh(geometry, active)
    mesh.visible = !!geometry.index.count
    mesh.frustumCulled = false
    scene.add(mesh)
    return { mesh, plain, active, kind: m.name }
  })
  let previousFields
  let framed = tree,
    orbited = false
  controls.addEventListener('start', () => {
    orbited = true
  })
  let original = false,
    failed = false,
    draw = 0,
    disposed = false
  renderer.debug.onShaderError = (gl, pr, vs, fs) => {
    failed = true
    report('GPU error. Check shader inputs.', true)
    console.error(gl.getProgramInfoLog(pr), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs))
  }
  function render() {
    if (draw || disposed) return
    draw = requestAnimationFrame(() => {
      draw = 0
      if (canvas.clientWidth < 2 || canvas.hidden) return
      renderer.render(scene, camera)
      if (!failed) report(original ? 'Original model' : 'GPU preview', false)
    })
  }
  const reset = () => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    const ratio = renderer.getPixelRatio()
    const sizeChanged =
      canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)
    if (sizeChanged) renderer.setSize(w, h, false)
    orbited = false
    const target = frame(original ? tree : framed, camera, w / h)
    controls.target.copy(target)
    camera.position.sub(target).multiplyScalar(1.07).add(target)
    controls.update()
    if (sizeChanged && !disposed) {
      renderer.render(scene, camera)
      if (!failed) report(original ? 'Original model' : 'GPU preview', false)
    } else render()
  }
  const observer = new ResizeObserver(reset)
  observer.observe(canvas)
  controls.addEventListener('change', render)
  reset()
  return {
    reset,
    illuminate(mode) {
      lighting(mode)
      render()
    },
    compare(before) {
      original = before
      for (const { mesh, plain, active } of models) mesh.material = before ? plain : active
      if (!orbited) reset()
      render()
    },
    show(graph) {
      failed = false
      const code = shaderGLSL(graph)
      const key = shaderKey(graph, 'vertex')
      if (previousFields !== key) {
        const data = shaderAttributes(graph, tree.children[0].geometry, tree.children[1].geometry, span)
        for (const { mesh, kind } of models) {
          const { position, field } = data[+(kind === 'leaf')]
          const g = mesh.geometry
          g.dispose()
          g.setAttribute('position', position.clone())
          if (field) g.setAttribute('tgField', field)
          else g.deleteAttribute('tgField')
        }
        previousFields = key
      }
      const points = []
      for (const { mesh } of models) {
        const p = mesh.geometry.attributes.position
        for (let i = 0, step = Math.max(1, Math.floor(p.count / 6500)); i < p.count; i += step)
          points.push(p.getX(i), p.getY(i), p.getZ(i))
      }
      const position = new T.Float32BufferAttribute(previewPositions(graph, points, span), 3)
      framed = {
        recipe: tree.recipe,
        bounds: new T.Box3().setFromBufferAttribute(position),
        children: [{ geometry: { attributes: { position } } }],
      }
      if (!orbited) reset()
      for (const { kind, active, mesh } of models) {
        active.dispose()
        program(
          active,
          kind,
          code,
          span,
          !!graph.output?.unlit,
          mesh.geometry.hasAttribute('tgField'),
          tree.parameters,
        )
      }
      render()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(draw)
      observer.disconnect()
      controls.dispose()
      for (const { active, plain, mesh } of models) {
        active.dispose()
        plain.dispose()
        mesh.geometry.dispose()
      }
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
