import { blueprintNodes, readBlueprints } from '../scene-blueprints-runtime.js'

const channels = ['position', 'rotation', 'scale']
// The first five run every frame. The rest answer a queued signal.
const events = [
  'start',
  'tick',
  'keyDown',
  'keyUp',
  'keyHeld',
  'onTimer',
  'onEnter',
  'onExit',
  'onEvent',
]
export const firstSignal = 5
const binary = {
  add: '+',
  subtract: '-',
  multiply: '*',
  '>': '>',
  '<': '<',
  '>=': '>=',
  '<=': '<=',
  '==': '==',
  '!=': '!=',
}
const keys = /^(Key[A-Z]|Digit[0-9]|Space|Enter|Escape|Tab|Arrow(Left|Right|Up|Down))$/

// Lower every link to an integer slot. Neither user labels nor IDs become code.
// Value calls stay shared instead of expanding diamonds into exponential source.
export function compile(scene, { keyboard = true } = {}) {
  const graphs = readBlueprints(scene.blueprints)
  const items = [...scene.objects, ...scene.entities]
  const slots = new Map(items.map(({ id }, i) => [id, i]))
  const keyCodes = [],
    variables = [],
    timers = [],
    machines = [],
    states = [],
    signals = []
  function intern(table, name) {
    if (!table.includes(name)) table.push(name)
    return table.indexOf(name)
  }
  const programs = graphs.map(({ nodes }) => {
    const ids = new Map(nodes.map(({ id }, i) => [id, i]))
    const triggers = []
    const steps = nodes.map(({ type, params: p, inputs, next }, i) => {
      const target = p.target ? slots.get(p.target) : -1
      if (keyboard && p.key && !keys.test(p.key))
        throw Error(
          `Key ${p.key} is not portable. Use letters, digits, arrows, Space, Enter, Tab or Escape.`,
        )
      const key = p.key ? intern(keyCodes, p.key) : -1
      const variable = p.variable ? intern(variables, p.variable) : -1
      const timer = p.timer ? intern(timers, p.timer) : -1
      const machine = p.machine ? intern(machines, p.machine) : -1
      const state = p.machine ? intern(states, `${p.machine}:${p.state}`) : -1
      const signal = p.event ? intern(signals, p.event) : -1
      const then = ids.get(next.then) ?? -1
      if (blueprintNodes[type].kind === 'Event') {
        if (then >= 0)
          triggers.push({
            event: events.indexOf(type),
            key,
            pc: then,
            signal: Math.max(timer, state, signal),
          })
        return null
      }
      const index = channels.indexOf(p.field) * 3 + 'xyz'.indexOf(p.axis)
      const args = Object.fromEntries(
        Object.keys(blueprintNodes[type].inputs ?? {}).map((k) => [
          k,
          inputs[k] ? `V(who, ${ids.get(inputs[k])})` : literal(p[k]),
        ]),
      )
      return {
        i,
        type,
        target,
        variable,
        index,
        key,
        timer,
        machine,
        state,
        signal,
        then,
        otherwise: ids.get(next.else) ?? -1,
        args,
        p,
      }
    })
    return { triggers, steps: steps.filter(Boolean) }
  })
  return {
    programs,
    keyCodes,
    bindings: items.map((item) => graphs.findIndex((g) => g.id === item.blueprintId)),
  }
}

function literal(n) {
  return Number.isInteger(n) ? `${n}.0` : String(n)
}

export function emit(programs, platform) {
  const gd = platform === 'godot'
  const cpp = platform === 'unreal'
  const choose = (predicate, yes, no) =>
    gd ? `(${yes} if ${predicate} else ${no})` : `(${predicate} ? ${yes} : ${no})`
  const bool = (test) => choose(test, '1.0', '0.0')
  const math = (name, args) =>
    `${gd ? name : cpp ? 'std::' + name : 'System.Math.' + name[0].toUpperCase() + name.slice(1)}(${args})`
  function expression(step) {
    const { i, type, target, variable, index, key, timer, machine, state, signal } = step
    const { then, otherwise, args, p } = step
    // Studio treats deleted object references as zero reads or no-op writes.
    if (target === undefined) return blueprintNodes[type].kind === 'Value' ? '0.0' : String(then)
    const who = target < 0 ? 'who' : target
    const { a, b, value } = args
    const op = p.operation
    switch (type) {
      case 'number':
        return literal(p.value)
      case 'time':
        return 'Clock'
      case 'delta':
        return 'Delta'
      case 'pressed':
        return bool(`Held(${key})`)
      case 'timerActive':
        return bool(`Armed(who, ${timer})`)
      case 'isState':
        return bool(`InState(who, ${machine}, ${state})`)
      case 'eventValue':
        return 'Payload'
      case 'random':
        return `Draw(who, ${i}, ${p.seed}, ${+(p.stream === 'shared seed')}, ${args.min}, ${args.max})`
      case 'startTimer':
        return `Arm(who, ${timer}, ${args.seconds}, ${+(p.mode === 'repeat')}, ${then})`
      case 'stopTimer':
        return `Disarm(who, ${timer}, ${then})`
      case 'setState':
        return `Shift(who, ${machine}, ${state}, ${then})`
      case 'sendEvent':
        return `Send(${who}, ${signal}, ${value}, ${then})`
      case 'visible':
        return `Read(${who}, 9)`
      case 'getTransform':
        return `Read(${who}, ${index})`
      case 'getVariable':
        return `Variable(who, ${variable})`
      case 'compare':
        return bool(`${a} ${binary[op]} ${b}`)
      case 'math':
        if (op === 'divide' || op === 'modulo') {
          if (b === '0.0') return '0.0'
          const rem = cpp ? `std::fmod(${a}, ${b})` : gd ? `fmod(${a}, ${b})` : `${a} % ${b}`
          return choose(`${b} != 0.0`, op === 'divide' ? `${a} / ${b}` : rem, '0.0')
        }
        return binary[op] ? `${a} ${binary[op]} (${b})` : math(op, `${a}, ${b}`)
      case 'unary':
        if (op === 'not') return bool(`${value} == 0.0`)
        if (op === 'negate') return `-(${value})`
        if (op === 'round') return math('floor', `${value} + 0.5`)
        if (op === 'sqrt') return math('sqrt', math('max', `0.0, ${value}`))
        return math(op, value)
      case 'branch':
        return choose(`${args.condition} != 0.0`, then, otherwise)
      case 'setVariable':
        return `Store(who, ${variable}, ${value}, ${then})`
      case 'toggleVisible':
        return `Write(${who}, 9, 1.0 - Read(${who}, 9), 0, ${then})`
      case 'setVisible':
        return `Write(${who}, 9, ${args.visible}, 0, ${then})`
      case 'setTransform':
      case 'addTransform':
        return `Write(${who}, ${index}, ${value}, ${+(type === 'addTransform')}, ${then})`
      default:
        throw Error(`Cannot compile ${type}`)
    }
  }
  const method = (name, arg, cases) => {
    if (gd)
      return (
        `func ${name}(who: int, pc: int) -> float:\n` +
        (cases.length
          ? `\tmatch ${arg}:\n` + cases.map(([i, v]) => `\t\t${i}: return ${v}\n`).join('')
          : '') +
        '\treturn -1.0\n'
      )
    return (
      `double ${name}(int who, int pc) {\n    switch (${arg}) {\n` +
      cases.map(([i, v]) => `    case ${i}: return ${v};\n`).join('') +
      // Unreal rejects a switch without any case, as in a scene with wind but no graphs.
      '    case -1: default: return -1.0;\n    }\n}\n'
    )
  }
  return [
    ...programs.map(({ steps }, i) =>
      method(
        `Graph${i}`,
        'pc',
        steps.map((step) => [step.i, expression(step)]),
      ),
    ),
    method(
      'Step',
      'Graph(who)',
      programs.map((_, i) => [i, `Graph${i}(who, pc)`]),
    ),
  ].join('\n')
}
