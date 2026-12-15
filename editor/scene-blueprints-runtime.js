// Standalone so the scene player can use the same interpreter without Studio or Three.js.
// Number inputs store their fallback in params and an optional source node ID in inputs.
// Flow outputs store a single destination action ID in next. An empty target means Self.
const key = { key: 'Space' }
const variable = { variable: 'counter' }
const target = { target: '' }
const channel = { ...target, field: ['position', 'rotation', 'scale'], axis: ['x', 'y', 'z'] }

const event = (label, params = {}) => ({ label, kind: 'Event', params, paths: ['then'] })
const value = (label, params = {}, inputs = {}) => ({ label, kind: 'Value', params, inputs })
const action = (label, params, inputs = {}, paths = ['then']) => ({ label, kind: 'Action', params, inputs, paths })

export const blueprintNodes = {
  start: event('Start'),
  tick: event('Tick'),
  keyDown: event('Key pressed', key),
  keyUp: event('Key released', key),
  keyHeld: event('Key held', key),
  number: value('Number', { value: 1 }),
  time: value('Time (s)'),
  delta: value('Delta time (s)'),
  pressed: value('Is key held', key),
  getVariable: value('Get variable', variable),
  getTransform: value('Get transform', channel),
  visible: value('Is visible', target),
  math: value('Math', { operation: ['add', 'subtract', 'multiply', 'divide', 'min', 'max', 'modulo'] }, { a: 0, b: 1 }),
  unary: value('Function', { operation: ['sin', 'cos', 'abs', 'floor', 'round', 'sqrt', 'negate', 'not'] }, { value: 0 }),
  compare: value('Compare', { operation: ['>', '<', '>=', '<=', '==', '!='] }, { a: 0, b: 0 }),
  branch: action('Branch', {}, { condition: 1 }, ['then', 'else']),
  setVariable: action('Set variable', variable, { value: 0 }),
  setTransform: action('Set transform', channel, { value: 0 }),
  addTransform: action('Add to transform', channel, { value: 1 }),
  setVisible: action('Set visible', target, { visible: 1 }),
  toggleVisible: action('Toggle visibility', target),
}

// Keep the portable registry separate until native compilers support these nodes.
const timer = { timer: 'pulse' }
const state = { machine: 'mode', state: 'Idle' }
const signal = { event: 'activate' }
export const studioNodes = {
  ...blueprintNodes,
  onTimer: event('On timer', timer),
  onEnter: event('Enter state', state),
  onExit: event('Exit state', state),
  onEvent: event('Custom event', signal),
  startTimer: action('Start timer', { ...timer, mode: ['once', 'repeat'] }, { seconds: 1 }),
  stopTimer: action('Stop timer', timer),
  setState: action('Set state', state),
  sendEvent: action('Send event', { ...signal, ...target }, { value: 0 }),
  timerActive: value('Timer active', timer),
  isState: value('Is in state', state),
  eventValue: value('Event value'),
  random: value('Seeded random', { seed: 1, stream: ['per object', 'shared seed'] }, { min: 0, max: 1 }),
}

const record = (v) => v && typeof v === 'object' && !Array.isArray(v)
const validId = (v) => typeof v === 'string' && /^[\w-]{1,80}$/.test(v)
const bounded = (v, limit) => Number.isFinite(v) && Math.abs(v) <= limit
function check(ok, reason) {
  if (!ok) throw Error('Blueprint: ' + reason)
}

function fields(obj, allowed) {
  check(record(obj) && Object.keys(obj).every((name) => allowed.includes(name)), 'unexpected fields.')
}

function readParams(spec, params = {}) {
  const defaults = { ...spec.params, ...spec.inputs }
  fields(params, Object.keys(defaults))
  const clean = {}
  for (const [name, def] of Object.entries(defaults)) {
    const v = Object.hasOwn(params, name) ? params[name] : Array.isArray(def) ? def[0] : def
    if (Array.isArray(def)) check(def.includes(v), 'unknown ' + name + '.')
    else if (name === 'seed') check(Number.isInteger(v) && bounded(v, 1e9), 'use an integer seed within ±1 billion.')
    else if (name === 'seconds') check(bounded(v, 1e9) && v > 0, 'timer duration must be positive.')
    else if (typeof def === 'number') check(bounded(v, 1e9), 'invalid number.')
    else if (name === 'target') check(v === '' || validId(v), 'invalid object reference.')
    else if (name === 'key') check(typeof v === 'string' && /^[a-zA-Z][a-zA-Z0-9]{0,31}$/.test(v), 'use a key code such as KeyW or Space.')
    else check(typeof v === 'string' && /^[a-zA-Z_]\w{0,39}$/.test(v), `use a ${name} name like counter or step_2.`)
    clean[name] = v
  }
  return clean
}

function readNode(raw, registry) {
  fields(raw, ['id', 'type', 'x', 'y', 'params', 'inputs', 'next'])
  const { id, type, x = 0, y = 0, inputs = {}, next = {} } = raw
  check(validId(id) && typeof type === 'string' && Object.hasOwn(studioNodes, type), 'invalid node.')
  check(Object.hasOwn(registry, type), `${studioNodes[type].label} requires the Studio runtime.`)
  check(bounded(x, 20000) && bounded(y, 20000), 'invalid node position.')
  const spec = registry[type]
  fields(inputs, Object.keys(spec.inputs ?? {}))
  fields(next, spec.paths ?? [])
  return { id, type, x, y, params: readParams(spec, raw.params), inputs: { ...inputs }, next: { ...next } }
}

function validateLinks(nodes) {
  const index = new Map(nodes.map((node) => [node.id, node]))
  check(index.size === nodes.length, 'duplicate node ID.')
  const visiting = new Set(), visited = new Set()
  function visit(node) {
    if (visited.has(node)) return
    check(!visiting.has(node), 'loops are not allowed. Use Tick and variables instead.')
    visiting.add(node)
    function follow(links, kind) {
      for (const id of Object.values(links)) {
        const dest = index.get(id)
        check(dest && studioNodes[dest.type].kind === kind, 'missing or incompatible connection.')
        visit(dest)
      }
    }
    follow(node.inputs, 'Value')
    follow(node.next, 'Action')
    visiting.delete(node)
    visited.add(node)
  }
  nodes.forEach(visit)
}

export function readStudioBlueprints(value) {
  return readBlueprints(value, studioNodes)
}

export function readBlueprints(value = [], registry = blueprintNodes) {
  check(Array.isArray(value) && value.length <= 128, 'expected up to 128 graphs.')
  const ids = new Set()
  return Array.from(value, (raw) => {
    fields(raw, ['id', 'name', 'nodes'])
    const { id, name, nodes = [] } = raw
    check(validId(id) && !ids.has(id), 'invalid or duplicate graph ID.')
    ids.add(id)
    check(typeof name === 'string' && name.trim() && name.length <= 100, 'enter a name of up to 100 characters.')
    check(Array.isArray(nodes) && nodes.length <= 128, 'expected up to 128 nodes per graph.')
    const clean = Array.from(nodes, (node) => readNode(node, registry))
    validateLinks(clean)
    return { id, name: name.trim(), nodes: clean }
  })
}

function calculate(op, a, b) {
  switch (op) {
    case 'add': return a + b
    case 'subtract': return a - b
    case 'multiply': return a * b
    case 'divide': return b ? a / b : 0
    case 'modulo': return b ? a % b : 0
    case 'min': return Math.min(a, b)
    case 'max': return Math.max(a, b)
    case '>': return +(a > b)
    case '<': return +(a < b)
    case '>=': return +(a >= b)
    case '<=': return +(a <= b)
    case '==': return +(a === b)
    case '!=': return +(a !== b)
    case 'sin': return Math.sin(a)
    case 'cos': return Math.cos(a)
    case 'abs': return Math.abs(a)
    case 'floor': return Math.floor(a)
    case 'round': return Math.round(a)
    case 'sqrt': return Math.sqrt(Math.max(0, a))
    case 'negate': return -a
    case 'not': return +!a
  }
}

function transform(field, v) {
  if (field === 'rotation') return v % (Math.PI * 2)
  if (field === 'scale') return Math.max(.01, Math.min(100, v))
  return Math.max(-16384, Math.min(16384, v))
}

// Independent streams: other instances and unrelated nodes cannot alter the sequence.
function sample(instance, node) {
  const streams = instance.streams ??= new Map()
  let seed = streams.get(node.id)
  if (seed === undefined) {
    seed = node.params.seed
    if (node.params.stream === 'per object') {
      for (const char of instance.self.id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619)
    }
  }
  // Mulberry32
  let n = (seed + 0x6d2b79f5) | 0
  streams.set(node.id, n)
  n = Math.imul(n ^ (n >>> 15), n | 1)
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296
}

// The caller owns the Play clone. Only its transforms and hidden flags are writable.
export function createRuntime(scene, inputTarget = globalThis.window) {
  const programs = new Map()
  const keys = new Set()
  for (const graph of readStudioBlueprints(scene.blueprints)) {
    const events = graph.nodes.filter((node) => studioNodes[node.type].kind === 'Event' && node.next.then)
    const handlers = new Map()
    for (const { type, params: p, next } of events) {
      if (!type.startsWith('on')) continue
      const name = type + ':' + (p.timer ?? p.event ?? `${p.machine}:${p.state}`)
      if (!handlers.has(name)) handlers.set(name, [])
      handlers.get(name).push(next.then)
    }
    for (const node of graph.nodes) if (node.params.key) keys.add(node.params.key)
    if (events.length) programs.set(graph.id, {
      start: events.filter((node) => node.type === 'start'),
      update: events.filter((node) => node.type !== 'start' && !node.type.startsWith('on')),
      handlers,
      nodes: new Map(graph.nodes.map((node) => [node.id, node])),
    })
  }
  const objects = new Map(), instances = new Map(), writable = new WeakSet()
  for (const object of [...(scene.objects ?? []), ...(scene.entities ?? [])]) {
    objects.set(object.id, object)
    const program = programs.get(object.blueprintId)
    if (program) instances.set(object.id, { ...program, self: object, variables: new Map() })
  }

  const held = new Set(), pressed = new Set(), released = new Set()
  function down(e) {
    if (e.repeat || !keys.has(e.code) || held.has(e.code) || e.target?.closest?.('input, textarea, select, [contenteditable]')) return
    held.add(e.code)
    pressed.add(e.code)
  }
  function up(e) {
    if (held.delete(e.code)) released.add(e.code)
  }
  function clear() {
    held.clear()
    pressed.clear()
    released.clear()
  }
  const listeners = [['keydown', down], ['keyup', up], ['blur', clear]]
  if (keys.size) for (const [type, fn] of listeners) inputTarget?.addEventListener(type, fn)

  let first = true, disposed = false, budget, time, delta
  const keyEvents = { keyDown: pressed, keyUp: released, keyHeld: held }
  const cache = new Map()
  const queue = []
  let payload = 0
  function enqueue(instance, name, value = 0) {
    const handlers = instance?.handlers.get(name)
    if (handlers && budget > 0) queue.push({ instance, handlers, value })
  }
  // Finish the sending chain before running handlers. Cyclic sends spend the
  // same frame budget as ordinary actions, without growing the JS call stack.
  function flush() {
    for (let i = 0; i < queue.length && budget > 0; i++) {
      const { instance, handlers, value } = queue[i]
      payload = value
      for (const id of handlers) {
        if (budget <= 0) break
        execute(instance, id)
      }
    }
    queue.length = 0
    payload = 0
  }
  const resolve = (self, params) => params.target ? objects.get(params.target) : self
  function input(instance, node, name) {
    const id = node.inputs[name]
    if (!id) return node.params[name]
    if (cache.has(id)) return cache.get(id)
    if (--budget < 0) return 0
    const source = instance.nodes.get(id)
    const p = source.params
    let result
    switch (source.type) {
      case 'number': result = p.value; break
      case 'time': result = time; break
      case 'delta': result = delta; break
      case 'pressed': result = +held.has(p.key); break
      case 'timerActive': result = instance.timers?.has(p.timer) ? 1 : 0; break
      case 'isState': result = +(instance.states?.get(p.machine) === p.state); break
      case 'eventValue': result = payload; break
      case 'random': {
        const lo = input(instance, source, 'min'), hi = input(instance, source, 'max')
        result = lo + sample(instance, source) * (hi - lo)
        break
      }
      case 'getVariable': result = instance.variables.get(p.variable) ?? 0; break
      case 'getTransform': result = resolve(instance.self, p)?.[p.field]['xyz'.indexOf(p.axis)] ?? 0; break
      case 'visible': {
        const target = resolve(instance.self, p)
        result = target && !target.hidden ? 1 : 0
        break
      }
      case 'unary': result = calculate(p.operation, input(instance, source, 'value')); break
      case 'math':
      case 'compare': result = calculate(p.operation, input(instance, source, 'a'), input(instance, source, 'b')); break
    }
    if (!bounded(result, 1e9)) result = 0
    cache.set(id, result)
    return result
  }

  function execute(instance, id) {
    while (id && --budget >= 0) {
      const node = instance.nodes.get(id)
      const p = node.params
      const target = resolve(instance.self, p)
      // Memoize shared subgraphs only within one action. Later actions see its writes.
      cache.clear()
      if (node.type === 'branch') {
        id = input(instance, node, 'condition') ? node.next.then : node.next.else
        continue
      }
      if (node.type === 'startTimer') {
        const duration = input(instance, node, 'seconds')
        if (budget < 0) return
        if (duration > 0) {
          instance.timers ??= new Map()
          instance.timers.set(p.timer, { duration, remaining: duration, repeat: p.mode === 'repeat' })
        } else instance.timers?.delete(p.timer)
      } else if (node.type === 'stopTimer') {
        instance.timers?.delete(p.timer)
      } else if (node.type === 'setState') {
        instance.states ??= new Map()
        const previous = instance.states.get(p.machine)
        if (previous !== p.state) {
          instance.states.set(p.machine, p.state)
          if (previous) enqueue(instance, `onExit:${p.machine}:${previous}`)
          enqueue(instance, `onEnter:${p.machine}:${p.state}`)
        }
      } else if (node.type === 'sendEvent') {
        if (target) enqueue(instances.get(target.id), 'onEvent:' + p.event, input(instance, node, 'value'))
      } else if (node.type === 'toggleVisible') {
        if (target) target.hidden = !target.hidden
      } else {
        const v = input(instance, node, node.type === 'setVisible' ? 'visible' : 'value')
        if (budget < 0) return
        if (node.type === 'setVariable') instance.variables.set(p.variable, v)
        else if (target && node.type === 'setVisible') target.hidden = !v
        else if (target && (node.type === 'addTransform' || node.type === 'setTransform')) {
          // Scene Duplicate shares rotation and scale arrays. structuredClone
          // preserves those aliases, so give each animated channel its own copy.
          if (!writable.has(target[p.field])) {
            target[p.field] = [...target[p.field]]
            writable.add(target[p.field])
          }
          const axis = 'xyz'.indexOf(p.axis)
          const previous = node.type === 'addTransform' ? target[p.field][axis] : 0
          target[p.field][axis] = transform(p.field, previous + v)
        }
      }
      id = node.next.then
    }
  }

  function advanceTimers() {
    for (const instance of instances.values()) {
      if (!instance.timers) continue
      for (const [name, timer] of instance.timers) {
        if (--budget < 0) return
        timer.remaining -= delta
        if (timer.remaining > 1e-12 || delta <= 0) continue
        // Coalesce missed intervals into one trigger, retaining the next deadline.
        if (timer.repeat) {
          timer.remaining = timer.duration + Math.min(0, timer.remaining) % timer.duration
          if (timer.remaining < 1e-12) timer.remaining = timer.duration
        } else instance.timers.delete(name)
        enqueue(instance, 'onTimer:' + name)
      }
    }
    flush()
  }

  function dispatch(phase) {
    for (const instance of instances.values()) {
      for (const event of instance[phase]) {
        if (--budget < 0) return
        if (event.type === 'start' || event.type === 'tick' || keyEvents[event.type].has(event.params.key)) {
          execute(instance, event.next.then)
          if (queue.length) flush()
        }
      }
    }
  }

  return {
    tick(seconds, deltaSeconds) {
      if (disposed) return
      time = seconds
      delta = deltaSeconds
      // One shared work limit, including event dispatch and expression evaluation.
      budget = 200000
      if (first) dispatch('start')
      advanceTimers()
      dispatch('update')
      first = false
      pressed.clear()
      released.clear()
    },
    dispose() {
      disposed = true
      clear()
      if (keys.size) for (const [type, fn] of listeners) inputTarget?.removeEventListener(type, fn)
    },
  }
}
