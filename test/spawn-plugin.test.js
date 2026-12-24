import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { assetCatalog, createTree, createMeshLOD } from '../src/index.js'
import { specimenDetail } from '../editor/detail.js'
import { createModel, recipeOf } from '../plugins/spawn/generator.js'

const numbers = (text) => (text.match(/\d*\.\d+|\d+\.?/g) ?? []).map(Number)
const between = (text, from, to) => {
  const start = text.indexOf(from)
  assert.ok(start >= 0, 'missing ' + from)
  return text.slice(start, text.indexOf(to, start))
}
const sorted = (list) => [...list].sort((a, b) => a - b)

test('the Spawn shader keeps the wind constants of src/wind.js', () => {
  const web = readFileSync(new URL('../src/wind.js', import.meta.url), 'utf8')
  const spawn = readFileSync(new URL('../plugins/spawn/mod/tree.js', import.meta.url), 'utf8')
  const pick = (text, from, to, drop = []) =>
    sorted(
      new Set(numbers(between(text, from, to)).filter((n) => ![0, 1, 2, 3, 4, ...drop].includes(n))),
    )
  assert.deepEqual(pick(spawn, 'let sway =', 'if (v.normal.w'), pick(web, 'float tgSway=', '`', []))
  assert.deepEqual(
    pick(spawn, 'let phase =', 'if (row').map((n) => +n.toFixed(4)),
    pick(web, 'float tgPhase=', '`').map((n) => +n.toFixed(4)),
  )
  for (const n of [0.21, 0.33]) assert.ok(numbers(between(spawn, 'let offset =', '\n')).includes(n))
  for (const n of [1.72, 0.35, 0.22]) assert.ok(numbers(between(spawn, 'let gust =', '\n')).includes(n))
})

test('Spawn grows the same mesh and wind data as the library', () => {
  for (const name of [
    "False Solomon's Seal",
    'Esparto Grass',
    'Ostrich Fern',
    'Maize',
    'Japanese Kerria',
    'English Oak',
    'Garden Rose',
  ]) {
    const { id } = assetCatalog.find((a) => a.name === name)
    const own = createModel(recipeOf(id, 0, 2))
    const tree = createTree({
      species: name,
      seed: 2,
      detail: specimenDetail(name),
      resolution: 128,
    })
    for (const [i, mesh] of tree.children.entries())
      for (const [key, attribute] of Object.entries(mesh.geometry.attributes))
        if (key !== 'uv2')
          assert.ok(
            Buffer.from(attribute.array.buffer).equals(
              Buffer.from(own.children[i].geometry.attributes[key].array.buffer),
            ),
            name + ' ' + key,
          )
    tree.dispose()
  }
})

test('a whole plant sways without leaf flutter, near and far', () => {
  for (const name of ["False Solomon's Seal", 'Esparto Grass', 'Ostrich Fern', 'Maize'])
    for (const detail of ['balanced', 'closeup']) {
      const tree = createTree({ species: name, detail, resolution: 128 })
      const low = createMeshLOD(tree, 0.1)
      for (const mesh of [tree.children[1], low.children[1]]) {
        const { wind } = mesh.geometry.attributes
        let sway = 0
        for (let i = 0; i < wind.count; i++) {
          assert.equal(wind.getW(i), 0, name)
          sway = Math.max(sway, wind.getX(i))
        }
        assert.ok(sway > 0.7, name)
      }
      low.dispose()
      tree.dispose()
    }
})
