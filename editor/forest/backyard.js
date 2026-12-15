import { createForestModel } from '../../src/forest/model.js'
import * as T from 'three'

// Survey metres from the north-west corner. Ground sits 25 mm below plant roots.
export function addBackyard(lawn, soil, surface, rng, day, lit = false) {
  const ease = (a, b) => T.MathUtils.smoothstep(day, a, b)
  const green = day ? ease(82, 120) * (1 - ease(301, 336)) : 1
  const shoots = day ? ease(84, 106) * (1 - ease(117, 145)) : 0
  // The unmown matrix lags the cool-season lawn by about a month.
  const matrix = lit ? ease(119, 147) * green : green
  const coverColour = new T.Color('#c3a775').lerp(new T.Color('#708439'), matrix).lerp(new T.Color('#8fac43'), shoots * .82 * (lit ? .32 + .68 * matrix : 1))
  if (day) lawn.material.color.set('#e5cd99').lerp(new T.Color('white'), green)
  soil.scale.set(20 / 25, 1, 14 / 15)
  soil.material.color.set('#b1be98')
  function place(mesh, name, x, y, z) {
    mesh.name = name
    mesh.position.set(x - 10, y + .025, z - 7)
    mesh.receiveShadow = true
    lawn.add(mesh)
    return mesh
  }
  function box(name, x, y, z, w, h, d, color) {
    const mesh = place(new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color })), name, x, y, z)
    mesh.castShadow = true
    return mesh
  }
  function disc(name, x, z, rx, rz, y, color) {
    const geo = new T.CircleGeometry(1, 96).rotateX(-Math.PI / 2).scale(rx, 1, rz)
    const patch = place(surface(geo, color, [rx * 2, rz * 2]), name, x, y, z)
    if (lit && name === 'Mown lawn') {
      const tile = patch.material.map.image.getContext('2d')
      tile.globalAlpha = .76
      tile.fillStyle = '#' + new T.Color('#908361').lerp(new T.Color('#597848'), green).getHexString()
      tile.fillRect(0, 0, tile.canvas.width, tile.canvas.height)
    }
    if (name === 'Stepper') {
      const edge = new T.CylinderGeometry(rx, rx, y + .01, 48).scale(1, 1, rz / rx)
      place(surface(edge, '#83796a', [1, 1]), name, x, y / 2 - .006, z).castShadow = true
    }
  }
  disc('Mown lawn', 5.2, 5.6, 3.3, 2.3, .009, day ? '#' + new T.Color('#8f835c').lerp(new T.Color('#779443'), green).getHexString() : '#779443')
  disc('Seat circle', 16.6, 11.2, 1.5, 1.5, .014, '#cbb997')
  // Normal offsets preserve the metre-wide walk through both bends.
  const walk = new T.PlaneGeometry(1, 1, 1, 160).rotateX(-Math.PI / 2)
  for (let i = 0; i <= 160; i++) {
    const t = i / 160, a = Math.PI * t
    const x = 11 + 5.6 * t + 1.6 * Math.sin(a), z = 4 + 7.2 * t - .8 * Math.sin(2 * a)
    const dx = 5.6 + 1.6 * Math.PI * Math.cos(a), dz = 7.2 - 1.6 * Math.PI * Math.cos(2 * a)
    for (let j = 0; j < 2; j++) {
      const k = (j - .5) / Math.hypot(dx, dz)
      walk.attributes.position.setXYZ(2 * i + j, x + k * dz, 0, z - k * dx)
    }
  }
  place(surface(walk, '#cbb997', [1, 10]), 'Gravel walk', 0, .006, 0)
  box('Joints', 11, .012, 2, 6, .035, 4, '#756f62')
  for (let i = 0; i < 24; i++) {
    const slab = surface(new T.BoxGeometry(.988, .05, .988), ['#bcb5a6', '#c2bcae', '#bbb4a7'][i % 5 % 3], [1, 1])
    place(slab, 'Patio', 8.5 + i % 6, .022, .5 + Math.floor(i / 6))
  }
  for (let i = 0; i < 3; i++) disc('Stepper', 7.85 - .12 * i, 3 + .8 * i, .4, .31, .054, '#bdb7ab')
  for (const x of [15.94, 17.26]) {
    box('Bench', x, .24, 11.5, .08, .46, .08, '#423932')
    box('Bench', x, .49, 11.97, .08, .96, .08, '#423932')
    box('Bench', x, .42, 11.74, .08, .08, .57, '#423932')
  }
  for (let i = 0; i < 5; i++) {
    box('Bench', 16.6, .48, 11.5 + i * .1, 1.8, .045, .089, '#a66a39')
    if (i < 3) box('Bench', 16.6, .66 + i * .12, 11.92, 1.8, .103, .04, '#ad7545')
  }
  const boards = new T.InstancedMesh(new T.BoxGeometry(.155, 1.8, .045), new T.MeshStandardMaterial(), 301)
  for (let i = 0; i < boards.count; i++) {
    const side = i >= 125, x = side ? (i < 213 ? 0 : 20) : (i + .5) * .16
    const z = side ? ((i - 125) % 88 + .5) * 14 / 88 : 14
    boards.setMatrixAt(i, new T.Matrix4().makeRotationY(side ? Math.PI / 2 : 0).setPosition(x, .9, z))
    boards.setColorAt(i, new T.Color(lit ? '#998879' : '#a47955').multiplyScalar(lit ? .61 + rng() * .72 : .78 + rng() * .36))
  }
  place(boards, 'Cedar fence', 0, 0, 0).castShadow = true
  for (const x of [0, 20]) box('Cap', x, 1.78, 7, .1, .04, 14, '#815f42')
  box('Cap', 10, 1.78, 14, 20, .04, .1, '#815f42')
  if (lit) {
    const grain = surface(boards.geometry, '#f2f0ea', [1, 1]).material.map
    const ctx = grain.image.getContext('2d')
    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = rng() < .5 ? '#ffffff22' : '#3023191e'
      ctx.fillRect(rng() * 512, rng() * 512, 1 + 6 * rng(), 80 * rng())
    }
    boards.material.map = grain
    for (const y of [.36, 1.43]) {
      for (const x of [.06, 19.94]) box('Rail', x, y, 7, .08, .11, 14, '#796b60')
      box('Rail', 10, y, 13.94, 20, .11, .08, '#796b60')
    }
    for (const x of [-5, 25]) {
      place(surface(new T.PlaneGeometry(10, 19).rotateX(-Math.PI / 2), '#758552', [4, 9]), 'Yard', x, -.014, 7)
      box('Drive', x + 1, -.01, 7, 1.2, .03, 17, '#acaa9a')
    }
    for (let i = 0; i < 12; i++) {
      const shrub = new T.Mesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: '#536637' }))
      shrub.scale.set(1.45, .55 + rng(), 1.1)
      place(shrub, 'Hedge', i * 1.8, .3, 16.5 + rng()).castShadow = true
    }
  }
  // Low, arching ground layer. Leave a clear margin along the hardscape.
  const blades = [], centres = []
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4, r = .09 + .21 * rng(), h = .07 + .11 * rng()
    const x = r * Math.cos(a), z = r * Math.sin(a), dx = .005 * Math.sin(a), dz = -.005 * Math.cos(a)
    const base = [x * .19, 0, z * .19], left = [x * .56 - dx, h, z * .56 - dz]
    const right = [x * .56 + dx, h, z * .56 + dz]
    blades.push(...base, ...left, ...right, ...left, x, .55 * h, z, ...right)
  }
  for (let i = 0; i < 2400; i++) {
    const x = .3 + rng() * 19.4, z = .3 + rng() * 13.4
    if ((x > 7.35 && x < 14.25 && z < 4.95) || Math.hypot((x - 5.2) / 3.54, (z - 5.6) / 2.55) < 1 ||
        Math.hypot(x - 16.6, z - 11.2) < 1.76) continue
    let clear = true
    for (let k = 0; k <= 160 && clear; k++) {
      const t = k / 160, a = Math.PI * t
      clear = Math.hypot(x - 11 - 5.6 * t - 1.6 * Math.sin(a), z - 4 - 7.2 * t + .8 * Math.sin(2 * a)) > .74
    }
    if (clear) centres.push([x, z])
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(blades, 3))
  geo.computeVertexNormals()
  const cover = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ side: T.DoubleSide }), centres.length)
  centres.forEach(([x, z], i) => {
    const flush = lit ? shoots * (.62 + .22 * Math.sin(x * 3 + z) + .16 * Math.cos(i)) : 0
    cover.setMatrixAt(i, new T.Matrix4().makeRotationY(i).scale(new T.Vector3().setScalar(.46 + .64 * flush + .54 * matrix + .19 * shoots * (lit ? matrix : 1))).setPosition(x, 0, z))
    cover.setColorAt(i, coverColour.clone().lerp(new T.Color('#9cbb41'), flush).multiplyScalar(.54 + .58 * rng()))
  })
  place(cover, 'Understory', 0, 0, 0).castShadow = lit
  if (lit && shoots) {
    const stems = new T.InstancedMesh(new T.CylinderGeometry(.002, .005, 1, 4),
      new T.MeshLambertMaterial({ color: '#b69259' }), Math.floor(centres.length / 9) * 18)
    for (let i = 0; i < stems.count; i++) {
      const [x, z] = centres[Math.floor(i / 18) * 9]
      const h = shoots * (.095 + .14 * Math.abs(Math.sin(i * 17)))
      stems.setMatrixAt(i, new T.Matrix4().makeRotationZ(.36 * Math.sin(i)).scale(new T.Vector3(1, h, 1))
        .setPosition(x + .08 * Math.sin(i * 7), h / 2, z + .09 * Math.sin(i * 3)))
    }
    place(stems, 'Stubble', 0, 0, 0).castShadow = true
  }

  const trim = '#f5efe0'
  box('House', 10, 1.55, -3, 20, 3.1, 6, '#948f80')
  for (let i = 0; i < 20; i++)
    box('House', 10, .077 + i * .155, .012, 20, .152, .04, lit ? '#aaa999' : '#c5c6b9').rotation.x = -.11
  for (const [x, w, h, panes] of [[2.6, 2.8, 1.54, 3], [6.7, 1.32, 1.25, 2], [11, 2.52, 2.19, 2],
    [15, 2.14, 1.58, 2], [18.1, .92, 1.19, 1]]) {
    const door = x === 11, y = 2.4 - h / 2
    box(door ? 'Door' : 'Window', x, y, .065, w + .14, h + .14, .07, trim)
    box('Window', x, y, .11, w, h, .04, '#394447')
    for (let i = 0; i < panes; i++) {
      const cx = x + w * ((i + .5) / panes - .5)
      const glass = box('Glass', cx, y, .136, w / panes - .065, h - .1, .015, i ? '#53696c' : '#47595d')
      if (lit) {
        glass.material.color.set('#1e2328')
        glass.material.roughness = .14
        glass.material.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
            vec3 r = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            float horizon = smoothstep(-.06,.24,r.y+.045*sin(r.x*53.));
            outgoingLight += mix(vec3(.011,.017,.012),vec3(.24,.38,.53),horizon);
            #include <opaque_fragment>`)
        }
      }
    }
    if (!door) box('Window', x, y + .19, .15, w, .044, .03, trim)
    box('Sill', x, y - h / 2 - .05, .11, w + .26, .08, .22, trim)
  }
  box('Sill', 11, .11, .38, 2.96, .14, .78, '#928375')
  // Shingle courses on both slopes of a 6:12 roof.
  const roof = surface(new T.BoxGeometry(20.64, .14, Math.hypot(3.32, 1.66)), '#504d4a', [5, 1])
  const ctx = roof.material.map.image.getContext('2d')
  for (let row = 0; row < 24; row++) for (let col = -1; col < 14; col++) {
    ctx.fillStyle = rng() < .5 ? '#cbbcad30' : '#080c1238'
    ctx.fillRect((col + (row % 2) / 2) * 38, row * 512 / 24, 37, 20)
  }
  for (const sign of [-1, 1]) {
    place(roof.clone(), 'Roof', 10, 3.93, -3 + sign * 1.66).rotation.x = sign * Math.atan(.5)
    box('Eave', 10, 3.035, -3 + sign * 3.32, 20.7, .18, .16, trim)
    box('Eave', 10, 3.09, -3 + sign * 3.45, 20.72, .11, .12, '#84867e')
    box('Eave', 10 + sign * 9.82, 1.5, .09, .1, 3, .12, trim)
    const gable = new T.Shape()
    gable.moveTo(-3, 0); gable.lineTo(0, 1.5); gable.lineTo(3, 0)
    const wall = new T.Mesh(new T.ShapeGeometry(gable), new T.MeshLambertMaterial({ color: '#c5c6b9', side: T.DoubleSide }))
    place(wall, 'House', 10 + sign * 10, 3.1, -3).rotation.y = Math.PI / 2
  }
  box('House', 4.4, 4.33, -2, .87, 2.64, .77, '#935f4a')
  box('House', 4.4, 5.67, -2, 1, .1, .91, '#706860')
  for (let i = 0; i < 15; i++) {
    const a = i * 2 * Math.PI / 15, r = 34 + rng() * 7, x = 10 + r * Math.sin(a), z = 7 + r * Math.cos(a)
    const h = 3 + rng() * 3
    const first = lawn.children.length
    const paintTone = lit ? ['#99a6a3', '#af8474', '#ddd4c0', '#9c9587'][i % 4] : '#cac0af'
    box('Neighbour', x, h / 2, z, 8, h, 6, paintTone).castShadow = false
    if (lit) {
      const siding = surface(new T.PlaneGeometry(8, h), paintTone, [2, 1])
      const paint = siding.material.map.image.getContext('2d')
      paint.fillStyle = '#40352e44'
      for (let y = 0; y < 512; y += 18) paint.fillRect(0, y, 512, 2)
      for (const side of [-1, 1]) {
        place(siding.clone(), 'Siding', x, h / 2, z + side * 3.01).rotation.y = side < 0 ? Math.PI : 0
        for (const dz of [-1.6, 1.6]) {
          box('Trim', x + side * 4.01, h - 1.28, z + dz, .12, 1.45, 1.24, trim)
          box('Pane', x + side * 4.09, h - 1.28, z + dz, .06, 1.25, 1.06, '#384145')
        }
      }
    }
    if (lit) for (const side of [-1, 1]) {
      const front = z + side * 3.05
      for (const offset of [-2.55, 0, 2.55]) {
        box('Trim', x + offset, h - 1.35, front, 1.42, 1.55, .1, trim)
        box('Pane', x + offset, h - 1.35, front + side * .08, 1.2, 1.32, .08, '#313941')
        box('Sash', x + offset, h - 1.35, front + side * .14, 1.2, .07, .06, trim)
      }
      box('Gutter', x, h - .09, z + side * 3.32, 8.6, .17, .15, trim)
      const slope = roof.clone()
      slope.scale.x = 8.6 / 20.64
      place(slope, 'Shingles', x, h + .73, z + side * 1.61).rotation.x = side * .44
    }
    if (lit) {
      // Transform each lot around its own foundation, not the survey origin.
      if (i % 3) box('Chimney', x + 2.5, h + .96, z, .68, 2.6, .75, '#825b50')
      const lot = new T.Group()
      lot.position.set(x - 10, 0, z - 7)
      for (const piece of lawn.children.slice(first)) {
        piece.position.sub(lot.position)
        lot.add(piece)
      }
      lot.rotation.y = .41 * Math.sin(i * 9 + 1) + (i % 3 === 1 ? Math.PI / 2 : 0)
      lot.position.multiplyScalar(.88 + .23 * Math.cos(i * 4))
      lot.scale.set(1 + .24 * Math.sin(i * 7), i % 3 ? 1 : .68, 1)
      lot.updateMatrix()
      for (const piece of lot.children.slice()) {
        piece.applyMatrix4(lot.matrix)
        lawn.add(piece)
      }
    }
    if (!lit) for (const sign of [-1, 1]) box('Roof', x, h + .65, z + sign * 1.6, 8.6, .22, 3.7, '#656363').rotation.x = sign * .44
  }
  // Reuse two reduced crowns around the block, keeping their leaf masks.
  const speciesList = ['Red Maple', 'White Oak']
  if (lit) speciesList.push('American Basswood', 'Sugar Maple')
  for (const [index, species] of speciesList.entries()) {
    const full = day ? (lit ? .26 * ease(98 + index * 2, 114) + .74 * ease(115 + index * 2, 146) : ease(106 + index * 7, 146)) * (1 - (lit && index === 0 ? ease(273, 293) : ease(289, 308))) : 1
    const leaf = new T.Color(index ? '#42652d' : '#64813c')
    if (day) leaf.lerp(new T.Color('#adc860'), 1 - ease(121, 151))
      .lerp(new T.Color(index ? '#996035' : '#ca5831'), ease(265, 291))
    // Swelling buds and small flower clusters precede the leaf canopy.
    if (lit) leaf.lerp(new T.Color(index ? '#bfd65e' : '#973f33'), 1 - ease(109, 123))
      .lerp(new T.Color(['#ba5338', '#91562f', '#637337', '#e8b934'][index]), ease(266, 290))
    const tree = createForestModel({ species, ...(lit && { seed: 231 + index }), ...(day && { density: full, leafSize: (lit ? .31 : .21) * Math.sqrt(full) }),
      ...(!full && { habit: 'winter' }), organ: 'none', leaf: '#' + leaf.getHexString(), tips: '#93a65a' },
      { detail: lit ? .27 : .09, meshlets: false })
    const height = tree.bounds.getSize(new T.Vector3()).y
    for (const part of tree.children) {
      const { map, alphaTest, side, vertexColors } = part.material
      const material = new T.MeshLambertMaterial({ map: map?.clone() ?? null, alphaTest, side, vertexColors })
      const row = new T.InstancedMesh(part.geometry.clone(), material, lit ? 6 : 18)
      for (let j = 0; j < row.count; j++) {
        const i = speciesList.length * j + index
        const a = lit ? (i + .44 * Math.sin(5 * i)) * Math.PI / 12 : i * Math.PI / 18
        const r = lit ? 20 + 6 * Math.sin(i * 17) : 21 + 4 * Math.sin(i * 4)
        const scale = (lit ? 10 + 5 * Math.sin(i * 8) : 10 + 3 * Math.cos(i * 5)) / height
        row.setMatrixAt(j, new T.Matrix4().makeRotationY(i).scale(new T.Vector3(scale, lit ? scale * (1 + .15 * Math.sin(i)) : scale, scale))
          .setPosition(r * Math.cos(a), 0, r * Math.sin(a)))
      }
      // Off-lot trunks otherwise project across the entire survey at low sun.
      if (lit) row.castShadow = day > 56 && day < 312
      place(row, 'Neighbour tree', 10, 0, 7)
    }
    tree.dispose()
  }
}
