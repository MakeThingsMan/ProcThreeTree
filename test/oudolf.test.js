import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readProject } from '../editor/projects.js'
import { assetCatalog, grow, planForest } from '../src/index.js'

const project = JSON.parse(readFileSync(new URL('../docs/beds/oudolf-prairie.json', import.meta.url)))
test('draft prairie placement IDs migrate together without moving plants or remapping twice', () => {
  const draft = structuredClone(project)
  const old = new Map([[1004, 1447], [1453, 1454], [1007, 1456], [1455, 1457],
    [1466, 1472], [1467, 1473], [1468, 1474], [1471, 1478], [1473, 1480],
    [1480, 1488], [1492, 1500], [1494, 1502], [1495, 1503], [1502, 1510]])
  for (const p of draft.config.placements) p.id = old.get(p.id) ?? p.id
  draft.species = draft.species.map(name =>
    ['Little Bluestem', 'New England Aster'].includes(name) ? name + ' (Michigan)' : name)
  const migrated = readProject(draft)
  assert.deepEqual(migrated, readProject(project))
  assert.deepEqual(readProject(migrated), migrated)
  for (const p of draft.config.placements) if (p.id === 1447) p.id = 1004
  assert.throws(() => readProject(draft))
})
test('fixed Michigan prairie preserves survey order, species and positions through focus promotion', () => {
  const { config, species } = readProject(project)
  const { models, instances } = planForest({}, { ...config, species })
  assert.equal(instances.length, 1156)
  const recipe = id => models[instances[project.config.placements.findIndex(p => p.id === id)].model]
  for (const id of [188, 299, 307]) {
    const model = recipe(id)
    assert.ok(grow(model).foliage.index.count > 1000)
    assert.equal(grow({ species: model.species }).foliage.index.count, 18)
  }
  assert.equal(recipe(1471).height, 1.4)
  assert.equal(recipe(307).tips, '#d2b376')
  assert.equal(recipe(1007).tips, '#b78d65')
  assert.ok(instances.every(p => p.width < 1.2 * p.height))
  assert.equal(new Set(models.map(m => m.species)).size, 18)
  assert.equal(instances.filter(p => !models[p.model].prairieMesh && models[p.model].detail === 'closeup').length, 24)
  for (const [i, p] of instances.entries()) {
    const { id, x, z } = project.config.placements[i]
    assert.equal(models[p.model].species, assetCatalog[id].name)
    assert.equal(p.x, x - 12.5)
    assert.equal(p.z, z - 7.5)
  }
})
test('only the fixed bed accepts eighteen species and validated coordinates', () => {
  for (const change of [{ bed: 'prairie' }, { count: 1155 }, { trail: true }, { variants: 2 }])
    assert.throws(() => readProject({ ...project, config: { ...project.config, ...change } }))
  for (const change of [{ x: -1 }, { z: Infinity }, { id: 100 }]) {
    const invalid = structuredClone(project)
    Object.assign(invalid.config.placements[0], change)
    assert.throws(() => readProject(invalid))
  }
})
