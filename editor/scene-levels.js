import * as T from 'three'
import { levelBatch } from './scene-export-player.js'
import { clusterParts } from './scene-clusters.js'

export function levelPolicy(tree, lod) {
  const height = tree.bounds.max.y - tree.bounds.min.y
  const limit = (cap, budget, i) =>
    lod.mode === 'orbit' && tree.orbitErrors?.[i]
      ? Math.min(cap, Math.floor(Math.sqrt(budget / tree.orbitErrors[i])))
      : cap
  const high = Math.max(2, limit(lod.high, lod.first, 0))
  const low = Math.max(1, Math.min(high - 1, limit(lod.low, lod.second, 1)))
  return { height, high, low, hysteresis: lod.hysteresis }
}

export function levelForest(plan, trees, scene) {
  const forest = new T.Group()
  forest.models = trees
  forest.plan = plan
  forest.baked = `${trees.filter((tree) => tree.orbitErrors).length}/${trees.filter((tree) => tree.reductions).length}`
  const entities = new Map(scene.entities.map((e) => [e.id, e]))
  const batches = new Map(),
    updates = []
  const clustered = scene.quality.lod.mode === 'meshlets'
  const clusters = clustered ? trees.map(clusterParts) : null
  const policies = trees.map((tree) =>
    clustered ? { height: 0, hysteresis: 0 } : levelPolicy(tree, scene.quality.lod),
  )
  for (const item of plan.instances) {
    const key = item.independent ? item : item.model
    if (!batches.has(key)) batches.set(key, { model: item.model, items: [] })
    batches.get(key).items.push(entities.get(item.id))
  }
  for (const { model, items } of batches.values()) {
    const tree = trees[model]
    const draws = [tree, ...(tree.reductions ?? [])].map((level) => {
      const meshes = []
      for (const part of clusters?.[model] ?? level.children) {
        if (!part.geometry.index.count) continue
        const mesh = new T.InstancedMesh(part.geometry, part.material, items.length)
        mesh.castShadow = mesh.receiveShadow = true
        mesh.customDepthMaterial = part.customDepthMaterial
        mesh.customDistanceMaterial = part.customDistanceMaterial
        mesh.userData.foliage = part.name === 'leaf' || tree.recipe.asset === 'rock'
        mesh.visible = false
        meshes.push(mesh)
        forest.add(mesh)
      }
      return meshes
    })
    updates.push(levelBatch(items, draws, policies[model]))
  }
  forest.ranges = clustered
    ? `${clusters.flat().reduce((sum, p) => sum + p.userData.meshletCount, 0)} unique meshlets`
    : ['high', 'low']
        .map((key) => {
          const sizes = policies.map((p) => p[key])
          const min = Math.min(...sizes),
            max = Math.max(...sizes)
          return min === max ? min : `${min}–${max}`
        })
        .join(' / ')
  forest.counts = [0, 0, 0]
  forest.updateLOD = (camera, height) => {
    camera.updateMatrixWorld()
    forest.counts.fill(0)
    let changed = false
    for (const update of updates) if (update(camera, height, forest.counts)) changed = true
    return changed
  }
  forest.updateWind = (...args) => trees.forEach((tree) => tree.updateWind(...args))
  forest.dispose = () => {
    for (const mesh of forest.children) mesh.dispose()
    for (const part of clusters?.flat() ?? []) part.geometry.dispose()
    forest.clear()
  }
  return forest
}
