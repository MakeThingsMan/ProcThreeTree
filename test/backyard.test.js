import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readProject } from '../editor/projects.js'
import { assetCatalog, grow, planForest } from '../src/index.js'

const project = JSON.parse(readFileSync(new URL('../docs/beds/oudolf-backyard.json', import.meta.url)))
test('Backyard preserves the north-up survey and grows legacy patch meshes', () => {
  const { config, species } = readProject(project)
  const { models, instances } = planForest({}, { ...config, species })
  assert.equal(instances.length, 911)
  assert.equal(new Set(models.map(m => m.species)).size, 25)
  for (const [i, p] of instances.entries()) {
    const { id, x, z } = project.config.placements[i]
    assert.equal(models[p.model].species, assetCatalog[id].name)
    assert.equal(p.x, x - 10)
    assert.equal(p.z, z - 7)
    if (id === 1457 || id === 1523) assert.equal(models[p.model].organ, 'none')
    if ([1448].includes(id)) {
      assert.ok(models[p.model].density > 1)
      assert.ok(p.width > 2 * p.height)
      assert.equal(p.width, p.depth)
    }
  }
  for (const name of ['Wild Bergamot']) {
    assert.ok(grow(models.find(m => m.species === name)).foliage.index.count > 1000)
    assert.equal(grow({ species: name }).foliage.index.count, 18)
  }
})
test('the residential survey and palette are opt-in only', () => {
  for (const change of [{ bed: 'oudolf' }, { bed: 'wood' }, { count: 910 }, { variants: 2 }])
    assert.throws(() => readProject({ ...project, config: { ...project.config, ...change } }))
  for (const change of [{ x: 20.01 }, { z: 14.01 }, { id: 1466 }]) {
    const invalid = structuredClone(project)
    Object.assign(invalid.config.placements[0], change)
    assert.throws(() => readProject(invalid))
  }
})
