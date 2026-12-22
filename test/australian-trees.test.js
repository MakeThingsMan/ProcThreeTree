import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assetCatalog,
  createMeshLOD,
  createTree,
  foliageProfile,
  generateMaps,
  getLeafTransforms,
  grow,
  rules,
} from '../src/index.js'
import { barkField, barkSettings } from '../src/bark.js'
import { noiseSource } from '../src/noise.js'
import { australianCrowns, australianDefaults, eucalypts } from '../src/plants/australian-trees.js'
import { gumSkin } from '../src/plants/gum-bark.js'

test('Australian crowns use named catalogue trees and editable specimen settings', () => {
  const native = assetCatalog.filter((a) => a.isTree && a.tags.includes('australia'))
  const gums = native.filter((a) => /^(Angophora|Corymbia|Eucalyptus) /.test(a.botanicalName))
  assert.deepEqual(Object.keys(eucalypts).sort(), gums.map((a) => a.name).sort())
  for (const species of Object.keys(australianCrowns)) {
    assert.ok(
      native.some((a) => a.name === species),
      species,
    )
    const recipe = rules({ species })
    assert.deepEqual(rules(recipe), recipe)
    for (const [k, v] of Object.entries(australianDefaults[species] ?? {}))
      assert.equal(recipe[k], v, species + ' ' + k)
  }
})

test('basal stems, woodland forks and tall clear boles have different attachment heights', () => {
  for (const [species, low, start] of [
    ['Red Mallee', [6, 8], 0],
    ['Snow Gum', [2, 4], 0],
    ['River Red Gum', 0, 0.2],
    ['Mountain Ash Eucalypt', 0, 0.55],
  ]) {
    const { wood, foliage } = grow({ species })
    try {
      const { rigLinks: links, lodGrids: grids } = wood
      const primary = []
      for (let k = 3; k < links.length; k += 3) {
        assert.ok(links[k] < k / 3, species + ' forward link')
        if (grids[k + 2] === 1 && links[k] === 0) primary.push(links[k + 1])
      }
      const stems = primary.slice(0, australianCrowns[species].arms)
      const basal = primary.filter((t) => t < 0.08).length
      if (Array.isArray(low)) assert.ok(basal >= low[0] && basal <= low[1], species)
      else assert.equal(basal, low, species)
      assert.ok(
        stems.every((t) => t >= start),
        species,
      )
      assert.ok(stems.at(-1) > stems[0])
      assert.ok(wood.attributes.position.array.every(Number.isFinite))
      assert.ok(foliage.attributes.position.array.every(Number.isFinite))
    } finally {
      wood.dispose()
      foliage.dispose()
    }
  }
})

test('mature gum dimensions differ by habit and blade length is independent of height', () => {
  for (const [name, crown] of Object.entries(eucalypts))
    assert.ok(crown.adultLength >= 0.1 && crown.adultLength <= 0.25, name)
  const cases = [
    ['Mountain Ash Eucalypt', 60, 73, 0.58, 0.36],
    ['River Red Gum', 20, 30, 0.24, 1.24],
    ['Snow Gum', 5, 11, 0.08, 1.6],
    ['Red Mallee', 3, 7, 0.07, 2.2],
  ]
  for (const [species, low, high, bole, width] of cases) {
    const p = rules({ species, seed: 42 })
    const tree = grow(p)
    const shorter = grow({ ...p, height: p.height * 0.64, heightMode: 'legacy' })
    try {
      tree.wood.computeBoundingBox()
      tree.foliage.computeBoundingBox()
      const box = tree.wood.boundingBox.clone().union(tree.foliage.boundingBox)
      const { x, y, z } = box.max.clone().sub(box.min)
      assert.ok(y >= low && y <= high, species)
      assert.ok(Math.max(x, z) <= y * width, species)
      if (species === 'River Red Gum') assert.ok(Math.max(x, z) > y * 0.85, species)
      assert.ok(tree.foliage.boundingBox.min.y >= y * bole, species)
      for (const geometry of [tree, shorter]) {
        const frames = getLeafTransforms(geometry)
        const leaves = frames.filter((frame) => frame.kind === 'leaf')
        const shoots = frames.filter((frame) => frame.kind === 'shoot')
        assert.ok(shoots.length > 0 && leaves.length > frames.length / 4, species)
        const length = leaves.reduce((sum, frame) => sum + frame.size[1], 0) / leaves.length
        assert.ok(Math.abs(length - eucalypts[species].adultLength) < 0.003, species)
        const shootLength = shoots.reduce((sum, frame) => sum + frame.size[1], 0) / shoots.length
        assert.ok(shootLength > 1.5 * length && shootLength < 6.1 * length, species)
      }
    } finally {
      for (const g of [tree, shorter]) {
        g.wood.dispose()
        g.foliage.dispose()
      }
    }
  }
})

test('tall gums keep leafy sprays at distance and a single blade in the inspector', () => {
  const species = 'Mountain Ash Eucalypt'
  const tree = createTree({ species, seed: 42, resolution: 128, detail: 'closeup' })
  const reduced = createMeshLOD(tree, 0.12)
  try {
    const crown = tree.children[1]
    assert.ok(crown.geometry.userData.leafFocus[3] < eucalypts[species].adultLength)
    const { data, width } = crown.material.map.image
    const side = width / 2
    let opaque = 0
    for (let y = 0; y < side; y++)
      for (let x = side; x < width; x++)
        if (data[4 * (y * width + x) + 3] >= 255 * crown.material.alphaTest) opaque++
    const coverage = opaque / (side * side)
    assert.ok(coverage > 0.15 && coverage < 0.5, 'spray needs blades and gaps')
    const area = (model) =>
      getLeafTransforms(model)
        .filter((frame) => frame.kind === 'shoot')
        .reduce((sum, { size }) => sum + size[0] * size[1] * coverage, 0)
    const full = area(tree)
    assert.ok(full > 0 && area(reduced) > 0.7 * full)
  } finally {
    for (const mesh of reduced.children) mesh.geometry.dispose()
    tree.dispose()
  }
})

test('every gum leader carries foliage to its end instead of a bare spike', () => {
  for (const species of ['Brown Stringybark', 'Rose Gum', 'Mountain Gum', 'River Red Gum']) {
    const { wood, foliage } = grow({ species })
    try {
      const { lodGrids: grids, rigLinks: links } = wood
      const highest = new Map()
      for (let i = 3; i < grids.length; i += 3) {
        const parent = links[i]
        if (parent < 0 || grids[i + 2] !== 1) continue
        const leader = parent === 0 || grids[parent * 3 + 2] === 1
        if (leader) highest.set(parent, Math.max(highest.get(parent) ?? 0, links[i + 1]))
      }
      assert.ok(highest.size > 2, species)
      for (const [id, t] of highest) assert.ok(t > 0.95, `${species} leader ${id} is bare above ${t}`)
    } finally {
      wood.dispose()
      foliage.dispose()
    }
  }
})

test('gum sprays hang separate blades in an uneven branchlet, on both kinds of card', () => {
  for (const [settings, tile] of [[{}, 1], [{ branchCards: 'single' }, 2]]) {
    const p = rules({ species: 'River Red Gum', resolution: 256, ...settings })
    const maps = generateMaps(p, 'leaf')
    try {
      const { data, width } = maps.albedo.image
      const side = width / 2
      const x0 = (tile % 2) * side, y0 = (tile >> 1) * side
      // Count the opaque runs across the card. Fused blades give one wide run.
      let runs = 0, solid = 0
      for (let y = 0; y < side; y++) {
        let inside = false
        for (let x = 0; x < side; x++) {
          const opaque = data[4 * ((y + y0) * width + x + x0) + 3] > 128
          if (opaque) solid++
          if (opaque && !inside) runs++
          inside = opaque
        }
      }
      assert.ok(runs / side > 4, 'separate blades')
      assert.ok(solid / runs < side * 0.08, 'narrow blades')
    } finally {
      for (const texture of Object.values(maps)) texture.dispose()
    }
  }
})

test('gum seeds vary the scaffold and remain below the original triangle budget', () => {
  const species = 'River Red Gum'
  const baselines = [
    [42, 158444],
    [413, 158996],
    [907, 158228],
  ]
  const counts = new Set()
  const attachments = []
  for (const [seed, triangles] of baselines) {
    const { wood, foliage } = grow({ species, seed })
    try {
      const { lodGrids: grids, rigLinks: links } = wood
      const primary = []
      const replacements = []
      for (let i = 3; i < grids.length; i += 3) {
        if (links[i] !== 0 || grids[i + 2] !== 1) continue
        const rows = grids[i] - links[i + 2]
        if (rows === 18) primary.push(links[i + 1])
        if (rows === 13) replacements.push(links[i + 1])
      }
      assert.equal(replacements.length, 1, 'offset leader replaces the main axis')
      assert.ok(replacements[0] > 0.53 && replacements[0] < 0.8)
      assert.ok((wood.index.count + foliage.index.count) / 3 <= triangles, String(seed))
      counts.add(primary.length)
      attachments.push(primary)
    } finally {
      wood.dispose()
      foliage.dispose()
    }
  }
  assert.ok(counts.size > 1)
  assert.notDeepEqual(attachments[0], attachments[1])
  assert.notDeepEqual(attachments[1], attachments[2])
})

test('gum leaves hang and flower heads face upwards on the seeded shoots', () => {
  for (const species of ['Coral Gum', 'Red Flowering Gum']) {
    const { wood, foliage } = grow({ species })
    try {
      const f = foliage.leafFrames
      const sum = [0, 0],
        count = [0, 0]
      for (let i = 0; i < f.length; i += 11) {
        const flower = f[i + 10] === 2 ? 1 : 0
        sum[flower] += 1 - 2 * (f[i + 4] ** 2 + f[i + 6] ** 2)
        count[flower]++
      }
      assert.ok(sum[0] / count[0] < -0.1, species)
      assert.ok(sum[1] / count[1] > 0.4, species)
      const frequency = count[1] / (count[0] + count[1])
      assert.ok(frequency > 1.6 * rules({ species }).organDensity, species + ' lost tip blooms')
    } finally {
      wood.dispose()
      foliage.dispose()
    }
  }
  const recipe = rules({ species: 'English Oak', leafSource: 'Ghost Gum' })
  assert.equal(foliageProfile(recipe).blade, 'Ghost Gum')
  assert.equal(foliageProfile({ ...recipe, leafForm: 'oval' }).blade, undefined)
})

test('flowerless gums carry leaves below the terminal bloom zone', () => {
  for (const settings of [{ organDensity: 0 }, { growth: { age: 1 } }]) {
    const { wood, foliage } = grow({ species: 'Coral Gum', ...settings })
    try {
      assert.ok(foliage.rigLinks.some((value, i) => i % 2 && value < 0.5))
    } finally {
      wood.dispose()
      foliage.dispose()
    }
  }
})

test('gum branch collars step down from thick leaders to wiry terminal shoots', () => {
  const { wood, foliage } = grow({ species: 'River Red Gum', seed: 42 })
  try {
    const { lodGrids: grids, rigLinks: links } = wood
    const points = wood.attributes.position
    const first = []
    const center = new Float64Array(3)
    function ringRadius(id, row) {
      const i = id * 3
      const sides = grids[i + 1]
      const start = first[id] + (links[i + 2] + row) * (sides + 1)
      center.fill(0)
      for (let j = start; j < start + sides; j++) {
        center[0] += points.getX(j) / sides
        center[1] += points.getY(j) / sides
        center[2] += points.getZ(j) / sides
      }
      let radius = 0
      for (let j = start; j < start + sides; j++)
        radius += Math.hypot(
          points.getX(j) - center[0],
          points.getY(j) - center[1],
          points.getZ(j) - center[2],
        )
      return radius / sides
    }
    let offset = 0
    let largest = 0
    let shoots = 0
    for (let i = 0; i < grids.length; i += 3) {
      const id = i / 3
      first.push(offset)
      offset += (grids[i] + 1) * (grids[i + 1] + 1)
      const level = grids[i + 2]
      if (!level || links[i] < 0) continue
      const segments = grids[i] - links[i + 2]
      const base = ringRadius(id, 0)
      assert.ok(ringRadius(id, Math.ceil(segments * 0.75)) < base * 0.43, `limb ${id} taper`)
      if (level === 1) largest = Math.max(largest, base)
      if (level === 2) {
        const parentId = links[i]
        const row = links[i + 1] * (grids[parentId * 3] - links[parentId * 3 + 2])
        const lower = ringRadius(parentId, Math.floor(row))
        const upper = ringRadius(parentId, Math.ceil(row))
        assert.ok(base < (lower + (upper - lower) * (row % 1)) * 0.81, `fork ${id} collar`)
      }
      if (level === 3) {
        assert.ok(base < 0.009)
        shoots++
      }
    }
    assert.ok(largest > 0.42)
    assert.ok(shoots > 100)
  } finally {
    wood.dispose()
    foliage.dispose()
  }
})

test('shedding bark is periodic, follows the bark source and yields to a manual finish', () => {
  const noise = noiseSource(34)
  for (const species of Object.keys(eucalypts)) {
    const p = rules({ species, grooveScale: 1.17 })
    if (!gumSkin(p.barkType, species)) continue
    assert.equal(gumSkin('ringed', species), null)
    const field = barkField(p.barkType, noise, 0.3, p)
    for (let i = 0; i < 19; i++) {
      const u = i / 19,
        v = ((i * 7) % 17) / 17
      const a = { ...field(u, v) },
        b = field(u + 1, v - 1)
      for (const k of ['relief', 'stain', 'groove', 'fleck', 'peelRoughness'])
        assert.ok(Math.abs(a[k] - b[k]) < 1e-7, species + ' ' + k)
    }
  }
  const donor = barkSettings(rules({ species: 'English Oak', barkSource: 'Snow Gum' }))
  assert.ok(gumSkin(donor.barkType, donor.species))
  for (const [species, style] of [
    ['Ghost Gum', 'powder'],
    ['Spotted Gum', 'spots'],
    ['Scribbly Gum', 'gallery'],
  ])
    assert.equal(gumSkin(rules({ species }).barkType, species).style, style)
})

test('scribbles are thin, connected lines that cover a small part of the bark', () => {
  const p = rules({ species: 'Scribbly Gum' })
  const field = barkField(p.barkType, noiseSource(p.seed), 0, p)
  const n = 512
  const inked = new Set()
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) if (field((x + 0.5) / n, (y + 0.5) / n).ink > 0.4) inked.add(y * n + x)
  assert.ok(inked.size > 0.01 * n * n && inked.size < 0.12 * n * n)
  // Follow the largest line across the tile: it must be one long stroke.
  let longest = 0
  while (inked.size) {
    const stack = [inked.values().next().value]
    inked.delete(stack[0])
    let size = 0
    while (stack.length) {
      const i = stack.pop()
      size++
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const j = (((i / n) | 0) + dy) * n + (i % n) + dx
          if (inked.delete(j)) stack.push(j)
        }
    }
    longest = Math.max(longest, size)
  }
  assert.ok(longest > 200)
})

test('younger mallee and snow gum leaves are wider and bake a different alpha-cut atlas', () => {
  for (const species of ['Red Mallee', 'Snow Gum']) {
    const p = rules({ species, resolution: 128 })
    const youth = { ...p, leafAge: 0 }
    assert.ok(foliageProfile(youth).width > 2 * foliageProfile(p).width, species)
    const adult = generateMaps(p, 'leaf')
    const juvenile = generateMaps(youth, 'leaf')
    try {
      const a = adult.albedo.image.data
      const b = juvenile.albedo.image.data
      assert.notDeepEqual(a, b)
      assert.ok(
        b.some((v, i) => i % 4 === 3 && v === 0),
        species,
      )
      assert.ok(
        b.some((v, i) => i % 4 === 3 && v === 255),
        species,
      )
    } finally {
      for (const maps of [adult, juvenile]) for (const texture of Object.values(maps)) texture.dispose()
    }
  }
})
