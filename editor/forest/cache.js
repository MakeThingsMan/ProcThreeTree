import Planner from './planner.js?worker&inline'
import { Group } from 'three'
import { planForest } from '../../src/forest/plan.js'
import { bakeImpostor } from '../../src/impostor.js'
import { forestAtlasOptions, bakePlant } from '../../src/forest/render.js'
import ForestWorker from './worker.js?worker&inline'
import { createForestModel } from '../../src/forest/model.js'
import { ThreeJSTreeGen } from '../../src/tree.js'
import { hydrate, parts } from '../parts.js'
import { bakeKey } from '../scene-lod-bake.js'
import { bakeLevels } from '../../src/forest/orbit.js'

export async function bakeTreeLevels(inputs, quality, progress, signal) {
  const unique = new Map(inputs.map((input) => [bakeKey(input, quality), input]))
  const bakes = {}
  const options = { ...quality, bake: true, lod: { ...quality.lod, bakes: undefined } }
  let worker
  try {
    try {
      worker = new ForestWorker()
    } catch {
      /* Local file without workers. */
    }
    let done = 0
    for (const [key, input] of unique) {
      signal.throwIfAborted()
      progress(++done, unique.size)
      let result
      if (worker) {
        result = await new Promise((resolve, reject) => {
          const cancel = () => reject(signal.reason)
          signal.addEventListener('abort', cancel, { once: true })
          worker.onmessage = ({ data }) => {
            signal.removeEventListener('abort', cancel)
            if (data.error) reject(Error(data.error))
            else resolve(data.result)
          }
          worker.onerror = (event) => reject(Error(event.message))
          worker.postMessage({ input, options })
        })
      } else {
        await new Promise(requestAnimationFrame)
        signal.throwIfAborted()
        result = bakeLevels(input, options)
      }
      if (result) bakes[key] = result
    }
    return bakes
  } finally {
    worker?.terminate()
  }
}

function unpack(data) {
  const prepared = {}
  for (const part of parts) prepared[part] = hydrate(part, data.recipe, data[part])
  const tree = new ThreeJSTreeGen(data.recipe, prepared)
  tree.orbitErrors = data.orbitErrors
  tree.reductions = data.reductions?.map((raw) => {
    const { wood, foliage, bounds, leaves } = hydrate('geometry', data.recipe, raw)
    const level = new Group()
    level.name = tree.name
    level.recipe = tree.recipe
    level.bounds = bounds
    level.stats = { leaves, triangles: (wood.index.count + foliage.index.count) / 3 }
    for (const [i, source] of tree.children.entries()) {
      const mesh = source.clone(false)
      mesh.geometry = i ? foliage : wood
      mesh.customDepthMaterial = source.customDepthMaterial
      mesh.customDistanceMaterial = source.customDistanceMaterial
      level.add(mesh)
    }
    level.dispose = () => {
      wood.dispose()
      foliage.dispose()
    }
    return level
  })
  return tree
}

// Grow one model at a time to bound peak memory. A superseded build can
// finish its current model, but never queues the rest of its palette.
export function modelCache() {
  let worker,
    local = false,
    revision = 0,
    pending = Promise.resolve()
  const cache = new Map()
  const atlases = new Map()
  const cards = new Map()
  let stopPlanning
  function plan(tags, options) {
    if (options.count <= 4096 || local) return planForest(tags, options)
    return new Promise((resolve, reject) => {
      let worker
      function finish() {
        worker?.terminate()
        stopPlanning = null
      }
      function fallback() {
        finish()
        try {
          resolve(planForest(tags, options))
        } catch (error) {
          reject(error)
        }
      }
      try {
        worker = new Planner()
        stopPlanning = () => {
          finish()
          resolve(null)
        }
        worker.onerror = (e) => {
          e.preventDefault()
          fallback()
        }
        worker.onmessage = ({ data }) => {
          finish()
          if (data.error) reject(Error(data.error))
          else resolve(data.plan)
        }
        worker.postMessage({ tags, options })
      } catch {
        fallback()
      }
    })
  }
  async function bake(renderer, models, progress, options = forestAtlasOptions, cardModels) {
    const id = revision,
      result = []
    for (const [index, tree] of models.entries()) {
      if (!tree) continue
      const card = cardModels?.[index]
      if (!card && (tree.recipe.planes || !options)) continue
      const store = card ? cards : atlases
      if (!store.has(tree)) {
        progress(index + 1, models.length)
        // Small plant atlases need only nine views; yield between pairs.
        if (!card || index % 2 === 0) await new Promise(requestAnimationFrame)
        if (id !== revision) return
        store.set(tree, card ? bakePlant(renderer, tree) : bakeImpostor(renderer, tree, options))
      }
      result[index] = store.get(tree)
    }
    return result
  }
  function generate(input, options) {
    return new Promise((resolve, reject) => {
      function fallback() {
        local = true
        worker?.terminate()
        setTimeout(() => {
          try {
            resolve(createForestModel(input, options))
          } catch (error) {
            reject(error)
          }
        }, 0)
      }
      if (local) return fallback()
      try {
        worker ??= new ForestWorker()
        worker.onmessage = ({ data }) => {
          try {
            if (data.error) throw Error(data.error)
            resolve(unpack(data))
          } catch (error) {
            reject(error)
          }
        }
        worker.onerror = (event) => {
          event.preventDefault()
          fallback()
        }
        worker.postMessage({ input, options })
      } catch {
        fallback()
      }
    })
  }
  function trim(keep) {
    for (const [key, tree] of cache)
      if (!keep.has(tree)) {
        atlases.get(tree)?.dispose()
        atlases.delete(tree)
        cards.get(tree)?.dispose()
        cards.delete(tree)
        tree.dispose()
        cache.delete(key)
      }
  }
  return {
    plan,
    bake,
    cancel() {
      stopPlanning?.()
      revision++
    },
    load(plan, options, progress, cardModels) {
      const id = ++revision
      // Backyard shaders use the site day, not the plant's timing cohort.
      const { bed, look, phenology } = plan.config ?? {}
      const lighting = bed === 'backyard' && phenology ? [look, phenology.day] : null
      async function run() {
        const models = []
        const indices = new Set(plan.instances.map((p) => p.model))
        let i = 0
        for (const index of indices) {
          if (revision !== id) return
          const model = plan.models[index]
          const input = cardModels?.[index] ? { ...model, detail: 'closeup' } : model
          const settings = typeof options === 'function' ? options(input) : options
          const key = JSON.stringify([input, settings, lighting])
          progress(++i, indices.size)
          if (!cache.has(key)) cache.set(key, await generate(input, settings))
          models[index] = cache.get(key)
        }
        if (id === revision) return models
      }
      pending = pending.then(run, run)
      return pending
    },
    retain(models) {
      trim(new Set(models))
    },
    dispose() {
      stopPlanning?.()
      revision++
      worker?.terminate()
      trim(new Set())
    },
  }
}
