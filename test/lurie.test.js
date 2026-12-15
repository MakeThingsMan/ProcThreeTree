import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readProject } from '../editor/projects.js'
import { assetCatalog, grow, planForest } from '../src/index.js'

const project = JSON.parse(readFileSync(new URL('../docs/beds/lurie-homage.json', import.meta.url)))
test('Lurie homage preserves the north-up survey and grows legacy patch meshes', () => {
  const { config, species } = readProject(project)
  const { models, instances } = planForest({}, { ...config, species })
  assert.equal(instances.length, 2870)
  assert.equal(new Set(models.map(m => m.species)).size, 28)
  for (const [i, p] of instances.entries()) {
    const { id, x, z } = project.config.placements[i]
    assert.equal(models[p.model].species, assetCatalog[id].name)
    assert.equal(p.x, x - 18)
    assert.equal(p.z, z - 12)
    if ([1448, 1466, 1497].includes(id)) {
      assert.ok(models[p.model].density > 1)
      assert.ok(p.width > 2 * p.height)
      assert.equal(p.width, p.depth)
    }
  }
  for (const name of ['Switchgrass', 'Wild Bergamot']) {
    assert.ok(grow(models.find(m => m.species === name)).foliage.index.count > 1000)
    assert.equal(grow({ species: name }).foliage.index.count, 18)
  }
})
test('the larger survey and palette are opt-in only', () => {
  for (const change of [{ bed: 'oudolf' }, { bed: 'wood' }, { count: 2869 }, { variants: 2 }])
    assert.throws(() => readProject({ ...project, config: { ...project.config, ...change } }))
  for (const change of [{ x: 36.01 }, { z: 25 }, { id: 188 }]) {
    const invalid = structuredClone(project)
    Object.assign(invalid.config.placements[0], change)
    assert.throws(() => readProject(invalid))
  }
})
