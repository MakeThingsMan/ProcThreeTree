import test from 'node:test'
import assert from 'node:assert/strict'
import { newScene, packForBudget, packScene, sceneHistory, selectEntities } from '../editor/scene-document.js'
import { readProject } from '../editor/projects.js'

const prefab = { id: 'oak', recipe: { species: 'English Oak' } }
const oak = { id: 'tree-1', prefab: 'oak', position: [0, 0, 0], rotation: [0, 1, 0], scale: [1, 1, 1] }

test('a dense recovered planting keeps its shared recipes and compact size', () => {
  const scene = { ...newScene(), prefabs: [prefab] }
  const recipes = [1, 2, 3].map((seed) => ({ ...prefab.recipe, seed }))
  scene.entities = Array.from({ length: 20000 }, (_, i) => ({
    ...oak, id: 'tree-' + i, override: recipes[i % recipes.length], independent: true,
  }))
  const recovered = readProject(structuredClone(scene))
  assert.equal(packScene(recovered).overrides.length, recipes.length)
  assert.equal(recovered.entities[0].override, recovered.entities[3].override)
  assert.notEqual(recovered.entities[0].override, recovered.entities[1].override)
})

test('placement reuses compressed terrain until a terrain edit, including undo and redo', () => {
  let scene = newScene()
  const history = sceneHistory((change) => { scene = change(scene) })
  const before = packForBudget(scene)
  history.run({ prefabs: [[null, prefab]], entities: [[null, oak]] })
  assert.equal(packForBudget(scene).terrain, before.terrain)
  history.run({ terrain: [new Map([[0, 0]]), new Map([[0, 3]])] })
  const after = packForBudget(scene)
  assert.notEqual(after.terrain.data, before.terrain.data)
  assert.deepEqual(after, packScene(scene))
  history.undo()
  assert.deepEqual(packForBudget(scene).terrain, before.terrain)
  history.redo()
  assert.deepEqual(packForBudget(scene), after)
})

test('duplicated recipe payloads serialize once and restore shared identity', () => {
  const item = { ...oak, override: prefab.recipe }
  const file = packScene({ ...newScene(), prefabs: [prefab], entities: [item, { ...item, id: 'copy' }] })
  assert.equal(file.overrides.length, 1)
  const { entities } = readProject(JSON.parse(JSON.stringify(file)))
  assert.equal(entities[0].override, entities[1].override)
  assert.throws(() => readProject({ ...file, overrides: [] }))
})

test('scene projects copy terrain, validate transforms and resolve prefab references', () => {
  const scene = { ...newScene(), prefabs: [prefab], entities: [oak] }
  const clean = readProject(scene)
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(clean))), clean)
  assert.notEqual(clean.terrain.heights, scene.terrain.heights)
  for (const item of [
    { ...oak, id: 'oak' }, { ...oak, prefab: 'missing' }, { ...oak, position: [NaN, 0, 0] },
    { ...oak, scale: [0, 1, 1] }, { ...oak, rotation: [0, , 1] }, { ...oak, hidden: 'yes' },
  ]) assert.throws(() => readProject({ ...scene, entities: [item] }))
  assert.throws(() => readProject({ ...scene, version: 2 }))
  assert.throws(() => readProject({ ...scene, terrain: { ...scene.terrain, heights: [] } }))
  assert.throws(() => readProject({ ...scene, prefabs: [prefab, prefab] }))
})

test('scene commands undo placement, group drag and prefab edits independently', () => {
  let scene = newScene()
  const history = sceneHistory((change) => { scene = change(scene) })
  const other = { ...oak, id: 'tree-2' }
  history.run({ prefabs: [[null, prefab]], entities: [[null, oak], [null, other]] })
  const moved = [oak, other].map((e) => ({ ...e, position: [4, 0, -1] }))
  history.run({ entities: [[oak, moved[0]], [other, moved[1]]] })
  assert.deepEqual(scene.entities, moved)
  history.undo()
  assert.deepEqual(scene.entities, [oak, other])
  history.redo()
  assert.deepEqual(scene.entities, moved)
  history.undo()
  history.undo()
  assert.deepEqual(scene, newScene())
  history.redo()
  history.run({ prefabs: [[prefab, { ...prefab, recipe: { ...prefab.recipe, seed: 123 } }]] })
  assert.equal(scene.prefabs[0].recipe.seed, 123)
  assert.equal(history.canRedo, false)
})

test('history updates availability before notifying and restores deleted entity order', () => {
  const second = { ...oak, id: 'tree-2' }
  let scene = { ...newScene(), prefabs: [prefab], entities: [oak, second] }
  let availability
  const history = sceneHistory((change) => {
    scene = change(scene)
    availability = [history.canUndo, history.canRedo]
  })
  history.run({ entities: [[oak, null]] })
  assert.deepEqual(availability, [true, false])
  history.undo()
  assert.deepEqual(availability, [false, true])
  assert.deepEqual(scene.entities, [oak, second])
  history.redo()
  assert.deepEqual(availability, [true, false])
  assert.deepEqual(scene.entities, [second])
})

test('plain, additive and toggle selection do not mutate the previous selection', () => {
  const before = new Set(['a', 'b'])
  assert.deepEqual(selectEntities(before, ['c']), new Set(['c']))
  assert.deepEqual(selectEntities(before, ['c', 'b'], 'add'), new Set(['a', 'b', 'c']))
  assert.deepEqual(selectEntities(before, ['b', 'c'], 'toggle'), new Set(['a', 'c']))
  assert.deepEqual(before, new Set(['a', 'b']))
})
