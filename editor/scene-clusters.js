import { visibleGeometry } from './model-export.js'

// The forest builder has already put triangles in descriptor order. Keep
// whole meshlets together, with a bounded draw count per material.
export function clusterParts(tree) {
  const parts = []
  for (const mesh of tree.children) {
    const geometry = mesh.geometry
    if (!geometry.index.count) continue
    const { descriptors } = geometry.meshlets ?? {}
    if (!descriptors?.length) throw Error('Missing tree meshlets. Rebuild the scene.')
    const count = descriptors.length / 4
    const stride = Math.max(64, Math.ceil(count / 8))
    for (let i = 0; i < count; i += stride) {
      const end = Math.min(i + stride, count)
      const first = descriptors[4 * i + 2]
      const last = descriptors[4 * (end - 1) + 2] + descriptors[4 * (end - 1) + 3]
      const part = mesh.clone(false)
      part.geometry = visibleGeometry(geometry, geometry.index.array.subarray(3 * first, 3 * last))
      part.customDepthMaterial = mesh.customDepthMaterial
      part.customDistanceMaterial = mesh.customDistanceMaterial
      part.userData = { firstMeshlet: i, meshletCount: end - i }
      parts.push(part)
    }
  }
  return parts
}
