import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readProject } from '../editor/projects.js'
import { assetCatalog, grow, planForest } from '../src/index.js'

const project = JSON.parse(readFileSync(new URL('../docs/beds/oudolf-prairie.json', import.meta.url)))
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
