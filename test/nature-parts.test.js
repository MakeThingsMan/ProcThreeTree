import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Color } from 'three'
import { grow, rules, createTree, createMeshLOD } from '../src/index.js'
import { makeBrush, up, polar } from '../src/nature/brush.js'
import { sheet, flower, stamens, cover } from '../src/nature/parts.js'

// Record the vertices of single parts without building a whole plant.
function record() {
  const points = [],
    colours = []
  const batch = {
    get count() {
      return points.length
    },
    vertex(p, n, u, v, c) {
      points.push(p.clone())
      colours.push(c.clone())
    },
    quad() {},
  }
  let n = 7
  const rng = () => (n = (n * 16807) % 2147483647) / 2147483647
  const p = { detail: 'balanced', leaf: '#406030', tips: '#ffffff', variation: 0 }
  return { b: makeBrush(batch, p, {}, rng), points, colours }
}

test('a deep flower keeps its heart inside the petals, whichever way it faces', () => {
  const heart = new Color('#0000ff')
  for (const axis of [up, new Vector3(1, 0, 0)])
    for (const cup of [0.2, 0.64, 1.72]) {
      const { b, points, colours } = record()
      b.bloom(new Vector3(), 1, new Color('#ff0000'), 13, 3, cup, { heart, axis })
      const low = points
        .filter((_, i) => colours[i].b > 0.1 && colours[i].r < 0.01)
        .map((p) => p.dot(axis))
      assert.ok(low.length > 10)
      assert.ok(Math.min(...low) > 0, `cup ${cup}: ${Math.min(...low)}`)
    }
})

test('petals bend from the axis, stamens stay inside them and arrow lobes reach behind the stalk', () => {
  const { b, points } = record()
  flower(b, new Vector3(), 1, new Color('#ffffff'), [[6, 0.4, 0.9, 1, 0.2]], { stalk: 0 })
  const petals = points.length
  assert.ok(points.every((p) => p.y > -0.1 && Math.hypot(p.x, p.z) < 0.95))
  stamens(b, new Vector3(), up, 20, 0.3, 0.3, new Color('#ffff00'))
  assert.ok(points.slice(petals).every((p) => Math.hypot(p.x, p.z) < 0.4 && p.y < 0.4))
  const leaf = record()
  sheet(leaf.b, new Vector3(), 0, 1, 0.3, new Color('#00ff00'), {
    from: 1.5,
    to: 1.6,
    narrow: 0.95,
    widest: 0.15,
    back: 0.6,
  })
  const along = leaf.points.map((p) => p.dot(polar(0)))
  assert.ok(Math.min(...along) < -0.45 && Math.max(...along) > 0.95)
})

test('shoots cover a domed cushion evenly down to its rim', () => {
  const n = 380,
    at = cover(n, 1.1, 0.5),
    radii = Array.from({ length: n }, (_, i) => at(i))
  assert.ok(radii.every((q, i) => q > 0 && q < 1 && (!i || q > radii[i - 1])))
  // The steep outer band holds far more shoots than its flat footprint.
  const rim = radii.filter((q) => q > 0.95).length
  assert.ok(rim > n * (1 - 0.95 ** 2) * 1.5, `${rim} at the rim`)
})

test('rebuilt water, moss, berry and carnivorous plants are repeatable and keep a usable distant mesh', () => {
  for (const species of [
    'White Water Lily',
    'Amazon Water Lily',
    'Hornwort',
    'Cotton Grass',
    'Red Bog Moss',
    'Blackberry Bramble',
    'Sea Purslane',
    'Madagascar Pitcher Plant',
    'Puya hamata',
    'Sugarcane',
    'British Soldiers Lichen',
    'Purple Saxifrage',
    'Sea Lavender',
    'Soft Rush',
    'Garden Rose',
    'African Marigold',
    'Easter Lily Cactus',
  ]) {
    const p = rules({ species, resolution: 128 })
    const [a, b] = [grow(p), grow(p)]
    assert.deepEqual(a.foliage.attributes.position.array, b.foliage.attributes.position.array, species)
    assert.deepEqual(a.foliage.attributes.color.array, b.foliage.attributes.color.array, species)
    const t = createTree(p),
      far = createMeshLOD(t, 0.2),
      near = t.children[1].geometry.boundingBox.getSize(new Vector3()),
      geometry = far.children[1].geometry
    geometry.computeBoundingBox()
    const reduced = geometry.boundingBox.getSize(new Vector3())
    assert.ok(geometry.index.count < t.children[1].geometry.index.count * 0.6, species)
    assert.ok(reduced.x > near.x * 0.7 && reduced.z > near.z * 0.7, species)
    far.dispose()
    t.dispose()
    for (const g of [a, b]) for (const mesh of [g.wood, g.foliage]) mesh.dispose()
  }
})
