import test from 'node:test'
import assert from 'node:assert/strict'
import { blueprintCommand, createRuntime, readBlueprints, starterBlueprint } from '../editor/scene-blueprints.js'
import * as standalone from '../editor/scene-blueprints-runtime.js'

const graph = (nodes) => ({ id: 'graph', name: 'Example', nodes })
const object = (id) => ({ id, blueprintId: 'graph', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] })
const event = (type, then) => ({ id: type, type, next: { then } })

test('Blueprint entry imports without DOM, normalizes missing fields and round-trips disconnected drafts', () => {
  assert.equal(createRuntime, standalone.createRuntime)
  assert.equal(readBlueprints, standalone.readBlueprints)
  assert.deepEqual(readBlueprints(), [])
  const input = [graph([event('start', 'set'), { id: 'set', type: 'setTransform' }, { id: 'n', type: 'number' }])]
  const clean = readBlueprints(input)
  assert.deepEqual(clean[0].nodes[1], {
    id: 'set', type: 'setTransform', x: 0, y: 0,
    params: { target: '', field: 'position', axis: 'x', value: 0 }, inputs: {}, next: {},
  })
  assert.deepEqual(readBlueprints(JSON.parse(JSON.stringify(clean))), clean)
  input[0].nodes[0].next.then = 'changed'
  assert.equal(clean[0].nodes[0].next.then, 'set')
})

test('Blueprint validation rejects malformed records, unsafe fields, bad references and cycles', () => {
  const n = { id: 'n', type: 'number' }
  const start = event('start', 'n')
  for (const bad of [
    null, {}, Array(1), [null], [graph(null)], [graph([]), graph([])], [graph(Array(2))],
    [{ ...graph([]), name: '  ' }], [{ ...graph([]), id: 'bad.id' }],
    [graph(Array.from({ length: 129 }, (_, i) => ({ ...n, id: String(i) })))],
    [graph([n, n])], [graph([start])], [graph([start, n])],
    [graph([event('tick', 'tick')])],
    [graph([{ id: 'a', type: 'math', inputs: { b: 'b' } }, { id: 'b', type: 'math', inputs: { a: 'a' } }])],
    [graph([{ id: 'a', type: 'branch', next: { else: 'b' } }, { id: 'b', type: 'setVariable', next: { then: 'a' } }])],
    [graph([{ id: 'a', type: 'setVariable', inputs: { value: 'a' } }])],
  ]) assert.throws(() => readBlueprints(bad), /Blueprint/)
  for (const patch of [
    { type: 'constructor' }, { type: '__proto__' }, { type: 'script' }, { x: NaN }, { y: 20001 },
    { params: null }, { params: { value: Infinity } }, { params: { value: '1' } }, { code: 'anything' },
    { params: JSON.parse('{"__proto__":{"value":1}}') }, { inputs: { value: 'n' } }, { next: { then: 'n' } },
    { type: 'keyDown', params: { key: 'Key W' } }, { type: 'getVariable', params: { variable: 'obj.x' } },
    { type: 'getTransform', params: { field: 'name' } }, { type: 'setTransform', params: { axis: 'w' } },
    { type: 'math', params: { operation: 'unknown' } }, { type: 'visible', params: { target: 1 } },
  ]) assert.throws(() => readBlueprints([graph([{ ...n, ...patch }])]), /Blueprint/)
})

test('One command adds an asset and attaches mixed selections, detach removes blueprintId', () => {
  const a = object('a'), b = object('b')
  const scene = { objects: [a], entities: [b], blueprints: [graph([])] }
  const graphs = [...scene.blueprints, starterBlueprint('spin', 'Spin')]
  const command = blueprintCommand(scene, graphs, [a, b], 'spin')
  assert.equal(command.settings.blueprints[0], scene.blueprints)
  assert.deepEqual(command.settings.blueprints[1], graphs)
  assert.deepEqual(command.objects, [[a, { ...a, blueprintId: 'spin' }]])
  assert.deepEqual(command.entities, [[b, { ...b, blueprintId: 'spin' }]])
  const detach = blueprintCommand(scene, scene.blueprints, [b])
  assert.deepEqual(Object.keys(detach), ['entities'])
  assert.equal('blueprintId' in detach.entities[0][1], false)
  assert.equal(b.blueprintId, 'graph')
})

test('Spin template drives both objects and tree entities in the Play clone at one radian per second', () => {
  const scene = { objects: [object('one')], entities: [object('two')], blueprints: [starterBlueprint('graph', 'Spin')] }
  scene.entities.push({ ...scene.entities[0], id: 'copy', blueprintId: undefined })
  const clone = structuredClone(scene)
  const runtime = createRuntime(clone)
  runtime.tick(.25, .25)
  runtime.tick(.75, .5)
  assert.deepEqual(clone.objects[0].rotation, [0, .75, 0])
  assert.deepEqual(clone.entities[0].rotation, [0, .75, 0])
  assert.deepEqual(clone.entities[1].rotation, [0, 0, 0])
  assert.deepEqual(scene.objects[0].rotation, [0, 0, 0])
  assert.deepEqual(clone.blueprints, scene.blueprints)
  runtime.dispose()
  runtime.tick(1, .25)
  assert.equal(clone.entities[0].rotation[1], .75)
})

test('Start then Tick uses per-instance variables, reads current writes, branches and resolves targets', () => {
  const owner = object('a'), other = object('b'), target = object('target')
  other.position[0] = 4
  delete target.blueprintId
  const nodes = [
    event('tick', 'increment'), event('start', 'init'),
    { id: 'x', type: 'getTransform' },
    { id: 'init', type: 'setVariable', inputs: { value: 'x' } },
    { id: 'old', type: 'getVariable' },
    { id: 'sum', type: 'math', inputs: { a: 'old' } },
    { id: 'increment', type: 'setVariable', inputs: { value: 'sum' }, next: { then: 'write' } },
    { id: 'write', type: 'setTransform', params: { axis: 'z' }, inputs: { value: 'old' }, next: { then: 'if' } },
    { id: 'compare', type: 'compare', inputs: { a: 'old' }, params: { b: 3 } },
    { id: 'if', type: 'branch', inputs: { condition: 'compare' }, next: { then: 'toggle', else: 'hide' } },
    { id: 'toggle', type: 'toggleVisible', params: { target: 'target' } },
    { id: 'hide', type: 'setVisible', params: { visible: 0 } },
  ]
  const runtime = createRuntime({ objects: [owner, other], entities: [target], blueprints: [graph(nodes)] })
  runtime.tick(1, .1)
  assert.deepEqual(owner.position, [0, 0, 1])
  assert.deepEqual(other.position, [4, 0, 5])
  assert.equal(owner.hidden, true)
  assert.equal(other.hidden, undefined)
  assert.equal(target.hidden, true)
  runtime.tick(2, .1)
  assert.equal(owner.position[2], 2)
  assert.equal(other.position[2], 6)
  assert.equal(target.hidden, false)
})

test('Key events are sampled once per frame, ignore repeats, clear on blur and detach on disposal', () => {
  const input = new EventTarget()
  const send = (type, repeat = false) => input.dispatchEvent(Object.assign(new Event(type), { code: 'Space', repeat }))
  const owner = object('a')
  const nodes = [
    event('keyDown', 'show'), event('keyUp', 'release'), event('keyHeld', 'move'),
    { id: 'show', type: 'toggleVisible' },
    { id: 'release', type: 'addTransform', params: { axis: 'y' } },
    { id: 'move', type: 'addTransform', inputs: { value: 'held' } },
    { id: 'held', type: 'pressed' },
  ]
  const runtime = createRuntime({ objects: [owner], blueprints: [graph(nodes)] }, input)
  send('keydown')
  runtime.tick(1, .01)
  assert.equal(owner.hidden, true)
  send('keydown', true)
  runtime.tick(2, .01)
  assert.equal(owner.hidden, true)
  assert.deepEqual(owner.position, [2, 0, 0])
  send('keyup')
  runtime.tick(3, .01)
  runtime.tick(4, .01)
  assert.deepEqual(owner.position, [2, 1, 0])
  send('keydown')
  send('blur')
  runtime.tick(5, .01)
  assert.equal(owner.hidden, true)
  assert.deepEqual(owner.position, [2, 1, 0])
  runtime.dispose()
  send('keydown')
  runtime.tick(6, .01)
  assert.equal(owner.hidden, true)
})

test('Shared expression DAG runs in bounded time and missing object references are inert', () => {
  const owner = object('a')
  const nodes = [
    event('tick', 'missing'),
    { id: 'missing', type: 'toggleVisible', params: { target: 'gone' }, next: { then: 'scale' } },
    { id: 'scale', type: 'setTransform', params: { field: 'scale' }, inputs: { value: 'n100' }, next: { then: 'write' } },
    { id: 'n0', type: 'time' },
    { id: 'divide', type: 'math', params: { operation: 'divide', a: 4, b: 0 } },
    { id: 'write', type: 'setTransform', inputs: { value: 'divide' } },
  ]
  for (let i = 1; i <= 100; i++) {
    const previous = 'n' + (i - 1)
    nodes.push({ id: 'n' + i, type: 'math', params: { operation: 'max' }, inputs: { a: previous, b: previous } })
  }
  const runtime = createRuntime({ objects: [owner], blueprints: [graph(nodes)] })
  runtime.tick(120, .1)
  assert.equal(owner.hidden, undefined)
  assert.deepEqual(owner.scale, [100, 1, 1])
  assert.deepEqual(owner.position, [0, 0, 0])
})
