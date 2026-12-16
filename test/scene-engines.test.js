import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { strFromU8, unzipSync } from 'fflate'
import * as T from 'three'
import { newScene, packScene } from '../editor/scene-document.js'
import { sceneArchive } from '../editor/scene-export.js'
import { blueprintNodes, createRuntime } from '../editor/scene-blueprints-runtime.js'
import { compile, emit } from '../editor/engines/compiler.js'
import { buildMeshlets, expandMeshlets } from '../src/forest/meshlets.js'
import { gameCode, sceneFolders } from '../editor/engines/game.js'
import { hydrate, packGeometry } from '../editor/parts.js'
import { createTree } from '../src/index.js'
import { frames, logicScene, studioPoses } from './scene-logic.js'
import { animatedModel } from './animated-model.js'
import { modelInstances, encodeModel } from '../editor/scene-models.js'
import { defaultAnimator } from '../editor/scene-animator.js'

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}

const directory = new URL('../editor/engines/templates/', import.meta.url)
const templates = Object.fromEntries(
  readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map(({ name }) => [name, readFileSync(new URL(name, directory), 'utf8')]),
)

function fixture() {
  const scene = newScene()
  const pose = { position: [1, 2, 3], rotation: [0.2, 0.3, 0.4], scale: [1, 1, 1] }
  scene.objects = [
    { ...pose, id: 'view', name: 'Studio "view"', kind: 'camera', blueprintId: 'g' },
    { ...pose, id: 'lamp', name: '</script>', kind: 'point' },
    { ...pose, id: 'w', name: 'wind', kind: 'wind' },
  ]
  scene.cameraId = 'view'
  scene.blueprints = [
    {
      id: 'g',
      name: 'Movement',
      nodes: [
        { id: 'start', type: 'start', next: { then: 'set' } },
        { id: 'set', type: 'setVariable', params: { value: 2 } },
        { id: 'tick', type: 'tick', next: { then: 'if' } },
        { id: 'if', type: 'branch', inputs: { condition: 'check' }, next: { then: 'move' } },
        { id: 'check', type: 'compare', inputs: { a: 'var' }, params: { b: 1 } },
        { id: 'var', type: 'getVariable' },
        { id: 'move', type: 'addTransform', inputs: { value: 'product' } },
        {
          id: 'product',
          type: 'math',
          params: { operation: 'multiply' },
          inputs: { a: 'var', b: 'dt' },
        },
        { id: 'dt', type: 'delta' },
        { id: 'e', type: 'keyDown', params: { key: 'KeyE' }, next: { then: 'toggle' } },
        { id: 'toggle', type: 'toggleVisible', params: { target: 'lamp' } },
      ],
    },
  ]
  return scene
}

function context(scene) {
  return {
    templates,
    current: () => scene,
    playing: () => false,
    pack: () => packScene(scene),
    ready: async () => {},
    forest: () => null,
    props: () => new T.Group(),
    terrain: () => new T.Mesh(new T.PlaneGeometry(), new T.MeshStandardMaterial()),
    camera: new T.PerspectiveCamera(),
    runtimeSource: 'test',
  }
}

test('all five archives retain shared rig sources and per-placement component bindings', async () => {
  const scene = newScene()
  const bytes = animatedModel((doc) => {
    doc.nodes.push({})
    doc.scenes.push({ nodes: [3] })
    const extra = structuredClone(doc.animations[0])
    extra.channels[0].target.node = 3
    doc.animations.unshift(extra)
  })
  const models = modelInstances(new T.Group())
  scene.models = [{ id: 'source', data: encodeModel(bytes) }]
  const asset = await models.load(scene.models[0].data)
  scene.prefabs = [
    { id: 'prop', name: 'Hinge', model: 'source', components: { animator: defaultAnimator() } },
  ]
  const pose = { prefab: 'prop', position: [1, 2, 3], rotation: [0, 0, 0], scale: [1, 1, 1] }
  const components = { animator: { ...defaultAnimator(), clip: 1, speed: 2 } }
  scene.entities = [
    { ...pose, id: 'moving', components },
    { ...pose, id: 'fixed' },
  ]
  models.draw(scene, new Set())
  const ctx = {
    ...context(scene),
    props: () => models.group,
    modelFor: (id) => models.forPrefab(scene, id),
    sources: { wind: '', lighting: '', zones: '', grass: '', mips: '' },
  }
  for (const target of ['Web', 'Unity', 'Unreal', 'Godot', 'Blender']) {
    const files = unzipSync(await sceneArchive(ctx, 'player', target))
    const data = JSON.parse(strFromU8(files['components.json']))
    assert.equal(data.platform, target)
    assert.deepEqual(data.prefabs, scene.prefabs)
    assert.equal(data.sources.length, 1)
    const [source] = data.sources
    assert.deepEqual(source.pivot, asset.pivot.toArray())
    assert.equal(source.clips[1].name, 'Slide')
    assert.equal(source.clips[1].sourceIndex, 2)
    assert.ok(bytes.equals(files[source.path]))
    assert.deepEqual(data.placements[0], { id: 'moving', prefab: 'prop', components })
    assert.deepEqual(data.placements[1], { id: 'fixed', prefab: 'prop' })
    assert.match(strFromU8(files['README.txt']), /static poses/)
    if (target === 'Blender') assert.equal(data.animator, 'manual-action')
    if (target !== 'Web') {
      const manifest = JSON.parse(strFromU8(files[(sceneFolders[target] ?? '') + 'manifest.json']))
      assert.deepEqual(manifest.items[0].components, components)
      assert.equal(manifest.items[1].components, undefined)
    }
  }
  models.clear()
  models.retain([])
})

test('all native archives contain self-contained assets, generated code and the unmodified project', async () => {
  const scene = fixture()
  const before = structuredClone(scene)
  for (const [target, script] of Object.entries({
    Godot: 'Play.gd',
    Unity: 'Assets/TreeGenScene/TreeProgram.cs',
    Unreal: 'Plugins/TreeGrove/Source/TreeGrove/TreeProgram.h',
    Blender: 'import_scene.py',
  })) {
    const files = unzipSync(await sceneArchive(context(scene), 'player', target))
    const text = (name) => strFromU8(files[name])
    const folder = sceneFolders[target] ?? ''
    const data = JSON.parse(text(folder + 'manifest.json'))
    assert.deepEqual(JSON.parse(text(folder + 'scene.json')), packScene(before))
    assert.equal(text(folder + 'models/Ground.glb').slice(0, 4), 'glTF')
    assert.equal(data.camera, 0)
    assert.deepEqual(data.keys, ['KeyE'])
    assert.equal(data.items[1].light.intensity, 100)
    assert.ok(!text(script).includes('</script>'))
    assert.ok(!text(script).includes('KEY_CODES'))
    if (target === 'Godot') {
      assert.match(text('Grove.tscn'), /OmniLight3D/)
      assert.match(text('Grove.tscn'), /Camera3D/)
      assert.match(text(script), /KEY_E/)
    } else if (target === 'Blender') {
      assert.match(text('README.txt'), /Unbaked keyboard controls: KeyE/)
      const { frames } = JSON.parse(text('animation.json'))
      assert.equal(frames.filter(({ i }) => i === 0).length, 150)
      assert.ok(!frames.some(({ i }) => i === 1))
      assert.ok(Math.abs(frames.at(-1).pose[0] - 11) < 1e-6)
    } else {
      assert.match(text(script), /Write\(1, 9/)
      assert.match(text(script), /Down\[0\]/)
    }
    assert.deepEqual(scene, before)
  }
})

test('every native target keeps three shared models, pixel policy and placement colours', async () => {
  const scene = fixture()
  scene.objects = []
  scene.cameraId = null
  scene.blueprints = []
  scene.quality.lod = { mode: 'pixels', high: 400, low: 120, first: 3000, second: 500, hysteresis: 15 }
  const recipe = { species: 'English Oak', seed: 4 }
  scene.prefabs = [{ id: 'oak', recipe }]
  scene.entities = [0, 1].map((i) => ({
    id: 'oak' + i,
    prefab: 'oak',
    treeSeed: 42,
    tint: [0.5 + i / 4, 1, 1],
    position: [0, 0, i],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
  }))
  function level() {
    const mesh = new T.Mesh(new T.PlaneGeometry(), new T.MeshStandardMaterial())
    mesh.name = 'leaf'
    const tree = new T.Group().add(mesh)
    tree.recipe = recipe
    tree.bounds = new T.Box3().setFromObject(tree)
    return tree
  }
  const tree = Object.assign(level(), { reductions: [level(), level()] })
  const ctx = context(scene)
  const instances = scene.entities.map(({ id, tint }) => ({ id, model: 0, tint }))
  ctx.forest = () => ({ plan: { instances }, models: [tree] })
  for (const target of ['Godot', 'Unity', 'Unreal', 'Blender']) {
    const files = unzipSync(await sceneArchive(ctx, 'player', target))
    const folder = sceneFolders[target] ?? ''
    const data = JSON.parse(strFromU8(files[folder + 'manifest.json']))
    if (target === 'Unreal') assert.ok(files['Source/TreeGenSceneEditor.Target.cs'])
    assert.deepEqual(data.quality, scene.quality)
    if (target === 'Godot')
      assert.match(strFromU8(files['project.godot']), /"meshes\/generate_lods": false/)
    for (const [i, item] of data.items.slice(-2).entries()) {
      assert.deepEqual(item.tint, scene.entities[i].tint)
      assert.deepEqual(item.lod, {
        models: ['Model0', 'Model1', 'Model2'],
        height: 1,
        high: 400,
        low: 120,
        hysteresis: 15,
      })
      for (const name of item.lod.models) assert.ok(files[folder + 'models/' + name + '.glb'])
    }
  }
})

test('meshlets only keeps complete tree clusters without additional levels on all five targets', async () => {
  const scene = fixture()
  scene.quality.lod = { mode: 'meshlets' }
  const recipe = { species: 'English Oak' }
  scene.prefabs = [{ id: 'oak', recipe }]
  scene.entities = [
    { id: 'e', prefab: 'oak', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  ]
  const geometry = new T.PlaneGeometry(1, 1, 64, 64)
  geometry.meshlets = buildMeshlets(geometry)
  expandMeshlets(geometry.meshlets, geometry.index.array)
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial())
  mesh.name = 'leaf'
  const tree = new T.Group().add(mesh)
  tree.recipe = recipe
  tree.bounds = new T.Box3().setFromObject(tree)
  const ctx = context(scene)
  ctx.sources = { wind: '', lighting: '', zones: '', grass: '', mips: '' }
  ctx.forest = () => ({ plan: { instances: [{ id: 'e', model: 0 }] }, models: [tree] })
  for (const target of ['Web', 'Godot', 'Unity', 'Unreal', 'Blender']) {
    const files = unzipSync(await sceneArchive(ctx, 'player', target))
    assert.match(strFromU8(files['README.txt']), /Meshlets only/)
    const folder = sceneFolders[target] ?? ''
    if (target !== 'Web') {
      const data = JSON.parse(strFromU8(files[folder + 'manifest.json']))
      assert.equal(data.quality.lod.mode, 'meshlets')
      assert.equal(data.items.at(-1).lod, undefined)
      assert.ok(!files[folder + 'models/Model1.glb'])
    }
    const bytes = files[target === 'Web' ? 'scene.glb' : folder + 'models/Model0.glb']
    const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true)
    const gltf = JSON.parse(strFromU8(bytes.subarray(20, 20 + length)))
    const parts = gltf.nodes.filter((node) => node.extras?.meshletCount)
    if (target === 'Unreal') {
      assert.match(strFromU8(files[folder + 'import_level.py']), /set_nanite_settings/)
      assert.equal(parts.length, 0)
      continue
    }
    assert.ok(parts.length > 1 && parts.length <= 8)
    assert.equal(
      parts.reduce((n, p) => n + p.extras.meshletCount, 0),
      geometry.meshlets.descriptors.length / 4,
    )
    assert.equal(
      parts.reduce((n, p) => n + gltf.accessors[gltf.meshes[p.mesh].primitives[0].indices].count, 0),
      geometry.index.count,
    )
  }
})

test('each target opens as its own project, and a still Unreal scene needs no compiler', async () => {
  const scene = fixture()
  const open = async (target) => unzipSync(await sceneArchive(context(scene), 'player', target))
  const unity = await open('Unity')
  assert.ok(
    JSON.parse(strFromU8(unity['Packages/manifest.json'])).dependencies['com.unity.cloud.gltfast'],
  )
  assert.match(strFromU8(unity['ProjectSettings/ProjectSettings.asset']), /m_ActiveColorSpace: 1/)
  assert.ok(unity['ProjectSettings/ProjectVersion.txt'] && unity['Assets/Editor/TreeGenProject.cs'])
  // Zstandard, as written by Blender's own compressed save.
  assert.deepEqual(
    [...(await open('Blender'))['TreeGenScene.blend'].slice(0, 4)],
    [0x28, 0xb5, 0x2f, 0xfd],
  )
  assert.ok((await open('Godot'))['project.godot'])
  const moving = await open('Unreal')
  assert.ok(JSON.parse(strFromU8(moving['TreeGenScene.uproject'])).Modules)
  assert.ok(moving['Content/Python/init_unreal.py'] && moving['Source/TreeGenSceneEditor.Target.cs'])
  scene.objects = scene.objects.slice(0, 2).map(({ blueprintId, ...item }) => item)
  const still = await open('Unreal')
  assert.match(
    strFromU8(still['TreeGenScene/import_level.py']),
    /if needs_logic and hasattr\(ue, "TreeGroveDirector"\)/,
  )
  assert.equal(JSON.parse(strFromU8(still['TreeGenScene.uproject'])).Modules, undefined)
  assert.ok(!Object.keys(still).some((name) => /^(Source|Plugins)\//.test(name)))
})

test('missing targets read as zero and skip writes without ending the action chain', () => {
  const scene = fixture()
  const nodes = scene.blueprints[0].nodes
  nodes[10].params.target = 'deleted'
  nodes[10].next = { then: 'move' }
  nodes.push({ id: 'gone', type: 'visible', params: { target: 'deleted' } })
  const source = emit(compile(scene).programs, 'unity')
  assert.match(source, /case 10: return 6;/)
  assert.match(source, /case 11: return 0\.0;/)
})

test('rejects unsupported keys and invalid graph links', () => {
  const scene = fixture()
  const nodes = scene.blueprints[0].nodes
  nodes[9].params.key = 'MetaLeft'
  assert.throws(() => compile(scene), /not portable/)
  nodes[9].next.then = 'dt'
  assert.throws(() => compile(scene), /incompatible/)
})

test('Blender lists even non-portable controls instead of rejecting an input-free bake', async () => {
  const scene = fixture()
  scene.blueprints[0].nodes[9].params.key = 'ShiftLeft'
  const files = unzipSync(await sceneArchive(context(scene), 'player', 'Blender'))
  assert.match(strFromU8(files['README.txt']), /Unbaked keyboard controls: ShiftLeft/)
})

test('only changed poses count against the Blender bake limit', async () => {
  const scene = fixture()
  scene.cameraId = null
  scene.objects = Array.from({ length: 501 }, (_, i) => ({
    ...scene.objects[0],
    id: `item${i}`,
    kind: 'empty',
  }))
  const nodes = (scene.blueprints[0].nodes = [
    { id: 'key', type: 'keyDown', next: { then: 'toggle' } },
    { id: 'toggle', type: 'toggleVisible' },
    { id: 'tick', type: 'tick', next: { then: 'show' } },
    { id: 'show', type: 'setVisible' },
  ])
  const files = unzipSync(await sceneArchive(context(scene), 'player', 'Blender'))
  assert.deepEqual(JSON.parse(strFromU8(files['animation.json'])).frames, [])
  nodes[2].next.then = 'toggle'
  await assert.rejects(sceneArchive(context(scene), 'player', 'Blender'), /500 animated targets/)
})

const allNodes = Object.entries(blueprintNodes).flatMap(([type, spec]) =>
  (spec.params.operation ?? [undefined]).map((operation, i) => ({
    id: type + i,
    type,
    params: operation ? { operation } : {},
  })),
)

test('every Studio operation has code generation for all game engines', () => {
  const scene = fixture()
  scene.blueprints.push({ id: 'all', name: 'All nodes', nodes: allNodes })
  const { programs } = compile(scene)
  for (const target of ['godot', 'unity', 'unreal']) {
    const source = emit(programs, target)
    assert.doesNotMatch(source, /undefined|NaN/)
    assert.match(source, /Graph1/)
  }
})

const has = (name) => !spawnSync(name, ['--version']).error
for (const cpp of [false, true]) {
  const target = cpp ? 'unreal' : 'unity'
  const installed = cpp ? has('g++') : has('mcs') && has('mono')
  test(
    `${target} generated instructions match Studio without an editor SDK`,
    { skip: !installed },
    (t) => {
      const folder = mkdtempSync(join(tmpdir(), 'treegen-'))
      t.after(() => rmSync(folder, { recursive: true, force: true }))
      const scene = fixture()
      scene.blueprints.push({ id: 'all', name: 'All nodes', nodes: allNodes })
      const { programs } = compile(scene)
      const input = new EventTarget()
      const runtime = createRuntime(scene, input)
      input.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyE' }))
      runtime.tick(0.025, 0.025)
      runtime.tick(0.05, 0.025)
      runtime.dispose()
      const x = scene.objects[0].position[0]
      const visible = +!scene.objects[1].hidden
      const main = `
      game.Actors[0].Program = 0;
      game.Actors[0].Pose[0] = 1;
      game.Actors[1].Pose[9] = 1;
      game.Down[0] = true;
      game.Advance(.025);
      game.Down[0] = false;
      game.Advance(.025);
      return game.Actors[0].Pose[0] == ${x} && game.Actors[1].Pose[9] == ${visible} ? 0 : 1;`
      const run = (cmd, args) => execFileSync(cmd, args, { cwd: folder })
      if (cpp) {
        writeFileSync(join(folder, 'program.h'), gameCode(programs, target))
        writeFileSync(
          join(folder, 'run.cpp'),
          `#include "program.h"
        int main() { FTreeProgram game; game.Actors.resize(3); ${main} }`,
        )
        run('g++', ['-std=c++17', 'run.cpp', '-o', 'run'])
        run('./run', [])
      } else {
        writeFileSync(
          join(folder, 'run.cs'),
          gameCode(programs, target) +
            `
        class Test { static int Main() {
          var game = new TreeProgram();
          game.Actors = new TreeProgram.State[3];
          for(int i=0;i<3;i++) game.Actors[i]=new TreeProgram.State{Pose=new double[10],Program=-1};
          ${main} } }`,
        )
        run('mcs', ['run.cs'])
        run('mono', ['run.exe'])
      }
    },
  )
}

test('leaf wind weights stay normalised through the editor worker transfer', () => {
  const tree = createTree({ species: 'English Oak', seed: 42, resolution: 128, branches: 5, forks: 3 })
  const part = packGeometry(tree.children[1].geometry, (array) => array)
  const { foliage: copy } = hydrate('geometry', tree.recipe, { wood: part, foliage: part, leaves: 1 })
  assert.equal(copy.attributes.wind.normalized, true)
  assert.equal(copy.attributes.position.normalized, false)
  assert.ok(copy.attributes.wind.getX(0) <= 1)
  tree.dispose()
})

// Print every pose of every frame, then compare with Studio's own runtime.
function logicProgram(cpp) {
  const scene = logicScene()
  const { programs, bindings } = compile(scene)
  const items = scene.objects.map(({ id, position }, i) => ({ id, graph: bindings[i], x: position[0] }))
  const steps = frames.map(({ dt, space }) => `S(${dt}, ${space});`).join(' ')
  const code = gameCode(programs, cpp ? 'unreal' : 'unity')
  if (cpp)
    return `${code}
#include <cstdio>
FTreeProgram game;
void S(double dt, bool space) {
  game.Down[0] = game.Keys[0] = space;
  game.Advance(dt);
  for (auto& a : game.Actors) for (double v : a.Pose) printf("%.17g ", v);
}
int main() {
  game.Actors.resize(${items.length});
  ${items
    .map(
      ({ id, graph, x }, i) =>
        `game.Actors[${i}].Id = "${id}"; game.Actors[${i}].Program = ${graph}; game.Actors[${i}].Pose[0] = ${x};`,
    )
    .join('\n  ')}
  for (auto& a : game.Actors) for (int k = 6; k < 10; k++) a.Pose[k] = 1;
  ${steps}
}`
  return `${code}
static class Test {
  static readonly TreeProgram game = new TreeProgram();
  static void S(double dt, bool space) {
    game.Down[0] = game.Keys[0] = space;
    game.Advance(dt);
    foreach (var a in game.Actors) foreach (double v in a.Pose)
      System.Console.Write(v.ToString("R", System.Globalization.CultureInfo.InvariantCulture) + " ");
  }
  static void Main() {
    game.Actors = new TreeProgram.State[] { ${items
      .map(
        ({ id, graph, x }) =>
          `new TreeProgram.State { Id = "${id}", Program = ${graph}, Pose = new double[] { ${x},0,0,0,0,0,1,1,1,1 } }`,
      )
      .join(', ')} };
    ${steps}
  }
}`
}

for (const cpp of [true, false]) {
  const installed = cpp ? has('g++') : has('mcs') && has('mono')
  test(
    `${cpp ? 'Unreal' : 'Unity'} timers, states, events and random values match Studio on every frame`,
    { skip: !installed },
    (t) => {
      const folder = mkdtempSync(join(tmpdir(), 'treegen-'))
      t.after(() => rmSync(folder, { recursive: true, force: true }))
      const run = (cmd, args) => execFileSync(cmd, args, { cwd: folder, encoding: 'utf8' })
      writeFileSync(join(folder, cpp ? 'run.cpp' : 'run.cs'), logicProgram(cpp))
      if (cpp) run('g++', ['-std=c++17', 'run.cpp', '-o', 'run'])
      else run('mcs', ['run.cs'])
      const output = cpp ? run('./run', []) : run('mono', ['run.exe'])
      const actual = output.trim().split(' ').map(Number)
      const expected = studioPoses().flat(2)
      assert.equal(actual.length, expected.length)
      const bad = expected.findIndex((v, i) => Math.abs(v - actual[i]) > 1e-9)
      const at =
        bad < 0
          ? ''
          : `frame ${Math.floor(bad / 110)} item ${Math.floor((bad % 110) / 10)} channel ${bad % 10}`
      assert.equal(bad, -1, `${at}: Studio ${expected[bad]}, engine ${actual[bad]}`)
    },
  )
}

test('engine code for wind without any graphs has no empty switch', () => {
  for (const platform of ['unity', 'unreal']) {
    const code = gameCode([], platform)
    const bodies = code.split(/switch \([^{]*\{/).slice(1)
    assert.ok(bodies.length >= 3)
    for (const body of bodies) assert.match(body.trimStart(), /^case /)
  }
})

test('painted grass keeps its cutout and carries wind and soil to engines with a grass shader', async () => {
  const scene = fixture()
  const ground = new T.Mesh(new T.PlaneGeometry(), new T.MeshStandardMaterial())
  const grass = new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshStandardMaterial({ alphaTest: 0.43, side: T.DoubleSide }),
  )
  grass.name = 'Grass meadow:0:0'
  grass.userData.grass = 'meadow'
  const four = (...row) => new Float32Array([row, row, row, row].flat())
  grass.geometry.setAttribute('soil', new T.BufferAttribute(four(0.1, 0.2, 0.3), 3))
  grass.geometry.setAttribute('rise', new T.BufferAttribute(four(1, 0.6), 2))
  const terrain = () => new T.Group().add(ground, grass)
  for (const target of ['Web', 'Unity', 'Unreal', 'Godot', 'Blender']) {
    const files = unzipSync(await sceneArchive(
      { ...context(scene), terrain, sources: { wind: '', lighting: '', zones: '', grass: '', mips: '' } },
      'player',
      target,
    ))
    const name = target === 'Web' ? 'scene.glb' : (sceneFolders[target] ?? '') + 'models/Ground.glb'
    const glb = Buffer.from(files[name])
    const size = glb.readUInt32LE(12)
    const json = JSON.parse(glb.subarray(20, 20 + size))
    const node = json.nodes.find(({ extras }) => extras?.grass)
    const { attributes, material } = json.meshes[node.mesh].primitives[0]
    assert.equal(node.extras.grass, 'meadow')
    assert.equal(json.materials[material].alphaMode, 'MASK')
    assert.equal(json.materials[material].alphaCutoff, 0.43)
    assert.equal(json.materials[material].doubleSided, true)
    const shaded = target !== 'Blender'
    assert.equal('TEXCOORD_1' in attributes && 'TEXCOORD_2' in attributes, shaded, target)
    if (!shaded) continue
    const read = (name) => {
      const { bufferView, byteOffset = 0 } = json.accessors[attributes[name]]
      const at = 28 + size + (json.bufferViews[bufferView].byteOffset ?? 0) + byteOffset
      return [glb.readFloatLE(at), glb.readFloatLE(at + 4)].map((v) => +v.toFixed(3))
    }
    assert.deepEqual([...read('TEXCOORD_1'), ...read('TEXCOORD_2')], [0.6, 0.1, 0.2, 0.3])
  }
})
