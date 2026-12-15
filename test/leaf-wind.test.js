import test from 'node:test'
import assert from 'node:assert/strict'
import { createTree, createMeshLOD, createTreeRig } from '../src/index.js'
import { visibleGeometry } from '../editor/model-export.js'

test('distant gum sprays stay pinned to the original petioles at both detail levels', () => {
  for (const detail of ['balanced', 'closeup']) {
    const tree = createTree({ species: 'River Red Gum', detail, resolution: 128, branches: 6, forks: 3 })
    const leaf = tree.children[1]
    const { position, wind, sprayOffset } = leaf.geometry.attributes
    assert.equal(sprayOffset.count, position.count)
    assert.equal(sprayOffset.normalized, true)
    const stride = leaf.geometry.userData.bladeStride ?? position.count / tree.stats.leaves
    for (let i = 0; i < tree.stats.leaves; i += 17) {
      const root = i * stride + 1
      const tip = (i + 1) * stride - 2
      for (let c = 0; c < 3; c++) {
        assert.equal(sprayOffset.getComponent(root, c), 0)
        const offset = sprayOffset.getComponent(tip, c) * wind.getW(tip) * 1.25
        const delta = position.getComponent(tip, c) - position.getComponent(root, c)
        assert.ok(Math.abs(offset - delta) < 0.003)
      }
    }
    const low = createMeshLOD(tree, 0.2)
    assert.ok(low.children[1].geometry.hasAttribute('sprayOffset'))
    low.dispose()
    tree.rebuildGeometry({ branches: 8 })
    assert.ok(leaf.geometry.hasAttribute('sprayOffset'))
    tree.dispose()
  }
  const graft = createTree({ species: 'River Red Gum', leafSource: 'English Oak', resolution: 128 })
  assert.ok(!graft.children[1].geometry.hasAttribute('sprayOffset'))
  graft.dispose()
})

test('leaf anchors, tips and phase survive curve refinement, LOD, rebuilds, skinning and export', () => {
  for (const detail of ['balanced', 'closeup']) {
    const tree = createTree({ species: 'English Oak', detail, resolution: 128, branches: 6, forks: 3 })
    const leaf = tree.children[1]
    const g = leaf.geometry,
      a = g.attributes.wind
    const stride = g.userData.bladeStride ?? a.count / tree.stats.leaves
    assert.equal(a.normalized, true)
    assert.equal(a.itemSize, 4)
    assert.equal(a.count, g.attributes.position.count)
    assert.equal(a.getX(1), 0)
    assert.equal(a.getX(stride - 2), 1)
    assert.equal(a.getY(0), a.getY(stride - 1))
    assert.notEqual(a.getY(0), a.getY(stride))
    assert.ok(visibleGeometry(g).attributes.wind.array.some((x) => x > 0))
    const low = createMeshLOD(tree, 0.2)
    assert.ok(low.children[1].geometry.attributes.wind.normalized)
    assert.equal(low.children[1].customDepthMaterial, leaf.customDepthMaterial)
    const rig = createTreeRig(tree, { profile: 'mobile', maxBones: 24 })
    assert.ok(rig.children.some((mesh) => mesh.geometry?.attributes.wind))
    tree.updateWind(10, 1, { flutter: 2, direction: 120 })
    assert.throws(() => tree.updateWind(2, 1, { flutter: NaN }))
    tree.updateWind(0, 0)
    rig.dispose()
    low.dispose()
    tree.rebuildGeometry({ branches: 8 })
    assert.ok(leaf.geometry.attributes.wind.count > 0)
    tree.dispose()
  }
})
