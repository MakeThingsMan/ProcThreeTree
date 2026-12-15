import test from 'node:test'
import assert from 'node:assert/strict'
import { createTree } from '../src/index.js'
import { isLitSpecies, placeBulbs } from '../editor/tree-lights.js'

test('string lights follow conifer foliage and leave the tree untouched', () => {
  assert.ok(isLitSpecies('Blue Spruce') && isLitSpecies('Scots Pine'))
  assert.ok(!isLitSpecies('English Oak'))
  const tree = createTree({ species: 'Blue Spruce' })
  const before = [tree.children.length, JSON.stringify(tree.recipe), tree.stats.triangles]
  const { bulbs, box, height } = placeBulbs(tree)
  assert.ok(bulbs.length > 250 && bulbs.length <= 1400, 'bulbs ' + bulbs.length)
  for (const { x, y, z } of bulbs)
    assert.ok(
      x >= box.min.x &&
        x <= box.max.x &&
        y >= box.min.y &&
        y <= box.max.y &&
        z >= box.min.z &&
        z <= box.max.z,
    )
  // No bare bands between the lowest bough and the leader.
  const rows = new Set(bulbs.map((b) => Math.floor(((b.y - box.min.y) / height) * 9.99)))
  assert.equal(rows.size, 10)
  assert.deepEqual(placeBulbs(tree).bulbs, bulbs)
  assert.deepEqual([tree.children.length, JSON.stringify(tree.recipe), tree.stats.triangles], before)
  tree.dispose()
})
