import { readAnimator } from './scene-animator.js'

const readers = { animator: readAnimator }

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
