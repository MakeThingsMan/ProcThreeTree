import {
  shaderStages,
  shaderGraph,
  shaderNodes,
  mapSizes,
  socketTypes,
  nodeLimit,
} from '../../src/shader/schema.js'
import { shaderPresets } from '../../src/shader/presets.js'
import { shaderGLSL } from '../../src/shader/compiler.js'

const preset = { type: 'string', enum: Object.keys(shaderPresets) }
const graph = {
  type: 'object',
  description:
    'Version 1 graph with name and leaf, bark, vertex arrays. Each node has id, type, inputs (port to node ID) and params. Omitted stages pass through.',
}
const node = { type: 'string', maxLength: 32 }
export function shaderTools(get, set) {
  return [
    {
      name: 'treegen_shader',
      readOnly: true,
      description:
        'Read the active shader or inspect a preset. Validate a graph without changing the model. Request catalog for ports and ranges or glsl for generated shader source.',
      properties: { preset, graph, catalog: { type: 'boolean' }, glsl: { type: 'boolean' } },
      run: (args) => {
        if (args.preset && args.graph) throw Error('Use preset or graph')
        const { shader, draft } = get()
        const result = shaderGraph(args.graph ?? args.preset ?? shader ?? { version: 1 })
        return {
          draft,
          active: !!shader,
          graph: result,
          presets: preset.enum,
          ...(args.catalog && {
            nodes: shaderNodes,
            nodeLimit,
            stages: shaderStages,
            output: { leaf: true, bark: true, vertex: true, unlit: false, leafSize: 0, barkSize: 0 },
            mapSizes: [0, ...mapSizes],
            shared:
              'Use stage:id for constants or independent math and colour nodes from another branch. 0 inherits the model texture size.',
            shapeInputs:
              'Use height and constants only. Bark has no opacity input. Tint is linear. Surface colours are sRGB.',
          }),
          ...(args.glsl && { glsl: shaderGLSL(result) }),
        }
      },
    },
    {
      name: 'treegen_set_shader',
      description:
        'Apply a preset, replace a complete shader graph, patch output settings, update one node or clear the shader. When the Shader graph window is open, updates its draft. A node patch takes stage, node and params or inputs. Null disconnects a socket.',
      properties: {
        preset,
        graph,
        output: {
          type: 'object',
          description:
            'Patch leaf, bark, vertex or unlit switches and leafSize or barkSize. Zero inherits the model resolution.',
        },
        clear: { type: 'boolean' },
        stage: { type: 'string', enum: shaderStages },
        node,
        params: { type: 'object', description: 'Node parameters such as {steps: 4}.' },
        inputs: {
          type: 'object',
          description: 'Source IDs keyed by input name, or null to disconnect.',
        },
      },
      run: async (args, opts) => {
        const { preset, graph, stage, node, params, inputs, clear, output } = args
        const patch =
          stage !== undefined || node !== undefined || params !== undefined || inputs !== undefined
        if ([preset, graph, clear, patch, output].filter(Boolean).length !== 1)
          throw Error('Specify exactly one of preset, graph, output, node edit or clear')
        let next = preset ?? graph
        if (output) {
          if (!Object.keys(output).length) throw Error('Specify at least one output property')
          const current = get().shader
          next = { ...current, version: 1, output: { ...current?.output, ...output } }
        }
        if (patch) {
          if (!stage || !node || !Object.keys({ ...params, ...inputs }).length)
            throw Error('Specify stage, node and at least one change')
          const current = get().shader
          if (!current) throw Error('Apply a graph first')
          next = shaderGraph(current)
          const row = next[stage].find((n) => n.id === node)
          if (!row) throw Error('Unknown node ' + node)
          row.params = { ...row.params, ...params }
          for (const [key, ref] of Object.entries(inputs ?? {})) {
            if (!Object.hasOwn(socketTypes(row.type, stage), key)) throw Error('Unknown input ' + key)
            if (ref === null) delete row.inputs[key]
            else row.inputs[key] = ref
          }
        }
        const value = clear ? null : shaderGraph(next)
        await set(value, opts)
        const state = get()
        return { draft: state.draft, graph: state.shader ?? null, active: !!state.shader }
      },
    },
  ]
}
