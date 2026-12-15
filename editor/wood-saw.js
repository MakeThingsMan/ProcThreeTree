import * as T from 'three'

// A chainsaw stroke. The bar enters one side of the wood, meets resistance and leaves through
// the other. Everything is stored in the piece's own space, so a cut can start on a log that
// is still rolling.
const up = new T.Vector3(0, 1, 0)
const dustCount = 360

function roundedBar(length, width) {
  const r = width / 2
  const shape = new T.Shape()
  shape.moveTo(0, -r)
  shape.lineTo(length - r, -r)
  shape.absarc(length - r, 0, r, -Math.PI / 2, Math.PI / 2)
  shape.lineTo(0, r)
  return shape
}

// The bar lies along +X. Its cutting edge faces +Y and the plane of the cut is X, Y.
function model() {
  const saw = new T.Group()
  const paint = (color, roughness = 0.5, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const part = (geometry, material, x, y, z) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    saw.add(mesh)
    return mesh
  }
  const orange = paint(0xe2571e),
    dark = paint(0x23272a, 0.7),
    steel = paint(0xc9d1d5, 0.3, 0.75)
  const bar = new T.Group()
  const blade = new T.Mesh(
    new T.ExtrudeGeometry(roundedBar(1, 0.105), { depth: 0.014, bevelEnabled: false }),
    steel,
  )
  blade.position.z = -0.007
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 8
  const context = canvas.getContext('2d')
  context.fillStyle = '#23272a'
  context.fillRect(0, 0, 32, 8)
  context.fillStyle = '#e8eef0'
  context.fillRect(4, 0, 10, 8)
  const chain = new T.CanvasTexture(canvas)
  chain.wrapS = T.RepeatWrapping
  chain.repeat.set(26, 1)
  const teeth = new T.MeshBasicMaterial({ map: chain })
  const edges = [0.0575, -0.0575].map((y) => {
    const edge = new T.Mesh(new T.BoxGeometry(0.95, 0.014, 0.024), teeth)
    edge.position.set(0.475, y, 0)
    bar.add(edge)
    return edge
  })
  bar.add(blade, ...edges)
  bar.traverse((mesh) => (mesh.castShadow = true))
  saw.add(bar)
  part(new T.BoxGeometry(0.3, 0.2, 0.2), orange, -0.17, -0.01, 0.03)
  part(new T.BoxGeometry(0.12, 0.23, 0.22), dark, -0.05, -0.01, 0.03)
  part(new T.CylinderGeometry(0.062, 0.062, 0.04, 20).rotateX(Math.PI / 2), dark, -0.2, -0.01, 0.145)
  const handle = (points, radius) =>
    part(
      new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), 16, radius, 8),
      dark,
      0,
      0,
      0,
    )
  handle(
    [
      [-0.1, -0.1, -0.1],
      [-0.1, -0.2, -0.08],
      [-0.1, -0.22, 0.04],
      [-0.1, -0.2, 0.15],
      [-0.1, -0.08, 0.16],
    ],
    0.016,
  )
  handle(
    [
      [-0.3, 0.06, 0.03],
      [-0.43, 0.06, 0.03],
      [-0.47, -0.02, 0.03],
      [-0.42, -0.1, 0.03],
      [-0.3, -0.1, 0.03],
    ],
    0.019,
  )
  return { saw, bar, chain }
}

export function chainsaw(world) {
  const { saw, bar, chain } = model()
  saw.visible = false
  // The kerf is a thin dark disc that only shows where the bar has been.
  const front = new T.Plane()
  const kerf = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 48),
    new T.MeshBasicMaterial({ color: 0x1b100a, clippingPlanes: [front] }),
  )
  kerf.visible = false
  const positions = new Float32Array(dustCount * 3).fill(-1e5)
  const dust = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(positions, 3)),
    new T.PointsMaterial({ color: 0xe6c08c, size: 0.05, sizeAttenuation: true }),
  )
  dust.frustumCulled = false
  const grains = Array.from({ length: dustCount }, () => ({ life: 0, speed: new T.Vector3() }))
  let grain = 0
  world.add(saw, kerf, dust)

  // Work out the cut at a hit. A drag sets its direction; nearly square cuts snap square.
  function aim(hit, camera, drag) {
    const object = hit.object.parent
    const view = hit.point.clone().sub(camera.position).normalize()
    const grainAxis = hit.way.clone()
    const square = new T.Vector3().crossVectors(view, grainAxis)
    const axis = square.lengthSq() > 0.02 ? grainAxis : up.clone().cross(view).cross(view).normalize()
    let normal = axis.clone(),
      travel = new T.Vector3().crossVectors(axis, view).normalize()
    if (travel.dot(new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion)) < 0) travel.negate()
    if (drag) {
      const way = new T.Vector3(drag.x, -drag.y, 0).normalize().applyQuaternion(camera.quaternion)
      const plane = new T.Vector3().crossVectors(way, view).normalize()
      if (Math.abs(plane.dot(axis)) < Math.cos(0.36)) {
        normal = plane
        travel = way
      } else if (way.dot(travel) < 0) travel.negate()
    }
    const depth = view.clone().addScaledVector(normal, -view.dot(normal))
    depth.addScaledVector(travel, -depth.dot(travel)).normalize()
    const width = Math.max(0.03, hit.thickness / 2)
    const centre = hit.point.clone().addScaledVector(depth, width)
    // Hold the saw at an angle, so the bar is in view instead of end on.
    const side = Math.sign(new T.Vector3().crossVectors(depth, travel).dot(normal))
    const turn = new T.Quaternion().setFromAxisAngle(normal, 0.75 * side)
    const way = travel.clone()
    depth.applyQuaternion(turn)
    travel.applyQuaternion(turn)
    return { object, normal, way, travel, depth, width, centre }
  }

  function place(cut, progress, distance, shake) {
    const { normal, travel, depth, width, centre } = cut
    const scale = Math.max(1, Math.min(9, distance * 0.13))
    const length = Math.max(0.5 * scale, 2.35 * width + 0.12 * scale)
    const edge = centre.clone().addScaledVector(travel, (2 * progress - 1) * width - 0.058 * scale)
    saw.matrixAutoUpdate = true
    saw.position.copy(edge).addScaledVector(depth, width * 1.18 - length)
    if (shake)
      saw.position
        .addScaledVector(normal, (Math.random() - 0.5) * 0.009 * scale)
        .addScaledVector(travel, (Math.random() - 0.5) * 0.012 * scale)
    const basis = new T.Matrix4().makeBasis(depth, travel, new T.Vector3().crossVectors(depth, travel))
    saw.quaternion.setFromRotationMatrix(basis)
    saw.scale.setScalar(scale)
    bar.scale.x = length / scale
    saw.visible = true
    return { scale, edge }
  }

  return {
    aim,
    hover(cut, distance) {
      place(cut, 0, distance, false)
      kerf.visible = false
    },
    // Returns whether anything still moves.
    cut(cut, progress, distance, dt) {
      const { normal, travel, depth, width, centre } = cut
      const { scale } = place(cut, progress, distance, true)
      chain.offset.x -= dt * 9
      kerf.visible = progress > 0.01
      kerf.position.copy(centre)
      kerf.quaternion.setFromUnitVectors(up, normal)
      kerf.scale.set(width * 1.045, 0.012 * scale, width * 1.045)
      front.setFromNormalAndCoplanarPoint(
        travel.clone().negate(),
        centre.clone().addScaledVector(travel, (2 * progress - 1) * width),
      )
      // Chips leave at the near side, against the direction of the chain.
      dust.material.size = 0.026 * scale
      for (let i = 0; i < 7; i++) {
        const g = grains[grain]
        const at = centre
          .clone()
          .addScaledVector(travel, (2 * progress - 1) * width)
          .addScaledVector(depth, -width * (0.7 + 0.4 * Math.random()))
        at.toArray(positions, grain * 3)
        g.life = 0.7 + Math.random() * 0.5
        g.speed
          .copy(depth)
          .multiplyScalar(-1.5 - Math.random() * 1.6)
          .addScaledVector(travel, -1.4 * Math.random())
          .addScaledVector(normal, (Math.random() - 0.5) * 1.3)
        g.speed.y += 1.2 * Math.random()
        g.speed.multiplyScalar(Math.sqrt(scale))
        grain = (grain + 1) % dustCount
      }
    },
    rest() {
      saw.visible = kerf.visible = false
    },
    hide() {
      saw.visible = false
    },
    settle(dt, ground) {
      let moving = false
      for (const [i, g] of grains.entries()) {
        if (g.life <= 0) continue
        g.life -= dt
        g.speed.y -= 11 * dt
        const k = i * 3
        positions[k] += g.speed.x * dt
        positions[k + 1] += g.speed.y * dt
        positions[k + 2] += g.speed.z * dt
        const floor = ground(positions[k], positions[k + 2]) + 0.01
        if (positions[k + 1] < floor) {
          positions[k + 1] = floor
          g.speed.setScalar(0)
        }
        if (g.life <= 0) positions[k + 1] = -1e5
        moving = true
      }
      dust.geometry.attributes.position.needsUpdate = true
      return moving
    },
    dispose() {
      for (const root of [saw, kerf, dust])
        root.traverse((node) => {
          node.geometry?.dispose()
          node.material?.dispose()
        })
      chain.dispose()
    },
  }
}
