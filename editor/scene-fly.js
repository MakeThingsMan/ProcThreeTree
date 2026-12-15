import { Vector3 } from 'three'

// Hold the right mouse button and use W A S D, with Q and E for down and up, like the
// viewports of the game engines these scenes are made for.
const keys = { w: [0, 0, -1], s: [0, 0, 1], a: [-1, 0, 0], d: [1, 0, 0], q: [0, -1, 0], e: [0, 1, 0] }

export function flyCamera({ camera, controls, canvas, active, invalidate }) {
  const held = new Set()
  let looking = false,
    fast = false,
    last,
    speed = 0
  const step = new Vector3()
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!looking || !held.size || !active()) return (last = undefined)
    step.set(0, 0, 0)
    for (const key of held) step.add(new Vector3(...keys[key]))
    const rise = step.y
    step.setY(0).applyQuaternion(camera.quaternion).normalize()
    step.y += rise
    speed = Math.min(1, speed + dt * 3)
    const reach = camera.position.distanceTo(controls.target)
    step.multiplyScalar(dt * speed * (fast ? 4 : 1) * Math.min(60, Math.max(4, reach * 0.8)))
    camera.position.add(step)
    controls.target.add(step)
    invalidate()
    requestAnimationFrame(frame)
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 2) looking = true
  })
  addEventListener('pointerup', (e) => {
    if (e.button !== 2) return
    looking = false
    held.clear()
  })
  addEventListener('blur', () => {
    looking = false
    held.clear()
  })
  addEventListener('keyup', (e) => {
    held.delete(e.key.toLowerCase())
    fast = e.shiftKey
  })
  return {
    key(e) {
      const key = e.key.toLowerCase()
      fast = e.shiftKey
      if (!looking || !keys[key] || e.ctrlKey || e.metaKey) return false
      held.add(key)
      if (last === undefined) {
        speed = 0.25
        last = performance.now()
        requestAnimationFrame(frame)
      }
      return true
    },
  }
}
