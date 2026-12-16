import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { bakeCollars } from '../editor/bark-bake.js'

function strip() {
  const g = new BufferGeometry().setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3))
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0.5, 1, 1, 0, 0.5], 2))
  g.setAttribute('joint', new Float32BufferAttribute([0, 0, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0], 3))
  const solid = (...rgb) => ({
    image: {
      width: 16,
      height: 16,
      data: Uint8Array.from(
        Array(256)
          .fill([...rgb, 255])
          .flat(),
      ),
    },
  })
  return bakeCollars(g, {
    map: solid(160, 110, 65),
    normalMap: solid(128, 153, 252),
    roughnessMap: solid(223, 192, 0),
  })
}

test('unused collar atlas space cannot darken distant mips', () => {
  const [colour, normal, orm] = strip()
  assert.ok(colour.data.every((v, i) => v === [160, 110, 65, 255][i % 4]))
  assert.ok(orm.data.every((v, i) => v === [223, 192, 0, 255][i % 4]))
  assert.ok(normal.data.every((v, i) => i % 4 !== 3 || v === 255))
})

test('straightening a sloping strip preserves its normal at the child edge', () => {
  const [, normal] = strip()
  // The original V gradient is (0.5, 0.5); the atlas V gradient is (0, 0.5).
  // Half the green displacement must also appear in red after straightening.
  const i = 4 * (normal.width * (normal.height - 1) + Math.floor(normal.width / 2))
  assert.ok(Math.abs(normal.data[i] - 141) <= 1)
  assert.ok(Math.abs(normal.data[i + 1] - 153) <= 1)
})
