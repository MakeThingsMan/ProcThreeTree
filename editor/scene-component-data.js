import { readAnimator } from './scene-animator.js'

const readers = { animator: readAnimator }

export function sceneAnimations(json) {
  if (!json.animations?.length) return []
  const nodes = new Set(json.scenes[json.scene ?? 0].nodes)
  for (const index of nodes) for (const child of json.nodes[index].children ?? []) nodes.add(child)
  return json.animations.flatMap((clip, sourceIndex) => {
    const channels = clip.channels.filter(({ target }) => nodes.has(target.node))
    return channels.length ? [{ ...clip, channels, sourceIndex }] : []
  })
}

// Read only the GLB JSON chunk, once per referenced model, without decoding its meshes.
export function modelMetadata({ data }) {
  let clipCount
  return {
    get clipCount() {
      if (clipCount === undefined) {
        const header = Uint8Array.from(atob(data.slice(0, 28)), (c) => c.charCodeAt(0))
        const end = 20 + new DataView(header.buffer).getUint32(12, true)
        if (end > data.length * 0.75) throw Error('Invalid GLB header.')
        const chunk = atob(data.slice(0, Math.ceil(end / 3) * 4)).slice(20, end)
        const json = new TextDecoder().decode(Uint8Array.from(chunk, (c) => c.charCodeAt(0)))
        clipCount = sceneAnimations(JSON.parse(json)).length
      }
      return clipCount
    },
  }
}

export function readComponents({ components }, model) {
  if (components === undefined) return {}
  if (!components || typeof components !== 'object' || Array.isArray(components))
    throw Error('Invalid components.')
  const entries = Object.entries(components).map(([key, value]) => {
    if (!Object.hasOwn(readers, key)) throw Error('Unknown component: ' + key)
    return [key, readers[key](value, model)]
  })
  return entries.length ? { components: Object.fromEntries(entries) } : {}
}
