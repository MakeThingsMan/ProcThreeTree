// A scene that uses every timer, state, event and random node, with the frames to play.
// Each engine must reproduce Studio's poses for the same frames.
import { newScene } from '../editor/scene-document.js'
import { createRuntime, starterBlueprint } from '../editor/scene-blueprints.js'

const on = (id, type, then, params = {}) => ({ id, type, params, next: { then } })
const act = (id, type, params = {}, inputs = {}, then) => ({
  id,
  type,
  params,
  inputs,
  ...(then && { next: { then } }),
})

export function logicScene() {
  const scene = newScene()
  const object = (id, blueprintId, x = 0) => ({
    id,
    name: id,
    kind: 'empty',
    blueprintId,
    position: [x, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
  })
  scene.blueprints = [
    ...['Timed switch', 'Blink light', 'Random turn'].map((name, i) =>
      starterBlueprint('t' + i, name, name),
    ),
    {
      id: 'dice',
      name: 'Two draws, a nested range and both stream modes',
      nodes: [
        on('tick', 'tick', 'x'),
        act('x', 'setTransform', { axis: 'x' }, { value: 'own' }, 'y'),
        act('y', 'setTransform', { axis: 'y' }, { value: 'same' }, 'z'),
        act('z', 'setTransform', { axis: 'z' }, { value: 'nested' }),
        act('own', 'random', { seed: -987654321, min: -5, max: 5 }),
        act('same', 'random', { seed: 7, stream: 'shared seed', max: 100 }),
        act('nested', 'random', { seed: 1000000000, min: 0 }, { max: 'same' }),
      ],
    },
    {
      id: 'machine',
      name: 'Timers drive states, exits run before enters',
      nodes: [
        on('start', 'start', 'idle'),
        act('idle', 'setState', {}, {}, 'arm'),
        act('arm', 'startTimer', { timer: 'fast', mode: 'repeat', seconds: 0.07 }, {}, 'slow'),
        act('slow', 'startTimer', { timer: 'slow', seconds: 0.9 }),
        on('fast', 'onTimer', 'count', { timer: 'fast' }),
        act('count', 'addTransform', { axis: 'x', value: 1 }, {}, 'flip'),
        { ...act('flip', 'branch', {}, { condition: 'isIdle' }), next: { then: 'busy', else: 'back' } },
        act('isIdle', 'isState'),
        act('busy', 'setState', { state: 'Busy' }, {}, 'again'),
        act('again', 'setState', { state: 'Busy' }),
        act('back', 'setState'),
        on('leave', 'onExit', 'mul'),
        act('mul', 'setTransform', { axis: 'y' }, { value: 'twice' }),
        act('twice', 'math', { operation: 'multiply', b: 2 }, { a: 'y' }),
        act('y', 'getTransform', { axis: 'y' }),
        on('enter', 'onEnter', 'plus', { state: 'Busy' }),
        act('plus', 'addTransform', { axis: 'y', value: 0.25 }),
        on('late', 'onTimer', 'stop', { timer: 'slow' }),
        act('stop', 'stopTimer', { timer: 'fast' }, {}, 'restart'),
        act('restart', 'startTimer', { timer: 'fast', mode: 'repeat' }, { seconds: 'wait' }, 'cancel'),
        act('wait', 'random', { seed: 3, min: 0.02, max: 0.2 }),
        act('cancel', 'startTimer', { timer: 'slow' }, { seconds: 'negative' }),
        act('negative', 'number', { value: -1 }),
        on('show', 'tick', 'active'),
        act('active', 'setTransform', { axis: 'z' }, { value: 'armed' }),
        act('armed', 'timerActive', { timer: 'slow' }),
      ],
    },
    {
      id: 'sender',
      name: 'Send to others, to a deleted object and to one without a graph',
      nodes: [
        on('start', 'start', 'arm'),
        act('arm', 'startTimer', { mode: 'repeat', seconds: 0.11 }),
        on('pulse', 'onTimer', 'a'),
        act('a', 'sendEvent', { target: 'echo' }, { value: 'time' }, 'gone'),
        act('time', 'time'),
        act('gone', 'sendEvent', { target: 'deleted' }, {}, 'plain'),
        act('plain', 'sendEvent', { target: 'still' }, {}, 'b'),
        act('b', 'sendEvent', { target: 'echo', event: 'other', value: -2 }),
        // The payload is only set inside a handler.
        on('tick', 'tick', 'zero'),
        act('zero', 'setTransform', { axis: 'x' }, { value: 'none' }),
        act('none', 'eventValue'),
      ],
    },
    {
      id: 'echo',
      name: 'Two handlers for one event, and a forwarded payload',
      nodes: [
        on('first', 'onEvent', 'set'),
        act('set', 'setTransform', { axis: 'x' }, { value: 'got' }, 'forward'),
        act('got', 'eventValue'),
        act('forward', 'sendEvent', { event: 'copy' }, { value: 'got' }),
        on('second', 'onEvent', 'add'),
        act('add', 'addTransform', { axis: 'y', value: 1 }),
        on('copy', 'onEvent', 'z', { event: 'copy' }),
        act('z', 'setTransform', { axis: 'z' }, { value: 'got' }),
        on('other', 'onEvent', 'sub', { event: 'other' }),
        act('sub', 'addTransform', { axis: 'y' }, { value: 'got' }),
      ],
    },
    {
      id: 'loop',
      name: 'Endless events stop at the frame limit',
      nodes: [
        on('start', 'start', 'send'),
        on('again', 'onEvent', 'send'),
        act('send', 'sendEvent'),
        on('tick', 'tick', 'move'),
        act('move', 'addTransform', { axis: 'x' }),
      ],
    },
  ]
  scene.objects = [
    object('switch', 't0'),
    object('blink', 't1'),
    object('turn-a', 't2'),
    object('turn-b', 't2'),
    object('dice_1', 'dice'),
    object('dice_2', 'dice'),
    object('machine', 'machine'),
    object('sender', 'sender'),
    object('echo', 'echo', 3),
    object('still', undefined, 9),
    object('loop', 'loop'),
  ]
  return scene
}

// Uneven steps, a pause and a long frame. Space is tapped on the listed frames.
export const frames = Array.from({ length: 120 }, (_, i) => ({
  dt: i === 30 ? 0 : i === 31 ? 0.1 : 0.011 + 0.013 * (i % 4),
  space: [4, 5, 40, 90].includes(i),
}))

export function studioPoses(scene = logicScene(), keyboard = true) {
  scene = structuredClone(scene)
  const input = new EventTarget()
  const runtime = createRuntime(scene, input)
  let clock = 0
  return frames.map(({ dt, space }) => {
    const press = (type) => input.dispatchEvent(Object.assign(new Event(type), { code: 'Space' }))
    if (space && keyboard) press('keydown')
    clock += dt
    runtime.tick(clock, dt)
    if (space && keyboard) press('keyup')
    return scene.objects.map((o) => [...o.position, ...o.rotation, ...o.scale, +!o.hidden])
  })
}
