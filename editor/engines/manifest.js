import { Euler, MathUtils, Vector3 } from 'three'
import { compile } from './compiler.js'

export function makeManifest(scene, models, view, options) {
  const { programs, bindings, keyCodes } = compile(scene, options)
  const prefabs = new Map(scene.prefabs.map((p) => [p.id, p]))
  const items = [...scene.objects, ...scene.entities].map((item, i) => {
    const prefab = prefabs.get(item.prefab)
    const { id, position, rotation, scale, camera, light, wind } = item
    const kind = item.kind ?? (prefab.model ? 'prop' : 'tree')
    const model = models.get(id)
    if (prefab && !model) throw Error(`Missing native model for ${id}.`)
    return {
      id,
      name: item.name ?? prefab.name ?? item.override?.species ?? prefab.recipe.species,
      kind,
      model,
      ...(prefab?.model && { prefab: prefab.id }),
      ...(item.components && { components: item.components }),
      lod: options?.levels?.get(id),
      tint: item.tint,
      independent: item.independent,
      camera,
      light,
      wind,
      graph: bindings[i],
      pose: [...position, ...rotation, ...scale, +!item.hidden],
    }
  })
  const angle = MathUtils.degToRad(scene.environment.azimuth)
  const sun = new Vector3(50 * Math.sin(angle), 85, 50 * Math.cos(angle)).normalize().toArray()
  const { near, far, fov, top, bottom } = view
  const fallback = {
    pose: [
      ...view.position.toArray(),
      ...new Euler().setFromQuaternion(view.quaternion, 'XYZ').toArray().slice(0, 3),
      1,
      1,
      1,
      1,
    ],
    camera: {
      projection: view.isOrthographicCamera ? 'orthographic' : 'perspective',
      near,
      far,
      fov: fov ?? 46,
      height: view.isOrthographicCamera ? (top - bottom) / view.zoom : 10,
    },
  }
  const data = {
    version: 1,
    items,
    programs: programs.map(({ triggers }) => ({ triggers })),
    keys: keyCodes,
    camera: items.findIndex((item) => item.id === scene.cameraId),
    fallback,
    sun,
    // The sky takes the fog colour, as in Studio.
    environment: {
      ...scene.environment,
      fog: scene.lighting?.fog ?? true,
      fogColor: scene.lighting?.fogColor ?? '#b6cfe2',
      density: scene.lighting?.density ?? 0.003,
    },
    shadows: scene.quality.shadows,
    quality: scene.quality,
  }
  return { data, programs }
}
