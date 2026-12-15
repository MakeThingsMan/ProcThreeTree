import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createTree,
  createMeshLOD,
  createForestModel,
  createToolRegistry,
  generateMaps,
  shaderGraph,
  shaderGLSL,
  shaderPresets,
  shaderAttributes,
  planForest,
  getLeafTransforms,
  rules,
  rockPresets,
} from '../src/index.js'
import { partKey, prepare, hydrate } from '../editor/parts.js'
import { readProject, plantProject } from '../editor/projects.js'
import { shaderTools } from '../editor/shader/tools.js'

const spec = { species: 'English Oak', resolution: 128, seed: 42 }
const node = (id, type, inputs = {}, params = {}) => ({ id, type, inputs, params })
const value = (id, value) => node(id, 'value', {}, { value })
const surface = (inputs) => node('out', 'surface', inputs)
const shader = (leaf, extra) => ({ version: 1, leaf, ...extra })
const finite = (g) => {
  for (const { array } of Object.values(g.attributes)) assert.ok(array.every(Number.isFinite))
  for (const i of g.index.array) assert.ok(i < g.attributes.position.count)
}
test('every example compiles, serialises as editable nodes and bakes without adding geometry', () => {
  const base = createTree(spec)
  for (const id of Object.keys(shaderPresets)) {
    const graph = shaderGraph(id)
    const code = shaderGLSL(graph)
    assert.match(code.leaf, /void tgLeaf/)
    assert.match(code.bark, /void tgBark/)
    assert.match(code.vertex, /vec3 tgPosition/)
    const recipe = rules({ ...spec, shader: id })
    assert.deepEqual(recipe.shader, graph)
    assert.deepEqual(readProject(JSON.parse(JSON.stringify(plantProject(recipe)))).shader, graph)
    const model = createTree(recipe)
    assert.deepEqual(model.stats, base.stats)
    for (const mesh of model.children) {
      finite(mesh.geometry)
      const maps = model.maps[mesh.name]
      assert.equal(mesh.material.metalnessMap, maps.orm)
      assert.notDeepEqual(maps.albedo.image.data, base.maps[mesh.name].albedo.image.data)
    }
    model.dispose()
  }
  base.dispose()
})
test('sky visibility attenuates covered regions, supports shared field slots and keeps cutouts', () => {
  const tree = createTree(spec)
  const [wood, leaf] = tree.children.map((m) => m.geometry)
  const g = shaderGraph('realism')
  const sample = () => shaderAttributes(g, wood, leaf, tree.bounds.max.y)[1].field.array
  const sky = g.vertex.find((n) => n.type === 'sky')
  const mid = sample()
  sky.params.density = 0
  const clear = sample()
  sky.params.density = 1
  const dense = sample()
  let high = 0,
    low = 0
  for (let i = 0; i < mid.length; i += 4) {
    assert.equal(clear[i], 1)
    assert.ok(dense[i] >= 0 && dense[i] <= mid[i] && mid[i] <= 1)
    if (mid[i] > 0.65) high++
    if (mid[i] < 0.15) low++
  }
  assert.ok(low && high)
  const styled = createTree({ ...spec, shader: 'realism' })
  assert.ok(styled.children.every((m) => m.material.toneMapped))
  const channels = (t, part, map, plane) =>
    t.maps[part][map].image.data.filter((_, k) => k % 4 === plane)
  assert.deepEqual(channels(styled, 'leaf', 'albedo', 3), channels(tree, 'leaf', 'albedo', 3))
  assert.notDeepEqual(channels(styled, 'leaf', 'orm', 1), channels(tree, 'leaf', 'orm', 1))
  assert.notDeepEqual(channels(styled, 'bark', 'orm', 0), channels(tree, 'bark', 'orm', 0))
  assert.equal(styled.recipe.transmission, tree.recipe.transmission)
  const fields = [
    node('a', 'sky'),
    node('b', 'canopy'),
    node('c', 'sky'),
    node('d', 'canopy'),
    node('e', 'sky'),
  ]
  const vertex = [
    ...fields,
    node('x', 'add', { a: 'a', b: 'b' }),
    node('y', 'add', { a: 'c', b: 'd' }),
    node('z', 'add', { a: 'x', b: 'y' }),
    node('r', 'ramp', { x: 'z' }),
    node('out', 'vertex', { tint: 'r' }),
  ]
  assert.ok(shaderGLSL({ version: 1, vertex }).vertex.includes('field.w'))
  vertex.push(node('tooMany', 'add', { a: 'z', b: 'e' }))
  vertex.find((n) => n.id === 'r').inputs.x = 'tooMany'
  assert.throws(() => shaderGraph({ version: 1, vertex }), /four combined/)
  tree.dispose()
  styled.dispose()
})
test('shader opacity below the leaf cutoff stays hidden at every distance', () => {
  const graph = shader([value('alpha', 0.35), surface({ opacity: 'alpha' })])
  const maps = generateMaps({ ...spec, shader: graph }, 'leaf')
  for (const { data, width } of maps.albedo.mipmaps)
    assert.ok(data.every((v, i) => i % 4 !== 3 || v < 110), 'mip width ' + width)
  for (const texture of Object.values(maps)) texture.dispose()
})
test('channel routing keeps leaf coverage, normals and the packed material channels independent', () => {
  const graph = shader([
    node('n', 'normalXY', { x: 'rough', y: 'ao' }),
    value('rough', 0.25),
    value('ao', 0.75),
    value('metal', 0.5),
    value('h', 0.12),
    value('alpha', 0.5),
    surface({
      normal: 'n',
      roughness: 'rough',
      metallic: 'metal',
      ao: 'ao',
      height: 'h',
      opacity: 'alpha',
    }),
  ])
  const maps = generateMaps({ ...spec, shader: graph }, 'leaf')
  const before = generateMaps(spec, 'leaf').albedo.image.data
  const { data } = maps.albedo.image
  for (let j = 0; j < data.length; j += 4) {
    assert.equal(data[j], before[j])
    assert.ok(Math.abs(data[j + 3] - before[j + 3] * 0.5) <= 0.51)
    assert.deepEqual([...maps.orm.image.data.subarray(j, j + 4)], [191, 64, 128, 31])
    const p = maps.normal.image.data
    assert.ok(p[j] > 128 && p[j + 1] > p[j] && p[j + 2] > p[j + 1])
  }
  const bark = generateMaps({
    ...spec,
    shader: { version: 1, bark: [node('h', 'grain'), surface({ metallic: 'h' })] },
  })
  const b = bark.orm.image.data
  for (let j = 0; j < b.length; j += 4) assert.equal(b[j + 2], b[j + 3])
  assert.equal(bark.albedo.image.data[3], 255)
})
test('stage cache follows shared expressions and ignores names, positions and unused nodes', () => {
  const base = rules({
    ...spec,
    shader: shader([value('amount', 0.4), value('spare', 0.1), surface({ roughness: 'amount' })], {
      bark: [surface({ metallic: 'leaf:amount' })],
    }),
  })
  const edited = structuredClone(base)
  const key = (p) => ['geometry', 'leaf', 'bark'].map((k) => partKey(k, p))
  edited.shader.name = 'My style'
  edited.shader.leaf[0].x = 13
  edited.shader.leaf[1].params.value = 0.9
  assert.deepEqual(key(edited), key(base))
  edited.shader.leaf[0].params.value = 0.6
  assert.deepEqual(
    key(edited).map((v, i) => v !== key(base)[i]),
    [false, true, true],
  )
  assert.equal(generateMaps(edited, 'bark').orm.image.data[2], 153)
  edited.shader.output = { leaf: false, barkSize: 256 }
  assert.equal(partKey('leaf', edited), partKey('leaf', rules(spec)))
  const worker = hydrate('bark', edited, prepare('bark', edited).data)
  assert.equal(worker.orm.image.width, 256)
  assert.equal(worker.orm.image.data[2], 153)
})
test('invalid ports, cycles, cross-domain inputs, unknown code and excessive sizes cannot be compiled', () => {
  const invalid = [
    { version: 2 },
    { version: 1, output: { leafSize: 8192 } },
    { version: 1, output: { unlit: 1 } },
    shader([node('t', 'texture'), surface({ roughness: 't' })]),
    shader([value('v', Infinity), surface({})]),
    shader([node('x', 'add', { a: 'x' }), surface({})]),
    shader([node('x', 'add', { a: 'bark:y' }), surface({})], {
      bark: [node('y', 'add', { a: 'leaf:x' }), surface({})],
    }),
    shader([node('source', 'texture'), surface({})], { bark: [surface({ albedo: 'leaf:source' })] }),
    shader([node('x', 'texture'), node('x', 'texture'), surface({})]),
    shader([node('x', '__proto__'), surface({})]),
    shader([node('f', 'color', {}, { color: '#ffff00;void main()' }), surface({ albedo: 'f' })]),
    shader([surface({ userCode: 'a' })]),
    shader([surface({ ao: 'missing' })]),
    shader(Array.from({ length: 41 }, (_, i) => value('v' + i, 1))),
    { version: 1, bark: [surface({ opacity: 'a' })] },
    { version: 1, vertex: [node('f', 'foliage'), node('o', 'vertex', { bend: 'f' })] },
  ]
  for (const g of invalid) assert.throws(() => shaderGLSL(g))
})
test('cel shading, scale, transformed attachment IDs, mesh reductions and forest variants', () => {
  const tree = createTree({ ...spec, shader: 'anime' })
  const raw = createTree(spec)
  const before = getLeafTransforms(raw)
  const after = getLeafTransforms(tree)
  assert.equal(before.length, after.length)
  assert.ok(Math.abs(after[0].size[0] / before[0].size[0] - 1.96) < 0.4)
  assert.notDeepEqual(
    tree.children[1].geometry.attributes.color.array,
    raw.children[1].geometry.attributes.color.array,
  )
  const lod = createMeshLOD(tree, 0.3)
  for (const row of getLeafTransforms(lod)) assert.equal(before[row.id].id, row.id)
  for (const { geometry } of lod.children) finite(geometry)
  lod.dispose()
  tree.dispose()
  raw.dispose()
  const plan = planForest('boreal', { shader: 'sakura', count: 8, speciesLimit: 1, variants: 1 })
  assert.ok(plan.models.every((m) => m.shader.name === 'Cherry blossom'))
  const model = createForestModel(plan.models[0], { resolution: 128, detail: 0.2 })
  assert.ok(model.recipe.shader.output.unlit)
  model.dispose()
})
test('shader supports a conifer, shrub, single-material stone and a worker transfer', () => {
  for (const species of ['Scots Pine', 'Bearberry', Object.keys(rockPresets)[0]]) {
    const recipe = rules({ ...spec, species, shader: 'anime' })
    const direct = createTree(recipe)
    const worker = hydrate('geometry', recipe, prepare('geometry', recipe).data)
    for (const [g, mesh] of [
      [worker.wood, direct.children[0]],
      [worker.foliage, direct.children[1]],
    ]) {
      assert.deepEqual(g.attributes.position.array, mesh.geometry.attributes.position.array)
      assert.deepEqual(g.attributes.color.array, mesh.geometry.attributes.color.array)
      finite(g)
    }
    direct.dispose()
  }
})
test('WebMCP reads, validates, edits, shares, mutes and clears the same graph atomically', async () => {
  let active = null
  const registry = createToolRegistry(
    shaderTools(
      () => ({ shader: active, draft: false }),
      async (g) => {
        active = g
      },
    ),
  )
  const set = (args) => registry.call('treegen_set_shader', args)
  const info = (args) => registry.call('treegen_shader', args)
  const data = await info({ catalog: true, glsl: true, preset: 'anime' })
  assert.equal(data.nodeLimit, 40)
  assert.ok(data.mapSizes.includes(4096))
  assert.ok(data.glsl.leaf.includes('tgLeaf'))
  assert.equal(active, null)
  await set({ preset: 'anime' })
  await set({ stage: 'vertex', node: 'steps', params: { steps: 6 } })
  await set({ stage: 'bark', node: 'out', inputs: { metallic: 'leaf:finish' } })
  await set({ output: { leafSize: 1024, barkSize: 4096, vertex: false } })
  assert.equal(active.output.unlit, true)
  assert.equal(active.output.barkSize, 4096)
  assert.equal(active.vertex.find((n) => n.id === 'steps').params.steps, 6)
  const previous = structuredClone(active)
  for (const change of [
    { preset: 'anime', clear: true },
    { output: { leafSize: 44 } },
    { stage: 'bark', node: 'out', inputs: { opacity: null } },
    { stage: 'leaf', node: 'steps', params: { steps: 1 } },
  ])
    await assert.rejects(set(change))
  assert.deepEqual(active, previous)
  await set({ stage: 'bark', node: 'out', inputs: { metallic: null } })
  assert.equal(active.bark.at(-1).inputs.metallic, undefined)
  await set({ clear: true })
  assert.equal(active, null)
})
