import { test } from 'node:test'
import { Vector3 } from 'three'
import assert from 'node:assert/strict'
import { createTree, createMeshLOD, foliageProfile, grow, rules } from '../src/index.js'
import { nature } from '../src/nature/catalog.js'

test('the Victoria agave has a compact rosette and the water lily keeps its wide pad', () => {
  const agave = 'Queen Victoria Agave'
  const lily = 'Amazon Water Lily'
  assert.notEqual(nature[agave].form, nature[lily].form)
  for (const species of [agave, lily]) {
    const { wood, foliage, leaves } = grow(rules({ species }))
    const { min, max } = foliage.boundingBox
    const aspect = (max.x - min.x) / (max.y - min.y)
    if (species === agave) {
      assert.equal(leaves, nature[agave].count)
      assert.ok(aspect > 1 && aspect < 3)
    } else assert.ok(aspect > 4)
    wood.dispose()
    foliage.dispose()
  }
})

test('short scale sprays survive cutout filtering while preserving individual blade length', () => {
  for (const [species, mm] of [
    ['Rimu', 4.9],
    ['Kahikatea', 5.8],
  ]) {
    const tree = createTree({ species, resolution: 512 })
    const shoot = foliageProfile(tree.recipe).branchlet
    assert.ok(Math.abs(shoot.size * 1000 - mm) < 1e-6)
    const { data } = tree.maps.leaf.albedo.image
    let solid = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 109) solid++
    const cover = (solid * 4) / data.length
    assert.ok(cover > 0.2 && cover < 0.6, species + ' cutout coverage ' + cover)
    tree.dispose()
  }
})

test('the Aleppo pine leaves its lower trunk exposed and keeps a broad crown', () => {
  const { wood, foliage } = grow(rules({ species: 'Aleppo Pine' }))
  foliage.computeBoundingBox()
  const { min, max } = foliage.boundingBox
  assert.ok(min.y > max.y * 0.5)
  assert.ok(max.x - min.x > max.y * 0.53)
  assert.ok(max.z - min.z > max.y * 0.44)
  wood.dispose()
  foliage.dispose()
})

test('curved paddles stay pinned along the entire base and retain their petioles at both LODs', () => {
  for (const detail of ['balanced', 'closeup']) {
    const tree = createTree({ species: 'Traveller’s Tree', detail, resolution: 128 })
    const { attributes, userData } = tree.children[1].geometry
    const stride = userData.bladeStride ?? attributes.position.count / tree.stats.leaves
    const width = userData.bladeCols + 1
    assert.ok(width > 3 && stride % width === 0)
    for (let i = 0; i < tree.stats.leaves; i++) {
      const first = i * stride
      for (let k = 0; k < width; k++) {
        assert.equal(attributes.wind.getX(first + k), 0)
        assert.equal(attributes.wind.getX(first + stride - width + k), 1)
      }
    }
    const source = attributes.position
    for (const factor of [0.12, 0.028]) {
      const lod = createMeshLOD(tree, factor)
      const { attributes, index } = lod.children[1].geometry
      assert.equal(lod.stats.leaves, tree.stats.leaves)
      assert.ok(lod.stats.triangles < tree.stats.triangles)
      assert.ok(index.array.every((i) => i < attributes.position.count))
      assert.ok(attributes.position.array.every(Number.isFinite))
      const reduced = attributes.position
      // Both profiles keep six crosswise segments in each reduced paddle.
      for (let i = 0; i < tree.stats.leaves; i++) {
        const base = new Vector3().fromBufferAttribute(source, i * stride + (width >> 1))
        const root = new Vector3().fromBufferAttribute(
          reduced,
          (i * reduced.count) / tree.stats.leaves + 3,
        )
        assert.ok(base.distanceTo(root) < 0.01, 'paddle shifted off its stalk')
      }
      lod.dispose()
    }
    tree.dispose()
  }
})
