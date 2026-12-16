import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js'
import { strFromU8, unzipSync } from 'fflate'
import { createTree } from '../src/index.js'
import { robloxMesh, studsPerMetre, triangleLimit } from '../editor/roblox-mesh.js'
import { glb, obj } from '../editor/export.js'
import { frame, lights } from '../editor/studio.js'
const post = (file, body) => fetch('/' + file, { method: 'POST', body })
async function reloadObj(tree) {
  const files = unzipSync(await obj(tree))
  const manager = new T.LoadingManager()
  const urls = new Map()
  manager.setURLModifier((path) => {
    if (!files[path]) throw Error('Missing OBJ texture ' + path)
    if (!urls.has(path))
      urls.set(path, URL.createObjectURL(new Blob([files[path]], { type: 'image/png' })))
    return urls.get(path)
  })
  const loaded = new Promise((resolve, reject) => {
    manager.onLoad = resolve
    manager.onError = reject
  })
  const mtl = new MTLLoader(manager)
    .setMaterialOptions({ side: T.DoubleSide })
    .parse(strFromU8(files['tree.mtl']), '')
  mtl.preload()
  const model = new OBJLoader(manager).setMaterials(mtl).parse(strFromU8(files['tree.obj']))
  await loaded
  for (const url of urls.values()) URL.revokeObjectURL(url)
  // Match masked rendering for two-sided leaves. Material colours come
  // entirely from MTL and textures, as in readers ignoring vertex tints.
  for (const mesh of model.children) {
    if (mesh.name === 'leaf') {
      mesh.material.transparent = false
      mesh.material.alphaTest = 0.43
    }
  }
  return model
}

// Compare a standard viewer (no custom attributes) against both Studio
// and the same triangles with only repeating bark, as in older exports.
function compareCollars(renderer, tree, model, collar) {
  const scene = new T.Scene()
  lights(scene)
  scene.add(tree, model)
  tree.getObjectByName('leaf').visible = model.getObjectByName('leaf').visible = false
  const bark = model.getObjectByName('bark').children.find((m) => m !== collar)
  for (const mesh of [bark, collar]) mesh.geometry.deleteAttribute('_joint')
  const material = collar.material
  const camera = new T.PerspectiveCamera(28, 1, 0.001, 200)
  const gl = renderer.getContext()
  const { width, height } = renderer.domElement
  function render(live, blend) {
    tree.visible = live
    model.visible = !live
    collar.material = blend ? material : bark.material
    renderer.render(scene, camera)
    const pixels = new Uint8Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    return pixels
  }
  const f = tree.children[0].geometry.userData.forkFocus
  for (const view of ['fork', 'roots']) {
    const at = new T.Vector3()
    if (view === 'fork') {
      at.fromArray(f)
      const side = new T.Vector3(f[4] - f[6], f[5] + 0.1, f[6] + f[4])
      camera.position.copy(at).addScaledVector(side.normalize(), f[3] * 4)
    } else camera.position.set(4, 2.7, 5).multiplyScalar(tree.parameters.radius * 2)
    camera.lookAt(at)
    const reference = render(true, false)
    const error = (pixels) => pixels.reduce((sum, v, i) => sum + Math.abs(v - reference[i]), 0)
    const plain = error(render(false, false))
    const baked = error(render(false, true))
    if (!(baked < plain)) throw Error(`${view} bark error: baked ${baked}, plain ${plain}`)
  }
}

async function checkCollars(renderer) {
  const tree = createTree({
    species: 'River Red Gum',
    seed: 42,
    resolution: 256,
    rootSite: { slope: 19, heading: 175 },
  })
  const wood = tree.children[0].geometry
  const uv = wood.attributes.uv.array.slice(),
    joint = wood.attributes.joint.array.slice()
  const indices = wood.index.array.slice()
  const loader = new GLTFLoader()
  for (const binary of [true, false]) {
    const { scene } = await loader.parseAsync(await glb(tree, binary), '')
    const parts = scene.getObjectByName('bark').children
    const collar = parts.find((m) => m.material.name === 'Bark collars')
    if (!collar || parts.length !== 2) throw Error('Missing collar primitive')
    for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'])
      if (collar.material[key]?.channel !== 1) throw Error('Wrong collar UV channel: ' + key)
    const { uv: base, uv1, _joint } = collar.geometry.attributes
    if (!base.array.every((v, i) => v === uv[i]) || !_joint?.array.every((v, i) => v === joint[i]))
      throw Error('Changed original UVs or lost projected bark data')
    const baked = new Set(collar.geometry.index.array)
    let root = false,
      branch = false
    for (let id = 0; id < _joint.count; id++) {
      if (!_joint.getZ(id)) continue
      if (
        !baked.has(id) ||
        !(uv1.getX(id) > 0 && uv1.getX(id) < 1 && uv1.getY(id) > 0 && uv1.getY(id) < 1)
      )
        throw Error('Unmapped collar vertex')
      if (wood.attributes.rootPin.getX(id) === 1) root = true
      else branch = true
    }
    if (!root || !branch || parts.reduce((n, m) => n + m.geometry.index.count, 0) !== indices.length)
      throw Error('Missing branch or root blend, or changed triangle count')
    if (wood.attributes.uv1 || wood.groups.length || !wood.index.array.every((v, i) => v === indices[i]))
      throw Error('Baking collars mutated the original tree')
    compareCollars(renderer, tree, scene, collar)
    scene.traverse(disposeMesh)
  }
  tree.dispose()
}

function disposeMesh(m) {
  if (!m.isMesh) return
  m.geometry.dispose()
  for (const x of Object.values(m.material)) if (x?.isTexture) x.dispose()
  m.material.dispose()
}

async function run() {
  for (const species of ['Scots Pine', 'Douglas Fir', 'Western Redcedar', 'Western Larch']) {
    const tree = createTree({ species, resolution: 128, branches: 6, forks: 3 })
    for (const opacity of [1, 0.6]) {
      if (opacity < 1) tree.syncRecipe({ ...tree.recipe, leafOpacity: opacity })
      const data = await glb(tree)
      const json = JSON.parse(
        new TextDecoder().decode(new Uint8Array(data, 20, new DataView(data).getUint32(12, true))),
      )
      const leaf = json.materials.find((m) => m.name === 'leaf')
      if (opacity === 1 && (leaf.alphaMode !== 'MASK' || leaf.alphaCutoff !== 0.43))
        throw Error(species + ' lost the needle cutout')
      if (
        opacity < 1 &&
        (leaf.alphaMode !== 'BLEND' || leaf.pbrMetallicRoughness.baseColorFactor[3] !== opacity)
      )
        throw Error(species + ' lost explicit blend opacity')
    }
    tree.dispose()
  }
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  const size = 384
  renderer.setSize(size, size)
  await checkCollars(renderer)
  const gl = renderer.getContext()
  const camera = new T.PerspectiveCamera(28, 1, 0.001, 200)
  const results = []
  for (const [id, species] of [
    'Apple Tree',
    'Yellow Flag Iris',
    'Cherry Bloom',
    'Wood Millet',
    'Red Sandstone',
    'River Basalt',
    'Saguaro',
    'Moso Bamboo',
    'Fly Agaric',
    'Hollow Log',
    'Desert Rock Arch',
    'Venus Flytrap',
  ].entries()) {
    const tree = createTree({ species, detail: 'closeup', resolution: 256 })
    frame(tree, camera)
    const f = tree.children[1].geometry.userData.organFocus
    if (f) {
      const c = new T.Vector3().fromArray(f)
      camera.position.copy(c).addScaledVector(new T.Vector3().fromArray(f, 4), f[3] * 7)
      camera.near = 0.001
      camera.lookAt(c)
      camera.updateProjectionMatrix()
    }
    let reference
    for (const kind of ['source', 'glb', 'gltf', 'obj', 'roblox']) {
      let model,
        expected = tree.stats.triangles
      if (kind === 'source') model = tree
      else if (kind === 'obj') model = await reloadObj(tree)
      else if (kind === 'roblox') {
        const output = robloxMesh(tree)
        expected = output.triangles
        model = (await new GLTFLoader().parseAsync(await glb(output), '')).scene
        model.scale.setScalar(1 / studsPerMetre)
        let parts = 0
        model.traverse((mesh) => {
          if (!mesh.isMesh) return
          parts++
          // The fruit inspection camera can exclude entire split meshes.
          // Submit every part to compare the full triangle count as well.
          mesh.frustumCulled = false
          if (
            mesh.geometry.index.count / 3 > triangleLimit ||
            !mesh.material.map ||
            !mesh.material.normalMap ||
            !mesh.geometry.attributes.tangent ||
            !mesh.material.vertexColors
          )
            throw Error('Invalid Roblox mesh')
        })
        if (parts !== output.children.length) throw Error('Missing Roblox part')
        output.dispose()
      } else {
        model = (await new GLTFLoader().parseAsync(await glb(tree, kind === 'glb'), '')).scene
        model.traverse((mesh) => {
          if (!mesh.isMesh) return
          const colors = mesh.geometry.attributes.color
          if (colors && !colors.array.every((x) => x >= 0 && x <= 1))
            throw Error('Invalid COLOR_0 for ' + species + ' ' + kind)
        })
      }
      const scene = new T.Scene()
      lights(scene)
      scene.add(model)
      renderer.render(scene, camera)
      const tris = renderer.info.render.triangles
      if (tris !== expected) throw Error([species, kind, tris, expected].join(' '))
      const pixels = new Uint8Array(size * size * 4)
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      if (gl.getError() !== gl.NO_ERROR) throw Error('GL failure')
      await post('check' + id + kind, renderer.domElement.toDataURL())
      if (!reference) reference = pixels
      let union = 0,
        intersection = 0,
        error = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (reference[i + 3] || pixels[i + 3]) union++
        if (reference[i + 3] && pixels[i + 3]) {
          intersection++
          for (let j = 0; j < 3; j++) error += Math.abs(pixels[i + j] - reference[i + j])
        }
      }
      const iou = intersection / union,
        mae = error / (intersection * 3)
      if (!(iou > 0.9 && mae < 32)) throw Error([species, kind, 'render mismatch', iou, mae].join(' '))
      results.push([species, kind, tris, iou.toFixed(3), mae.toFixed(1)])
      if (model !== tree) model.traverse(disposeMesh)
    }
    tree.dispose()
  }
  await post('result', 'PASS ' + JSON.stringify(results))
}
run()
