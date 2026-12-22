import { Color, Vector3 } from 'three'
import { frame } from './surfaces.js'
import { eye, palm, ray } from './wild-organs.js'

const up = new Vector3(0, 1, 0)

// Species whose habit, leaf and flower the shared templates cannot describe.
// Lengths are metres. Petal elevations e0 and e1 are radians over the plane of
// the flower: 1.5 follows the axis, 0 lies flat and negative values reflex.
const silver = new Color('#b7c8b4')
const wine = new Color('#7d1240')
const blush = new Color('#ffe3ee')
const cream = new Color('#d9e3a4')
const lemon = new Color('#eff0a0')
const orange = new Color('#f28a1c')

// Two-lipped corolla: a slim tube, a hooded upper lip, a broad notched lower lip.
function lipped(length, narrow, mouth, { hood = 0.42, lip = 0.6, throat, stamens = true } = {}) {
  return ({ organ, base, axis, r, colour, paint }) => {
    const side = axis.clone().cross(up).normalize(),
      top = side.clone().cross(axis).normalize()
    const end = organ.lathe(base, axis, [[0.4 * r, narrow * r], [length * 0.75 * r, narrow * 1.15 * r], [length * r, mouth * r]], colour, { sides: 7 })
    const petal = { axis, panel: 1, rows: 4, cols: 4 }
    organ.strip(end.clone().addScaledVector(top, mouth * 0.5 * r), top, hood * r, 0.2 * r, colour, { ...petal, shape: 'oval', pitch: 1.35, droop: 0.5, fold: -0.3 })
    const low = throat ? colour.clone().lerp(paint(throat), 0.6) : colour
    organ.strip(end.clone().addScaledVector(top, -mouth * 0.4 * r), top.clone().negate(), lip * r, 0.36 * r, low, { ...petal, cols: 6, shape: 'heart', notch: 0.2, pitch: 0.75, droop: 0.9 })
    for (const s of [-1, 1])
      organ.strip(end.clone().addScaledVector(side, s * mouth * 0.7 * r), side.clone().multiplyScalar(s), 0.28 * r, 0.13 * r, colour, { ...petal, rows: 3, cols: 2, shape: 'oval', pitch: 0.7, droop: 0.6 })
    if (stamens) for (const s of [-1, 1]) {
      const tip = end.clone().addScaledVector(axis, 0.55 * r).addScaledVector(top, 0.28 * r).addScaledVector(side, 0.05 * s * r)
      organ.curve([end, tip], 0.02 * r, 0.015 * r, colour, { sides: 3 })
      organ.ball(tip, axis, 0.04 * r, 0.05 * r, paint('#e8b04a'), 4, 2)
    }
  }
}
// Upright bells at the tip and in the uppermost leaf axils.
function bells({ point, axis, a, size, rng, inBud, show, flower, f }) {
  for (let k = 0; k < 6; k++) {
    const b = a + k * 2.4,
      tier = k < 3 ? 1 : 0.89
    const d = ray(b)
    const at = point(tier).addScaledVector(d, 0.006)
    const lean = d.multiplyScalar(k ? 0.42 : 0.08).add(axis).normalize()
    const mouth = flower(at, lean, b, size * (0.85 + 0.25 * rng()), f, !inBud && k !== 4)
    show(mouth, 0.04, lean)
  }
}

const rose = new Color('#d0508e')
const gold = new Color('#ffcc4a')
const soot = new Color('#1d1220')

const blotch = (c, t, x) => { if (t < 0.24 - 0.05 * x * x) c.lerp(soot, 0.92) }
// Irregular soft patches painted into a finely divided leaf.
const mottle = (hex, strength, scale = 260) => {
  const c = new Color(hex)
  return (col, t, x, y = 0) => {
    const u = x * 3.1 + 1.7,
      v = (y || t) * scale / 26
    const n = Math.sin(u * 2.3 + 1.9 * Math.sin(v * 1.3)) + Math.sin(v * 1.7 + 2.1 * Math.sin(u * 1.9))
    if (n > 0.35) col.lerp(c, strength * Math.min(1, (n - 0.35) * 2))
  }
}
// A floating pad: nearly circular, with the slit behind the petiole.
const pad = Array.from({ length: 17 }, (_, i) => {
  const a = Math.PI - 0.13 - ((Math.PI - 0.13) * i) / 16
  return [Math.sin(a) * (i ? 1 : 0.97), Math.cos(a) * (i ? 1 : 0.97)]
})
pad.unshift([0, 0])

const sunflower = (r, n, hex) => ({ r, petals: [{ n, w: 0.095, shape: 'ray', e0: 0.12, e1: -0.08, from: 0.28, rows: 4, cols: 2, ragged: 0.15 }],
  disc: [0.32, 0.16, hex, 20], calyx: { n: 9, len: 0.46, w: 0.12, e0: 0.2, e1: 0.1 }, bud: [0.3, 0.24], fruit: [0.36, 0.2, '#6b5236'] })
// Goldenrod heads: a few short rays round a tiny disc.
const goldHead = (r) => ({ r, petals: [{ n: 6, w: 0.2, shape: 'ray', e0: 0.35, e1: 0, from: 0.2, rows: 2, cols: 1, ragged: 0.4, stir: 0.5 }],
  button: [0.34, 0.36, '#f6c81c'], bud: [0.26, 0.4], fruit: [0.5, 0.6, '#d8c49c'] })

// Pea flower: an upright banner over two wings that hide the keel.
function pea(size) {
  return ({ organ, base, axis, r, colour, rng, paint }) => {
    const side = axis.clone().cross(up).normalize(),
      top = side.clone().cross(axis).normalize()
    const petal = { axis, panel: 1, rows: 4, cols: 2 }
    const pale = colour.clone().lerp(paint('#f3e6ff'), 0.35 + 0.3 * rng())
    organ.strip(base.clone().addScaledVector(axis, 0.16 * r), top, 0.78 * r, size * 0.8 * r, pale, { ...petal, rows: 3, shape: 'oval', pitch: 1.05, droop: 0.9, fold: -0.3 })
    for (const s of [-1, 1])
      organ.strip(base.clone().addScaledVector(side, 0.05 * s * r), axis, 0.92 * r, 0.24 * r, colour, { ...petal, axis: side.clone().multiplyScalar(s), shape: 'oval', pitch: 0.28, droop: 0.55 })
  }
}
function poppyBud({ organ, point, a, size, green, stemColour }) {
  const top = point(1),
    d = ray(a),
    l = 0.03 * size
  const crown = top.clone().addScaledVector(d, l * 0.6).addScaledVector(up, l)
  const end = top.clone().addScaledVector(d, l * 1.2).addScaledVector(up, l * 0.35)
  organ.curve([top, crown, end], 0.0012, 0.0011, stemColour, { steps: 7 })
  organ.ball(end.clone().addScaledVector(up, -0.009 * size), up, 0.0065 * size, 0.0115 * size, green, 8, 6)
}
// One continuous spathe: a fluted tube whose back runs on into the hood.
function pulpit({ organ, point, a, size, petalColour, stemColour, paint, inBud, seed, show, rng }) {
  const base = point(1),
    f = ray(0.35 * Math.sin(a) + 1.2),
    s = f.clone().cross(up).negate()
  const pale = paint('#b9cf86')
  if (seed) {
    for (let k = 0; k < 46; k++) {
      const d = ray(k * 2.4)
      organ.ball(base.clone().addScaledVector(d, 0.012).addScaledVector(up, 0.001 * k), d, 0.0062, 0.0062, paint('#c8402a'), 5, 3)
    }
    show(base, 0.05, f)
    return
  }
  const rows = 26,
    cols = 20,
    tall = 0.115 * size
  organ.grid(rows, cols, 1, (t, u, j, i) => {
    const open = t < 0.5 ? 1 : Math.max(0.015, 1 - ((t - 0.5) / 0.5) ** 1.15)
    const h = Math.max(0, (t - 0.56) / 0.44),
      bend = 2.05 * h * h * (inBud ? 0.6 : 1) + 0.5 * h
    // Integrate the bend of the hood along its spine.
    const spine = Math.min(t, 0.56) * tall
    let rise = 0, reach = 0
    const n = 10
    for (let k = 0; k < n; k++) {
      const q = (h * (k + 0.5)) / n,
        e = 2.05 * q * q * (inBud ? 0.6 : 1) + 0.5 * q
      rise += (Math.cos(e) * h * 0.085 * size) / n
      reach += (Math.sin(e) * h * 0.085 * size) / n
    }
    const radius = size * (t < 0.5 ? 0.0085 + 0.016 * t : 0.0165 * (1 + 0.55 * Math.sin(Math.PI * Math.min(1, h * 1.15))))
    const arc = (2 * u - 1) * Math.PI * open
    const back = f.clone().negate().multiplyScalar(Math.cos(bend)).addScaledVector(up, Math.sin(bend))
    const flare = t > 0.4 && t < 0.62 ? 1 + 0.35 * Math.max(0, -Math.cos(arc)) * (1 - Math.abs(t - 0.5) / 0.12) : 1
    const pos = base.clone().addScaledVector(up, spine + rise).addScaledVector(f, reach)
      .addScaledVector(back, radius * flare * Math.cos(arc)).addScaledVector(s, radius * flare * Math.sin(arc))
    const c = (i % 4 === 0 ? pale : i % 4 === 2 && t < 0.62 ? pale : petalColour).clone().multiplyScalar(0.85 + 0.25 * t)
    return [pos, c]
  })
  organ.curve([base, base.clone().addScaledVector(up, 0.6 * tall), base.clone().addScaledVector(up, 0.86 * tall)], 0.0032, 0.0046, paint('#8a7a44'), { sides: 7, steps: 5 })
  organ.ball(base.clone().addScaledVector(up, 0.86 * tall), up, 0.0047, 0.006, paint('#8a7a44'), 7, 4)
  show(base.clone().addScaledVector(up, 0.75 * tall), 0.085, f)
}
// Swollen two-lipped tube with a beaked upper lip closing over the lower one.
function turtle({ organ, base, axis, r, colour, paint }) {
  const side = axis.clone().cross(up).normalize(),
    top = side.clone().cross(axis).normalize()
  const end = organ.lathe(base, axis, [[0.1 * r, 0.14 * r], [0.5 * r, 0.34 * r], [1 * r, 0.42 * r], [1.4 * r, 0.4 * r]], colour, { sides: 9 })
  const petal = { axis, panel: 1, rows: 6, cols: 6, shape: 'oval' }
  organ.strip(end.clone().addScaledVector(top, 0.38 * r).addScaledVector(axis, -0.35 * r), top, 0.95 * r, 0.44 * r, colour, { ...petal, pitch: 1.75, droop: -0.85, fold: -0.5 })
  organ.strip(end.clone().addScaledVector(top, -0.34 * r).addScaledVector(axis, -0.2 * r), top.clone().negate(), 0.72 * r, 0.4 * r, colour, { ...petal, pitch: 1.5, droop: 0.9, fold: -0.35, notch: 0.12 })
  organ.ball(end, axis, 0.3 * r, 0.06 * r, paint('#8d8a4c'), 8, 3)
}
// Inflated penstemon tube with two short upper lobes and three lower ones.
function trumpet(organ, base, axis, r, colour, vein) {
  const side = axis.clone().cross(up).normalize(),
    top = side.clone().cross(axis).normalize()
  const end = organ.lathe(base, axis, [[0, 0.13 * r], [0.45 * r, 0.17 * r], [0.9 * r, 0.36 * r], [1.5 * r, 0.42 * r]], colour, { sides: 9, shade: (c, t, u, i) => { if (i % 3 === 0 && t > 0.4) c.lerp(vein, 0.5) } })
  for (const [k, a] of [0.55, -0.55, 2.2, Math.PI, -2.2].entries()) {
    const d = top.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a))
    organ.strip(end.clone().addScaledVector(d, 0.38 * r), d, (k < 2 ? 0.34 : 0.42) * r, 0.23 * r, colour, { axis, panel: 1, shape: 'round', pitch: k < 2 ? 1.1 : 0.75, droop: 0.7, rows: 4, cols: 2 })
  }
}
// Three veined falls with a yellow signal, three upright standards, three styles.
function iris({ organ, base, axis, around, spin, r, colour, paint }) {
  const signal = paint('#ffd23c'),
    dark = colour.clone().multiplyScalar(0.42),
    pale = paint('#f1eaff')
  organ.lathe(base, axis, [[-0.3 * r, 0.05 * r], [-0.1 * r, 0.09 * r], [0.05 * r, 0.06 * r]], paint('#6d8a58'), { sides: 6 })
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * 2 * Math.PI) / 3,
      d = around(a),
      e = around(a + Math.PI / 3)
    organ.strip(base, d, 1.12 * r, 0.33 * r, colour, { axis, panel: 1, shape: 'wedge', pitch: 0.75, droop: 1.75, rows: 11, cols: 8, fold: 0.1, ripple: 0.05, shade: (c, t, x) => {
      if (t < 0.2) c.lerp(dark, 0.4)
      const mark = Math.max(0, 1 - Math.hypot((t - 0.36) / 0.17, x / 0.5))
      if (Math.abs(x) > 0.05 && Math.round((x + 1) * 4) % 2) c.lerp(t < 0.62 ? pale : dark, t < 0.62 ? 0.32 : 0.35)
      c.lerp(signal, Math.min(1, 1.7 * mark))
    } })
    organ.strip(base, e, 0.86 * r, 0.17 * r, colour, { axis, panel: 1, shape: 'obovate', pitch: 1.3, droop: 0.3, rows: 6, cols: 4, fold: 0.25 })
    organ.strip(base.clone().addScaledVector(axis, 0.03 * r), d, 0.58 * r, 0.12 * r, colour.clone().lerp(pale, 0.35), { axis, panel: 1, shape: 'strap', pitch: 0.9, droop: 0.75, rows: 6, cols: 4, fold: -0.4 })
  }
}
// Loose star-lobed disc florets with long forked styles.
function florets({ organ, base, axis, around, r, colour, vary }) {
  const top = base.clone().addScaledVector(axis, 1.42 * r)
  for (let k = 0; k < 13; k++) {
    const d = around(k * 2.4),
      q = 0.3 * Math.sqrt(k / 13)
    const mouth = top.clone().addScaledVector(d, (q * 1.7 + 0.05) * r).addScaledVector(axis, 0.55 * r * vary(0.3))
    const out = d.clone().multiplyScalar(q * 2.2).add(axis).normalize()
    organ.curve([top.clone().addScaledVector(d, q * r), mouth], 0.05 * r, 0.08 * r, colour, { sides: 4 })
    const ring = frame(out)
    for (let j = 0; j < 5; j++) organ.strip(mouth, ring(j * 1.257), 0.3 * r, 0.05 * r, colour, { axis: out, panel: 1, shape: 'lance', pitch: 0.5, droop: 0.9, rows: 2, cols: 1 })
    organ.curve([mouth, mouth.clone().addScaledVector(out, 0.6 * r).addScaledVector(d, 0.12 * r)], 0.022 * r, 0.012 * r, colour.clone().multiplyScalar(1.3), { sides: 3 })
  }
}
// Milkweed umbels droop from the upper axils while the leafy tip grows on.
function axillary({ umbel, point, a, size }) {
  for (let k = 0; k < 4; k++) {
    const b = a + 0.8 + k * 2.2,
      node = point(0.98 - 0.082 * k)
    umbel(node, b, 0.055 * (1 - 0.1 * (k === 0)), { n: 62, reach: 0.035, low: -0.4, pack: 0.95, loose: 0.1, closed: k < 1 ? 0.5 : 0.08, girth: 0.0007, zoom: 1.5 }, size)
  }
}

const strap = { shape: 'strap', fold: 0.35, rows: 9 }
const fern = (len, extra) => ({ len, pairs: 5, rank: 2, inner: 3, branch: 0.42, girth: 0.0012,
  leaflet: { len: len * 0.16, w: len * 0.021, shape: 'lance', rows: 2, cols: 1, fold: 0 }, ...extra })
// A leaf of three cut leaflets, as in anemones and columbines.
const cutLeaflet = (len, lobes = 3, depth = 0.42, extra) => ({ len, outline: palm(lobes, depth, { arc: 1.35, point: 1.3, teeth: 0.1, back: 0.86, steps: 6 }),
  palmate: true, nerve: 0.1, rings: 2, cup: 0.3, ...extra })

export const wildPlans = {
  Pigface: {
    stems: 9, stature: 0.62, uneven: 0.35, splay: 0.92, root: 0.1, creep: 0.72, curl: 0.85, girth: 0.0032, stemColour: '#a8624a', bow: 0.3,
    leaves: [{ n: 8, from: 0.14, to: 0.95, whorl: 2, taper: 0.1, leaf: { len: 0.052, w: 0.0046, thick: 1, shape: 'strap', pitch: 0.55, droop: -0.75, roll: 0.3, rows: 5, colour: '#74a86c', edge: '#c0604a' } }],
    head: { type: 'single', lean: 0.5 },
    flower: { r: 0.027, petals: [
      { n: 34, w: 0.055, shape: 'ray', e0: 0.42, e1: 0.05, from: 0.16, rows: 4, cols: 1, ragged: 0.25, stir: 0.3 },
      { n: 28, w: 0.05, shape: 'ray', e0: 0.75, e1: 0.4, len: 0.82, from: 0.14, rows: 4, cols: 1, ragged: 0.3, stir: 0.3 }],
    disc: [0.2, 0.13, '#f0d25c', 44], calyx: { n: 5, len: 0.5, w: 0.13, e0: 0.5, e1: 1, colour: '#74a86c' } },
  },
  'Common Camas': {
    stems: 4, stature: 0.93, uneven: 0.22, girth: 0.0032, root: 0.15, splay: 0.3, bow: 0.05,
    basal: { n: 11, crowns: 3, leaf: { ...strap, len: 0.36, w: 0.0062, pitch: 1.35, droop: 1.1, roll: 0.5 } },
    head: { type: 'raceme', n: 22, from: 0.6, len: 0.016, rise: 0.35, buds: 0.28, taper: 0.3, bract: { len: 0.018, w: 0.0014, pitch: 0.9, rows: 3, cols: 1 } },
    flower: { r: 0.024, petals: [{ n: 6, w: 0.13, shape: 'lance', e0: 0.42, e1: -0.05, rows: 5, cols: 2, ragged: 0.2 }],
      stamens: { n: 6, len: 0.4, spread: 0.36, ring: true, colour: '#8f8cf0', anther: '#ffd23c', fat: 0.05 }, pistil: [0.09, 0.2, '#7ba04a'], bud: [0.13, 0.42] },
  },
  'Wood Anemone': {
    stems: 9, stature: 0.93, uneven: 0.35, girth: 0.0011, fine: 0.8, root: 0.62, splay: 0.35, curl: 1, bow: 0.14, stemColour: '#8a6a4c',
    leaves: [{ at: 0.68, n: 1, whorl: 3, leaf: { len: 0.004, petiole: 0.012, stand: 0.2, ternate: true, angle: 1.05, leaflet: cutLeaflet(0.026, 3, 0.55, { droop: 0.3 }) } }],
    head: { type: 'single', lean: 0.75 },
    flower: { r: 0.0185, petals: [{ n: 6, w: 0.31, shape: 'round', e0: 0.42, e1: 0.02, ragged: 0.14, cols: 4, from: 0.04 }],
      stamens: { n: 24, len: 0.3, spread: 0.32, colour: '#f4f1d8', anther: '#ffcb2e', fat: 0.04 }, pistil: [0.1, 0.16, '#a4bd4a'] },
  },
  'Crown Anemone': {
    stems: 5, stature: 0.93, uneven: 0.3, girth: 0.0026, fine: 0.8, root: 0.12, splay: 0.45, bow: 0.12,
    basal: { n: 11, leaf: { petiole: 0.05, stand: 1, ...fern(0.09, { pairs: 3, inner: 4, branch: 0.5, start: 0.3, leaflet: { len: 0.024, w: 0.0036, shape: 'lance', rows: 3, cols: 1, fold: 0 } }) }, fan: 0.7 },
    leaves: [{ at: 0.74, n: 1, whorl: 5, leaf: { len: 0.032, w: 0.009, pitch: 0.5, droop: 0.3, lobes: 3, depth: 0.75, sweep: 1.1, fold: 0.1 } }],
    head: { type: 'single', lean: 0.4 },
    flower: { r: 0.036, petals: [{ n: 7, w: 0.38, shape: 'round', e0: 0.85, e1: 0.1, ragged: 0.14, shade: eye('#fbe3df', 0.13, 0.12) }],
      disc: [0.13, 0.17, '#221730', 20], stamens: { n: 34, len: 0.22, spread: 0.36, colour: '#3a2a52', anther: '#1d1733', fat: 0.032 } },
  },
  'Hoary Sunray': {
    stems: 9, stature: 0.93, uneven: 0.35, girth: 0.0014, fine: 0.8, root: 0.2, splay: 0.62, bow: 0.16, stemColour: '#aeb5a0',
    basal: { n: 110, crowns: 9, fan: 0.9, leaf: { len: 0.085, w: 0.0026, shape: 'linear', pitch: 0.95, droop: 0.7, rows: 4, cols: 1, colour: '#cbd8c8' } },
    leaves: [{ n: 6, from: 0.06, to: 0.5, leaf: { len: 0.04, w: 0.0014, shape: 'linear', pitch: 1.1, droop: 0.3, rows: 3, cols: 1, colour: '#cbd8c8' } }],
    head: { type: 'single', lean: 0.45 },
    flower: { r: 0.0175, petals: [
      { n: 17, w: 0.13, shape: 'tepal', e0: 0.3, e1: -0.05, from: 0.2, rows: 4, cols: 2, ragged: 0.2 },
      { n: 15, w: 0.12, shape: 'tepal', e0: 0.62, e1: 0.25, len: 0.72, from: 0.18, rows: 4, cols: 2, ragged: 0.2 },
      { n: 13, w: 0.13, shape: 'tepal', e0: -0.1, e1: -0.3, len: 0.6, from: 0.1, rows: 3, cols: 2, colour: '#f4e8d4' }],
    disc: [0.29, 0.12, '#f0b51c', 36] },
  },
  'Sulphur Cosmos': {
    stems: 5, stature: 0.93, uneven: 0.25, girth: 0.0038, root: 0.14, splay: 0.5, bow: 0.06,
    leaves: [{ n: 6, from: 0.08, to: 0.7, whorl: 2, taper: 0.55, leaf: { petiole: 0.03, stand: 0.7, len: 0.12, pairs: 3, girth: 0.0014, pitch: 0.55, start: 0.25, angle: 0.95,
      leaflet: { len: 0.058, w: 0.0095, lobes: 3, depth: 0.72, sweep: 1.2, fold: 0.08 } } }],
    branches: { n: 4, from: 0.45, to: 0.78, len: 0.3, rise: 1.15, size: 0.9 },
    head: { type: 'single', lean: 0.55 },
    flower: { r: 0.031, petals: [
      { n: 8, w: 0.27, shape: 'wedge', e0: 0.25, e1: 0, from: 0.12, fringe: 0.07, cols: 4, rows: 4 },
      { n: 6, w: 0.24, shape: 'wedge', e0: 0.55, e1: 0.25, len: 0.72, from: 0.1, fringe: 0.07, cols: 4, rows: 4 }],
    disc: [0.17, 0.12, '#eda21c', 14], calyx: { n: 8, len: 0.32, w: 0.06, e0: 0.4, e1: 0.8 } },
  },
  'Wild Columbine': {
    stems: 4, stature: 0.93, uneven: 0.3, girth: 0.0024, root: 0.16, splay: 0.5, bow: 0.12, stemColour: '#8a6a50',
    basal: { n: 9, crowns: 2, fan: 0.6, leaf: { petiole: 0.13, stand: 1, len: 0.034, girth: 0.0013, ternate: true, angle: 1.15, pitch: 0.4,
      rank: 2, branch: 1.05, inner: 1, leaflet: cutLeaflet(0.036, 3, 0.3, { len: 0.036 }) } },
    leaves: [{ n: 3, from: 0.3, to: 0.72, taper: 0.7, leaf: { petiole: 0.03, stand: 0.8, len: 0.018, ternate: true, angle: 1.1, leaflet: cutLeaflet(0.034, 3, 0.35) } }],
    branches: { n: 3, from: 0.55, to: 0.8, len: 0.13, rise: 1, size: 0.95 },
    head: { type: 'single', nod: 0.95, crook: 0.026, face: 0.25, zoom: 1.9 },
    flower: { r: 0.021, draw: ({ organ, base, axis, around, spin, r, colour, paint, vary }) => {
      const yellow = paint('#ffd95e')
      for (let i = 0; i < 5; i++) {
        const d = around(spin + (i * 2 * Math.PI) / 5),
          e = around(spin + ((i + 0.5) * 2 * Math.PI) / 5)
        const mouth = base.clone().addScaledVector(d, 0.2 * r).addScaledVector(axis, 0.15 * r)
        const tip = mouth.clone().addScaledVector(axis, -1.25 * r).addScaledVector(d, 0.1 * r)
        organ.curve([mouth, mouth.clone().lerp(tip, 0.55).addScaledVector(d, 0.05 * r), tip], 0.15 * r, 0.035 * r, colour, { sides: 6, steps: 4 })
        organ.ball(tip, axis, 0.055 * r, 0.055 * r, colour, 5, 3)
        organ.strip(mouth, d, 0.36 * r, 0.19 * r, yellow, { axis, panel: 1, shape: 'obovate', pitch: 1.2, droop: 0.3, rows: 4, cols: 2 })
        organ.strip(base.clone().addScaledVector(e, 0.16 * r), e, 0.72 * r * vary(0.1), 0.2 * r, colour, { axis, panel: 1, shape: 'oval', pitch: 0.75, droop: 0.4, rows: 5, cols: 2 })
      }
      for (let k = 0; k < 14; k++) {
        const tip = base.clone().addScaledVector(axis, (0.75 + 0.25 * (k % 3) * 0.6) * r).addScaledVector(around(k * 2.4), 0.13 * r)
        organ.curve([base, tip], 0.012 * r, 0.01 * r, yellow, { sides: 3 })
        organ.ball(tip, axis, 0.035 * r, 0.05 * r, yellow, 4, 2)
      }
    } },
  },
  'Cretan Sowbread': {
    stems: 5, stature: 0.86, uneven: 0.3, girth: 0.0009, fine: 0.85, root: 0.12, splay: 0.45, curl: 1.6, bow: 0.2, stemColour: '#8c5a50',
    basal: { n: 11, fan: 0.5, ring: 0.006, leaf: { petiole: 0.055, stand: 0.45, arch: 0.4, len: 0.044, outline: 'heart', width: 1.1, pitch: 0.12, droop: 0.35, roll: 0.35, teeth: 0.05, cup: 0.18, stalkColour: '#8c5a50',
      // Silver hastate band between a dark centre and a dark rim.
      rings: 6, shade: (c, t) => { if (t > 0.42 && t < 0.86) c.lerp(silver, 0.5) } } },
    head: { type: 'single', nod: 0.9, crook: 0.012, face: 0.3, colour: '#8c5a50', zoom: 1.7 },
    flower: { r: 0.021, tube: [[-0.02, 0.05], [0.1, 0.17], [0.27, 0.2], [0.3, 0.18]],
      petals: [{ n: 5, w: 0.19, shape: 'tepal', e0: -0.95, e1: -1.62, from: 0.17, rows: 7, cols: 4, fold: 0.18, roll: 0.45, stir: 0.2, ragged: 0.12 }],
      calyx: { n: 5, len: 0.2, w: 0.06, e0: 0.9, e1: 1.3, colour: '#7d6a4c' }, pistil: [0.035, 0.36, '#c9a26a'] },
  },
  'Japanese Anemone': {
    stems: 4, stature: 0.93, uneven: 0.22, girth: 0.0034, root: 0.16, splay: 0.42, bow: 0.05, stemColour: '#6b6c48',
    basal: { n: 12, crowns: 2, fan: 0.6, leaf: { petiole: 0.2, stand: 1, girth: 0.0022, len: 0.016, ternate: true, angle: 1.05, pitch: 0.3, leaflet: cutLeaflet(0.088, 3, 0.26, { width: 0.95 }) } },
    leaves: [{ at: 0.62, n: 1, whorl: 3, leaf: { petiole: 0.012, stand: 0.5, len: 0.055, outline: palm(3, 0.35, { arc: 1.3, teeth: 0.1, steps: 8 }), palmate: true, nerve: 0.1 } }],
    branches: { n: 4, from: 0.62, to: 0.84, len: 0.2, rise: 1.15, size: 0.92 },
    head: { type: 'cyme', n: 2, len: 0.055, rise: 1, closed: 0.5 },
    flower: { r: 0.029, petals: [{ n: 6, w: 0.42, shape: 'round', e0: 0.45, e1: 0, ragged: 0.16, from: 0.03 }],
      disc: [0.1, 0.13, '#93a544', 0], stamens: { n: 16, len: 0.2, spread: 0.3, colour: '#f3dd7a', anther: '#ffc02a', fat: 0.033 }, bud: [0.3, 0.3] },
  },
  'Himalayan Blue Poppy': {
    stems: 3, stature: 0.93, uneven: 0.25, girth: 0.0048, root: 0.18, splay: 0.4, bow: 0.05, stemColour: '#8d9355',
    basal: { n: 13, crowns: 3, fan: 0.8, leaf: { len: 0.24, w: 0.028, shape: 'spoon', pitch: 0.85, droop: 0.95, teeth: 0.07, rows: 16, cols: 4, fold: 0.18, ripple: 0.06, colour: '#66844a' } },
    leaves: [{ n: 4, from: 0.14, to: 0.62, taper: 0.35, leaf: { len: 0.17, w: 0.021, shape: 'lance', pitch: 0.75, droop: 0.8, teeth: 0.07, rows: 12, fold: 0.2, colour: '#66844a' } },
      { at: 0.76, n: 1, whorl: 3, leaf: { len: 0.1, w: 0.014, pitch: 0.5, droop: 0.7, rows: 8, colour: '#66844a' } }],
    head: { type: 'cyme', n: 2, len: 0.12, rise: 1.05, tilt: 0.35, stagger: 0.12, closed: 0.6 },
    flower: { r: 0.052, petals: [{ n: 4, w: 0.55, shape: 'round', e0: 0.6, e1: 0.05, rows: 7, cols: 6, ripple: 0.06, from: 0.02 }],
      stamens: { n: 46, len: 0.26, spread: 0.3, colour: '#e8edf0', anther: '#ffb928', fat: 0.026, thin: 0.006 }, pistil: [0.07, 0.3, '#7d9a4a'], bud: [0.26, 0.32, '#7c7a42'] },
  },
  'Drumstick Primrose': {
    stems: 4, stature: 0.86, uneven: 0.25, girth: 0.0025, fine: 0.85, root: 0.18, splay: 0.4, bow: 0.05, stemColour: '#a5b37a',
    basal: { n: 15, crowns: 2, fan: 0.9, leaf: { len: 0.13, w: 0.02, shape: 'spoon', pitch: 0.75, droop: 0.95, teeth: 0.06, rows: 14, cols: 4, fold: 0.12, ripple: 0.14 } },
    head: { type: 'umbel', n: 52, even: true, reach: 0.016, low: -0.55, pack: 0.95, loose: 0.12, hub: 0.007, closed: 0.02, rays: false, zoom: 1.6 },
    flower: { r: 0.0085, tube: [[-0.7, 0.13], [0, 0.17]], petals: [{ n: 5, w: 0.36, shape: 'wedge', e0: 0.4, e1: 0.05, notch: 0.3, rows: 3, cols: 2, from: 0.1, shade: eye('#fff0a0', 0.05, 0.3) }], bud: [0.2, 0.3] },
  },
  'Wild Garlic': {
    stems: 5, stature: 0.88, uneven: 0.2, girth: 0.0023, fine: 0.85, root: 0.14, splay: 0.5, bow: 0.08, stemColour: '#6d8a5c',
    basal: { n: 26, crowns: 5, fan: 0.6, leaf: { ...strap, len: 0.27, w: 0.0036, pitch: 1.2, droop: 1.15, colour: '#5f8d6d' } },
    head: { type: 'umbel', n: 14, reach: 0.032, low: 0.2, pack: 1, loose: 0.25, bracts: { n: 2, r: 0.016, w: 0.22, e0: -0.2, e1: -0.9 }, zoom: 1.5 },
    flower: { r: 0.0125, tube: [[-0.95, 0.07], [-0.5, 0.13], [0, 0.15]], petals: [{ n: 6, w: 0.17, shape: 'tepal', e0: 0.55, e1: 0, rows: 4, cols: 2, from: 0.09 }],
      disc: [0.16, 0.09, '#efb8e8', 0], bud: [0.14, 0.45] },
  },
  'Prairie Crocus': {
    stems: 5, stature: 0.9, uneven: 0.35, girth: 0.0019, fine: 0.9, root: 0.18, splay: 0.42, bow: 0.1, stemColour: '#a3a08a',
    basal: { n: 9, fan: 0.6, crowns: 2, leaf: { petiole: 0.03, stand: 0.8, ...fern(0.052, { pairs: 3, inner: 4, branch: 0.55, start: 0.2, leaflet: { len: 0.013, w: 0.0014, shape: 'lance', rows: 3, cols: 1, fold: 0, colour: '#8fa574' } }) } },
    leaves: [{ at: 0.66, n: 2, whorl: 7, taper: 0, leaf: { len: 0.032, w: 0.0016, shape: 'linear', pitch: 1.1, droop: 0.5, rows: 4, cols: 1, colour: '#a6a78c' } }],
    head: { type: 'single', lean: 0.3 },
    flower: { r: 0.031, petals: [{ n: 6, w: 0.33, shape: 'tepal', e0: 1.2, e1: 0.6, rows: 7, from: 0.05, ragged: 0.1 }],
      calyx: { n: 6, len: 0.4, w: 0.05, e0: 0.6, e1: 1, colour: '#a6a78c' },
      stamens: { n: 40, len: 0.3, spread: 0.3, colour: '#ffd45a', anther: '#ffb924', fat: 0.028 }, pistil: [0.07, 0.42, '#9a7bb8'] },
  },
  'Pink Everlasting': {
    stems: 13, stature: 0.93, uneven: 0.35, girth: 0.0013, fine: 0.8, root: 0.24, splay: 0.62, bow: 0.08, stemColour: '#8a8f62',
    leaves: [{ n: 9, from: 0.06, to: 0.78, taper: 0.4, leaf: { len: 0.045, w: 0.0014, shape: 'linear', pitch: 0.95, droop: 0.35, rows: 4, cols: 1 } }],
    head: { type: 'single', lean: 0.4 },
    flower: { r: 0.0265, petals: [
      { n: 15, w: 0.15, shape: 'tepal', e0: 0.3, e1: 0.02, from: 0.2, rows: 4, cols: 2 },
      { n: 13, w: 0.14, shape: 'tepal', e0: 0.6, e1: 0.25, len: 0.82, from: 0.18, rows: 4, cols: 2 },
      { n: 11, w: 0.13, shape: 'tepal', e0: 0.95, e1: 0.55, len: 0.6, from: 0.16, rows: 4, cols: 2, colour: '#ffd3ee' },
      { n: 10, w: 0.14, shape: 'tepal', e0: 0, e1: 0, len: 0.5, from: 0.05, rows: 3, cols: 2, colour: '#d9b08c' }],
    disc: [0.24, 0.1, '#e8b11c', 30] },
  },
  'Swan River Daisy': {
    stems: 13, stature: 0.93, uneven: 0.4, girth: 0.0012, fine: 0.7, root: 0.2, splay: 0.8, bow: 0.14, curl: 1.1,
    leaves: [{ n: 8, from: 0.05, to: 0.72, taper: 0.45, leaf: { len: 0.034, pairs: 4, rank: 1, pitch: 0.7, girth: 0.0006, angle: 0.8, start: 0.15, leaflet: { len: 0.015, w: 0.0006, shape: 'linear', rows: 2, cols: 1, fold: 0 } } }],
    branches: { n: 3, from: 0.35, to: 0.7, len: 0.1, rise: 1.05, size: 0.85, leaves: 2 },
    head: { type: 'single', lean: 0.5 },
    flower: { r: 0.0165, petals: [{ n: 16, w: 0.135, shape: 'ray', e0: 0.15, e1: -0.05, from: 0.22, rows: 4, cols: 2, shade: eye('#f5f0ff', 0.16, 0.16) }], disc: [0.27, 0.14, '#e7ad1c', 34] },
  },
  Tormentil: {
    stems: 12, stature: 0.9, uneven: 0.45, girth: 0.0011, fine: 0.6, root: 0.2, splay: 0.85, curl: 1.05, bow: 0.2, stemColour: '#8a7a48',
    leaves: [{ n: 6, from: 0.1, to: 0.9, taper: 0.35, leaf: { len: 0.003, ternate: true, angle: 0.95, pitch: 0.6, leaflet: { len: 0.021, w: 0.0045, shape: 'spoon', teeth: 0.2, rows: 7, cols: 1 } } }],
    branches: { n: 3, from: 0.45, to: 0.8, len: 0.055, rise: 0.9, size: 0.9, leaves: 1 },
    head: { type: 'single', lean: 0.55 },
    flower: { r: 0.0075, petals: [{ n: 4, w: 0.44, shape: 'heart', e0: 0.25, e1: 0.05, notch: 0.2, from: 0.12, rows: 5 }], disc: [0.13, 0.12, '#f2b20e', 8],
      stamens: { n: 8, len: 0.2, spread: 0.32, colour: '#f3c93a', anther: '#f0a80c', ring: true }, calyx: { n: 8, len: 0.62, w: 0.12, e0: 0.2, e1: 0.05 } },
  },
  'Barberton Daisy': {
    stems: 5, stature: 0.93, uneven: 0.3, girth: 0.0034, fine: 0.8, root: 0.16, splay: 0.55, bow: 0.14, stemColour: '#8a9560',
    basal: { n: 17, crowns: 2, fan: 0.9, leaf: { petiole: 0.05, stand: 0.75, len: 0.17, w: 0.032, shape: 'oval', pitch: 0.55, droop: 1.1, lobes: 6, depth: 0.42, sweep: 0.35, cols: 2, fold: 0.12 } },
    head: { type: 'single', lean: 0.4 },
    flower: { r: 0.045, petals: [
      { n: 26, w: 0.075, shape: 'ray', e0: 0.12, e1: -0.05, from: 0.2, rows: 4, cols: 2 },
      { n: 22, w: 0.07, shape: 'ray', e0: 0.38, e1: 0.15, len: 0.75, from: 0.18, rows: 3, cols: 2 }],
    disc: [0.24, 0.09, '#6b3216', 40], calyx: { n: 12, len: 0.42, w: 0.06, e0: 0.5, e1: 0.1 } },
  },
  'Japanese Wood Poppy': {
    stems: 6, stature: 0.93, uneven: 0.3, girth: 0.002, fine: 0.7, root: 0.2, splay: 0.5, bow: 0.12,
    basal: { n: 8, crowns: 3, fan: 0.5, leaf: { petiole: 0.09, stand: 0.95, len: 0.1, pairs: 2, pitch: 0.4, start: 0.42, angle: 1, even: true,
      leaflet: { len: 0.062, w: 0.018, shape: 'oval', teeth: 0.14, rows: 12, cols: 2, fold: 0.1 } } },
    leaves: [{ at: 0.7, n: 1, leaf: { petiole: 0.012, len: 0.055, pairs: 1, start: 0.6, angle: 1, leaflet: { len: 0.05, w: 0.015, shape: 'oval', teeth: 0.14, rows: 10 } } }],
    head: { type: 'single', lean: 0.55 },
    flower: { r: 0.024, petals: [{ n: 4, w: 0.42, shape: 'round', e0: 0.4, e1: 0.05, from: 0.03 }],
      stamens: { n: 34, len: 0.26, spread: 0.3, colour: '#ffd23a', anther: '#f79a12', fat: 0.034 }, pistil: [0.05, 0.32, '#9ab04a'], bud: [0.24, 0.34, '#7d9a55'] },
  },
  'Floating Water Primrose': {
    // Trailing shoots on the water, turning up at their leafy tips.
    stems: 9, stature: 0.62, uneven: 0.4, girth: 0.0022, root: 0.08, splay: 0.92, curl: 0.8, creep: 0.72, bow: 0.5, stemColour: '#a8644a',
    leaves: [{ n: 6, from: 0.12, to: 0.72, taper: 0.15, leaf: { petiole: 0.014, stand: 0.25, len: 0.042, w: 0.0105, shape: 'oval', pitch: 0.12, droop: 0.2, fold: 0.1, rows: 6 } },
      { n: 7, from: 0.8, to: 0.98, taper: 0.3, leaf: { petiole: 0.012, stand: 0.6, len: 0.036, w: 0.0098, shape: 'oval', pitch: 0.4, droop: 0.4, fold: 0.1, rows: 6 } }],
    head: { type: 'single', lean: 0.5 },
    flower: { r: 0.0185, petals: [{ n: 5, w: 0.33, shape: 'heart', e0: 0.3, e1: 0.02, notch: 0.12, from: 0.1 }],
      stamens: { n: 10, len: 0.24, spread: 0.26, ring: true, colour: '#f6dc58', anther: '#e8a51a', fat: 0.05 }, pistil: [0.07, 0.24, '#c9c04a'], calyx: { n: 5, len: 0.5, w: 0.1, e0: 0.25, e1: 0.05 } },
  },
  'Tree Dahlia': {
    stems: 4, stature: 0.9, uneven: 0.14, girth: 0.026, fine: 0.4, root: 0.26, splay: 0.42, bow: 0.05, stemColour: '#8f9a5e', sides: 9,
    leaves: [{ n: 5, from: 0.3, to: 0.84, whorl: 2, taper: 0.55, leaf: { petiole: 0.08, stand: 0.5, girth: 0.008, len: 0.62, pairs: 3, rank: 2, inner: 2, branch: 0.4, pitch: 0.45, droop: 0.9, start: 0.25, angle: 1,
      leaflet: { len: 0.15, w: 0.035, shape: 'oval', teeth: 0.1, rows: 5, fold: 0.1, droop: 0.6 } } }],
    branches: { n: 5, from: 0.76, to: 0.95, len: 0.42, rise: 0.8, size: 0.95 },
    head: { type: 'cyme', n: 3, len: 0.17, rise: 0.75, nod: 0.62, face: 0.75, girth: 0.004, closed: 0.3 },
    flower: { r: 0.09, petals: [{ n: 8, w: 0.23, shape: 'tepal', e0: 0.32, e1: 0, from: 0.1 }], disc: [0.13, 0.1, '#f2b41e', 14], bud: [0.22, 0.3] },
  },
  'Japanese Gentian': {
    stems: 6, stature: 0.86, uneven: 0.3, girth: 0.0028, root: 0.14, splay: 0.6, bow: 0.12, stemColour: '#7d6a48',
    leaves: [{ n: 9, from: 0.06, to: 0.94, whorl: 2, taper: 0.1, leaf: { len: 0.062, w: 0.0105, shape: 'lance', pitch: 0.45, droop: 0.7, fold: 0.22 } }],
    head: { type: 'heads', draw: bells },
    flower: { r: 0.022, calyx: { n: 5, len: 0.75, w: 0.08, e0: 1.25, e1: 1.1 }, tube: [[0, 0.12], [0.5, 0.24], [1.2, 0.36], [1.75, 0.42]], sides: 10,
      tubeShade: (c, t, u, i) => { if (i % 2) c.multiplyScalar(0.8); c.multiplyScalar(0.72 + 0.4 * t) },
      petals: [{ n: 5, w: 0.3, shape: 'tepal', e0: 1.1, e1: 0.3, len: 0.85, from: 0.38, rows: 5 }, { n: 5, w: 0.12, shape: 'tepal', e0: 1.1, e1: 0.8, len: 0.3, from: 0.38, shift: 0.5, rows: 3, cols: 2 }],
      disc: [0.3, 0.02, '#cfd3f7', 0], stamens: { n: 5, len: 0.3, spread: 0.12, colour: '#dfe3ff', anther: '#f3eec0' }, bud: [0.24, 1.1] },
  },
  'Chinese Pink': {
    stems: 9, stature: 0.93, uneven: 0.3, girth: 0.0017, fine: 0.7, root: 0.2, splay: 0.62, bow: 0.12,
    leaves: [{ n: 7, from: 0.05, to: 0.86, whorl: 2, taper: 0.45, leaf: { len: 0.055, w: 0.0036, shape: 'linear', pitch: 0.85, droop: 0.75, fold: 0.3, rows: 6 } }],
    branches: { n: 2, from: 0.6, to: 0.78, len: 0.07, rise: 1.1, size: 0.95 },
    head: { type: 'single', lean: 0.5 },
    flower: { r: 0.0205, calyx: { rows: [[-0.1, 0.05], [0, 0.13], [0.6, 0.15], [0.95, 0.12]], n: 4, len: 0.45, w: 0.09, e0: 1.2, e1: 1.3 },
      // Toothed blades on narrow claws, with a dark ring and dotted eye.
      petals: [{ n: 5, w: 0.62, shape: 'wedge', e0: 0.22, e1: -0.05, from: 0.08, fringe: 0.16, cols: 14, rows: 9, fold: 0.05,
        shade: (c, t, x) => { if (t > 0.26 && t < 0.4 + 0.04 * Math.cos(x * 9)) c.lerp(wine, 0.8); else if (t < 0.26) c.lerp(blush, 0.45) } }],
      stamens: { n: 7, len: 0.3, spread: 0.16, colour: '#f6cfe0', anther: '#c58bb5', fat: 0.04 }, bud: [0.13, 0.5] },
  },
  'Scarlet Sage': {
    stems: 6, stature: 0.94, uneven: 0.25, girth: 0.0032, root: 0.12, splay: 0.45, bow: 0.08, stemColour: '#6c5a40',
    leaves: [{ n: 6, from: 0.08, to: 0.62, whorl: 2, taper: 0.4, leaf: { petiole: 0.028, stand: 0.5, len: 0.058, outline: 'heart', width: 0.92, pitch: 0.05, droop: 0.5, teeth: 0.06, cup: 0.2 } }],
    head: { type: 'raceme', n: 36, whorl: 6, from: 0.56, len: 0.005, rise: 0.45, buds: 0.2, taper: 0.4, tilt: 0.3 },
    flower: { r: 0.021, calyx: { rows: [[0, 0.08], [0.35, 0.15], [0.55, 0.14]], n: 3, len: 0.3, w: 0.12, e0: 1.2, e1: 1, colour: '#8a4a42' }, draw: lipped(1.15, 0.12, 0.2), bud: [0.13, 0.5] },
  },
  Primrose: {
    stems: 11, stature: 0.72, uneven: 0.35, girth: 0.0009, fine: 0.85, root: 0.06, splay: 0.56, curl: 1.1, bow: 0.18, stemColour: '#b9b98a',
    basal: { n: 15, fan: 0.95, leaf: { len: 0.092, w: 0.0175, shape: 'spoon', pitch: 0.5, droop: 0.75, teeth: 0.06, rows: 16, cols: 4, fold: 0.14, ripple: 0.16, roll: 0.3 } },
    head: { type: 'single', lean: 0.65 },
    flower: { r: 0.0165, calyx: { rows: [[-0.75, 0.06], [-0.6, 0.12], [-0.12, 0.12]], n: 5, len: 0.2, w: 0.08, e0: 1.2, e1: 1 },
      petals: [{ n: 5, w: 0.54, shape: 'heart', e0: 0.12, e1: -0.04, notch: 0.2, from: 0.07, rows: 6, fold: 0.05, shade: eye('#f2c02c', 0.2, 0.14) }],
      disc: [0.075, 0.015, '#8a8a2e', 0], bud: [0.18, 0.4] },
  },
  'Pink Wood Sorrel': {
    stems: 12, stature: 0.86, uneven: 0.3, girth: 0.0012, fine: 0.8, root: 0.1, splay: 0.65, curl: 1.3, bow: 0.14, stemColour: '#9a8a62',
    basal: { n: 30, crowns: 4, fan: 0.7, leaf: { petiole: 0.085, stand: 0.95, girth: 0.0008, len: 0.001, ternate: true, angle: 2.09, pitch: 0.1, droop: 0.1,
      leaflet: { len: 0.021, w: 0.0115, shape: 'heart', notch: 0.3, rows: 5, cols: 4, fold: 0.22, droop: 0.35 } } },
    head: { type: 'umbel', n: 8, reach: 0.02, low: 0.25, closed: 0.35, up: 0.4, zoom: 1.4 },
    flower: { r: 0.0095, petals: [{ n: 5, w: 0.34, shape: 'wedge', e0: 1, e1: 0.15, from: 0.05, rows: 5, cols: 2, shade: eye('#c8568f', 0.1, 0.35) }], disc: [0.09, 0.14, '#b9cc5a', 0], bud: [0.14, 0.42], calyx: { n: 5, len: 0.4, w: 0.09, e0: 1.2, e1: 1 } },
  },
  'Madagascar Periwinkle': {
    stems: 8, stature: 0.88, uneven: 0.3, girth: 0.0021, root: 0.14, splay: 0.62, bow: 0.12, stemColour: '#8a5a50',
    leaves: [{ n: 8, from: 0.08, to: 0.97, whorl: 2, taper: 0.15, leaf: { petiole: 0.006, stand: 0.5, len: 0.058, w: 0.0125, shape: 'oval', pitch: 0.4, droop: 0.65, fold: 0.18, rows: 7, cols: 4,
      shade: (c, t, x) => { if (Math.abs(x) < 0.1) c.lerp(cream, 0.4) } } }],
    head: { type: 'cyme', n: 4, len: 0.016, rise: 0.7, tilt: 0.75, closed: 0.1, stagger: 0.03 },
    flower: { r: 0.0225, tube: [[-1.1, 0.05], [-0.2, 0.07], [0, 0.06]], petals: [{ n: 5, w: 0.52, shape: 'wedge', e0: 0.1, e1: -0.06, from: 0.05, roll: 0.12, fold: 0.03, rows: 6, shade: eye('#b81854', 0.1, 0.14) }],
      disc: [0.05, 0.02, '#f4e08a', 0], bud: [0.09, 0.6] },
  },
  'Gentiana sedifolia': {
    // A cushion of tiny crowded leaves with stemless stars.
    stems: 9, stature: 0.5, uneven: 0.4, girth: 0.0009, root: 0.36, splay: 0.36, curl: 1, bow: 0.1,
    basal: { n: 330, crowns: 46, fan: 0.3, ring: 0.005, leaf: { len: 0.0135, w: 0.0017, shape: 'lance', pitch: 0.95, droop: -0.2, rows: 3, cols: 2, fold: 0.3 } },
    leaves: [{ n: 8, from: 0.08, to: 0.86, whorl: 2, taper: 0, leaf: { len: 0.0105, w: 0.0017, shape: 'lance', pitch: 0.8, droop: -0.3, rows: 3, cols: 2, fold: 0.3 } }],
    head: { type: 'single', lean: 0.35 },
    flower: { r: 0.0105, calyx: { n: 5, len: 0.7, w: 0.09, e0: 1.3, e1: 1.2 }, tube: [[0, 0.1], [0.6, 0.17], [1, 0.25]],
      tubeShade: (c, t) => c.lerp(lemon, 0.4 + 0.3 * t),
      petals: [{ n: 5, w: 0.25, shape: 'lance', e0: 0.5, e1: 0.05, from: 0.2, rows: 5, cols: 4, shade: eye('#fbf3a2', 0.12, 0.3) }, { n: 5, w: 0.13, shape: 'lance', e0: 0.55, e1: 0.1, len: 0.6, shift: 0.5, from: 0.2, rows: 4, cols: 2, shade: eye('#fbf3a2', 0.2, 0.3) }],
      stamens: { n: 5, len: 0.22, spread: 0.12, colour: '#f1e689', anther: '#f0dc50', fat: 0.05 }, bud: [0.13, 0.7] },
  },
  'Werneria nubigena': {
    // Stemless heads in rosettes of long strap leaves.
    stems: 3, stature: 0.52, uneven: 0.35, girth: 0.0042, fine: 0.9, root: 0.75, splay: 0.12, bow: 0.05, stemColour: '#a8a070',
    basal: { n: 30, crowns: 3, fan: 0.75, ring: 0.006, leaf: { ...strap, len: 0.11, w: 0.0045, pitch: 0.75, droop: 0.8, fold: 0.3 } },
    head: { type: 'single', lean: 0.45 },
    flower: { r: 0.03, petals: [{ n: 21, w: 0.092, shape: 'ray', e0: 0.2, e1: -0.05, from: 0.26, rows: 5, cols: 2, ragged: 0.2 }], disc: [0.31, 0.12, '#efb81c', 60], calyx: { rows: [[-0.35, 0.12], [-0.2, 0.28], [0, 0.32]], sides: 10 } },
  },
  'Gentianella hirculus': {
    stems: 7, stature: 0.86, uneven: 0.35, girth: 0.0014, root: 0.2, splay: 0.5, bow: 0.12, stemColour: '#7e7a3e',
    basal: { n: 34, crowns: 5, fan: 0.6, leaf: { len: 0.036, w: 0.0026, shape: 'lance', pitch: 0.8, droop: 0.5, rows: 5, cols: 2, fold: 0.25, colour: '#5e8040' } },
    leaves: [{ n: 4, from: 0.2, to: 0.85, whorl: 2, taper: 0.4, leaf: { len: 0.022, w: 0.0018, shape: 'linear', pitch: 1, droop: 0.4, rows: 4, cols: 2, colour: '#5e8040' } }],
    head: { type: 'single', nod: 0.12, crook: 0.012, face: 0.8, zoom: 1.7 },
    flower: { r: 0.015, calyx: { n: 5, len: 0.7, w: 0.1, e0: 1.3, e1: 1.2, colour: '#6e8a48' }, tube: [[0, 0.12], [0.35, 0.36], [0.75, 0.46]],
      petals: [{ n: 5, w: 0.38, shape: 'oval', e0: 1.45, e1: 1.25, len: 0.95, from: 0.44, shade: (c, t) => c.lerp(orange, 0.55 * t * t) }], sides: 10, bud: [0.28, 0.8] },
  },
  'Common Poppy': {
    stems: 8, stature: 0.9, uneven: 0.35, girth: 0.0021, fine: 0.7, root: 0.16, splay: 0.55, bow: 0.16, stemColour: '#8a9a62',
    basal: { n: 14, crowns: 3, fan: 0.7, leaf: { len: 0.15, w: 0.027, pitch: 0.8, droop: 0.9, lobes: 5, depth: 0.82, sweep: 0.9, fold: 0.12, colour: '#68853f' } },
    leaves: [{ n: 5, from: 0.12, to: 0.6, taper: 0.45, leaf: { len: 0.105, w: 0.027, pitch: 0.75, droop: 0.7, lobes: 4, depth: 0.82, sweep: 1, fold: 0.12, colour: '#68853f' } }],
    branches: { n: 1, from: 0.35, to: 0.35, len: 0.13, rise: 1.2 },
    armHead: { type: 'heads', draw: poppyBud },
    head: { type: 'single', lean: 0.6 },
    flower: { r: 0.042, petals: [
      { n: 2, w: 0.8, shape: 'wedge', e0: 0.55, e1: 0, from: 0.03, rows: 9, cols: 10, ripple: 0.09, fold: 0.16, shade: blotch },
      { n: 2, w: 0.66, shape: 'wedge', e0: 0.75, e1: 0.25, len: 0.92, from: 0.03, shift: 0.5, rows: 9, cols: 10, ripple: 0.1, fold: 0.18, shade: blotch }],
    stamens: { n: 40, len: 0.2, spread: 0.25, colour: '#2b1b30', anther: '#1f1526', fat: 0.026 }, pistil: [0.12, 0.26, '#a0a860'] },
  },
  'Large-leaved Lupine': {
    stems: 4, stature: 0.93, uneven: 0.24, girth: 0.0052, root: 0.14, splay: 0.38, bow: 0.05, stemColour: '#7a7f52',
    basal: { n: 10, crowns: 3, fan: 0.6, leaf: { petiole: 0.24, stand: 1.05, girth: 0.0026, fan: 13, leaflet: { len: 0.088, w: 0.0115, shape: 'lance', pitch: 0.35, droop: 0.6, fold: 0.25, rows: 6 } } },
    leaves: [{ n: 4, from: 0.16, to: 0.55, taper: 0.5, leaf: { petiole: 0.1, stand: 0.7, girth: 0.002, fan: 11, leaflet: { len: 0.076, w: 0.0105, shape: 'lance', pitch: 0.35, droop: 0.6, fold: 0.25, rows: 6 } } }],
    head: { type: 'raceme', n: 161, whorl: 7, from: 0.58, len: 0.011, rise: 0.5, buds: 0.16, taper: 0.5, tilt: 0.62, even: true },
    flower: { r: 0.0265, draw: pea(0.45), bud: [0.2, 0.36] },
  },
  'Common Yarrow': {
    stems: 6, stature: 0.88, uneven: 0.28, girth: 0.0028, root: 0.18, splay: 0.46, bow: 0.07, stemColour: '#8f9b70',
    basal: { n: 22, crowns: 6, fan: 0.8, leaf: { petiole: 0.02, len: 0.14, pairs: 11, start: 0.12, angle: 1.05, pitch: 0.85, droop: 0.7, girth: 0.0012, leaflet: { len: 0.018, w: 0.0052, shape: 'oval', lobes: 3, depth: 0.88, sweep: 0.9, cols: 1, fold: 0.1 } } },
    leaves: [{ n: 7, from: 0.12, to: 0.82, taper: 0.55, leaf: { len: 0.085, pairs: 9, start: 0.08, angle: 1.05, pitch: 0.75, droop: 0.5, girth: 0.001, leaflet: { len: 0.014, w: 0.0042, shape: 'oval', lobes: 3, depth: 0.88, sweep: 0.9, cols: 1, fold: 0.1 } } }],
    head: { type: 'corymb', arms: 17, n: 7, reach: 0.044, cluster: 0.0095, lift: 0.3, dome: 0.16, depth: 0.045, girth: 0.0009, closed: 0.04 },
    flower: { r: 0.0052, petals: [{ n: 5, w: 0.42, shape: 'heart', e0: 0.15, e1: -0.1, from: 0.25, rows: 2, cols: 1, len: 0.85 }], button: [0.42, 0.36, '#efe2b4'], bud: [0.3, 0.4, '#d9d8b0'] },
  },
  Edelweiss: {
    stems: 6, stature: 0.86, uneven: 0.4, girth: 0.0012, fine: 0.9, root: 0.24, splay: 0.5, bow: 0.14, stemColour: '#c3cbb8',
    basal: { n: 26, crowns: 6, fan: 0.8, leaf: { len: 0.045, w: 0.0042, shape: 'spoon', pitch: 0.75, droop: 0.6, fold: 0.2, rows: 7, colour: '#a3b4a0' } },
    leaves: [{ n: 6, from: 0.1, to: 0.86, taper: 0.2, leaf: { len: 0.026, w: 0.0024, shape: 'strap', pitch: 0.75, droop: 0.4, fold: 0.2, rows: 5, colour: '#b4c2b0' } }],
    head: { type: 'single', lean: 0.5, zoom: 1.3 },
    // Woolly unequal bracts round a cluster of small button heads.
    flower: { r: 0.0215, petals: [
      { n: 9, w: 0.135, shape: 'lance', e0: 0.12, e1: -0.12, from: 0.1, ragged: 0.6, fold: 0.35, rows: 6, cols: 4, shade: (c, t, x) => c.multiplyScalar(0.93 + 0.07 * Math.sin(40 * t + 23 * x)) },
      { n: 6, w: 0.12, shape: 'lance', e0: 0.3, e1: 0.02, from: 0.08, len: 0.68, ragged: 0.4, shift: 0.5, fold: 0.35, rows: 5, cols: 4 }],
    draw: ({ organ, base, axis, around, spin, r, rng, paint }) => {
      for (let k = 0; k < 7; k++) {
        const at = base.clone().addScaledVector(around(spin + k * 1.047), k ? 0.215 * r : 0).addScaledVector(axis, (k ? 0.07 : 0.12) * r)
        organ.ball(at, axis, 0.115 * r, 0.11 * r, paint('#e9e6c8'), 9, 4)
        for (let j = 0; j < 9; j++) organ.ball(at.clone().addScaledVector(around(j * 2.4), 0.07 * r * Math.sqrt(j / 8)).addScaledVector(axis, 0.1 * r), axis, 0.024 * r, 0.03 * r, paint(j % 3 ? '#d9b93e' : '#8d7a35'), 4, 2)
      }
    } },
  },
  Fireweed: {
    stems: 5, stature: 0.93, uneven: 0.25, girth: 0.0045, root: 0.24, splay: 0.36, bow: 0.05, stemColour: '#8a5a4c',
    leaves: [{ n: 22, from: 0.06, to: 0.62, taper: 0.45, leaf: { len: 0.125, w: 0.0092, shape: 'lance', pitch: 0.45, droop: 0.6, fold: 0.15, rows: 5 } }],
    head: { type: 'raceme', n: 46, from: 0.62, len: 0.024, rise: 0.3, buds: 0.32, taper: 0.25, shrink: 0.6, girth: 0.0011, tilt: 0.1 },
    flower: { r: 0.021, petals: [{ n: 4, w: 0.36, shape: 'heart', e0: 0.2, e1: -0.02, notch: 0.1, from: 0.08, rows: 3, cols: 2 }, { n: 4, w: 0.09, len: 0.9, shape: 'lance', e0: 0.1, e1: -0.05, shift: 0.5, rows: 2, cols: 1, colour: '#93305f' }],
      stamens: { n: 6, len: 0.4, spread: 0.24, ring: true, colour: '#f3c9e6', anther: '#7b5a50', fat: 0.05 }, bud: [0.13, 0.4, '#a23b6a'] },
  },
  'Golden Peruvian Lily': {
    stems: 5, stature: 0.86, uneven: 0.25, girth: 0.0038, root: 0.16, splay: 0.46, bow: 0.08,
    leaves: [{ n: 16, from: 0.08, to: 0.88, taper: 0.15, leaf: { len: 0.085, w: 0.0085, shape: 'lance', pitch: 0.6, droop: 0.75, fold: 0.15, roll: 1.1 } }, { at: 0.97, n: 1, whorl: 5, leaf: { len: 0.06, w: 0.007, pitch: 0.4, droop: 0.5 } }],
    head: { type: 'cyme', n: 6, len: 0.06, rise: 0.75, tilt: 0.42, stagger: 0.005, closed: 0.12 },
    flower: { r: 0.038, calyx: { rows: [[-0.12, 0.04], [0, 0.1], [0.08, 0.07]] }, petals: [
      { n: 3, w: 0.27, shape: 'wedge', e0: 1.05, e1: 0.3, from: 0.04, rows: 7 },
      { n: 3, w: 0.15, shape: 'lance', e0: 1.1, e1: 0.4, len: 1.05, shift: 0.5, from: 0.03, rows: 14, cols: 6, shade: (c, t, x) => {
        if (t > 0.22 && t < 0.82 && Math.sin(31 * t + 9 * x) > 0.1 && Math.abs(Math.sin(5.5 * x)) > 0.3) c.lerp(wine, 0.85)
      } }],
    stamens: { n: 6, len: 0.72, spread: 0.2, ring: true, colour: '#f2a63a', anther: '#7a5a3a', fat: 0.032 }, bud: [0.14, 0.42] },
  },
  Bloodroot: {
    stems: 1, stature: 0.86, girth: 0.0021, fine: 0.8, root: 0, splay: 0.05, bow: 0.06, stemColour: '#a8886a',
    // The single blue-green leaf half wraps the flower stalk.
    basal: { n: 1, leaf: { petiole: 0.062, stand: 1.25, arch: 0.15, girth: 0.0024, stalkColour: '#a8886a', len: 0.064, outline: palm(7, 0.3, { arc: 2.75, point: 2.4, back: 0.82, steps: 8, teeth: 0.03 }), palmate: true, nerve: 0.16, rings: 5, pitch: 0.75, droop: 0.3, cup: 0.55, roll: 0.1 } },
    head: { type: 'single', lean: 0.3 },
    flower: { r: 0.0235, petals: [
      { n: 8, w: 0.17, shape: 'oval', e0: 0.32, e1: 0, from: 0.06, rows: 6 }, { n: 4, w: 0.15, shape: 'oval', e0: 0.55, e1: 0.15, len: 0.9, from: 0.05, shift: 0.5, rows: 6 }],
    stamens: { n: 26, len: 0.22, spread: 0.22, colour: '#f4e6a0', anther: '#f4b51e', fat: 0.032 }, pistil: [0.05, 0.28, '#a8b858'], fruit: [0.14, 0.6] },
  },
  Mayapple: {
    stems: 1, stature: 0.74, girth: 0.0048, fine: 0.85, root: 0, splay: 0.04, bow: 0.05, stemColour: '#9fb27a',
    leaves: [{ at: 0.985, n: 1, whorl: 2, leaf: { petiole: 0.115, stand: 0.75, arch: 0.1, girth: 0.0034, len: 0.135, outline: palm(7, 0.62, { arc: 2.95, point: 1.5, back: 0.86, steps: 8, teeth: 0.05 }), palmate: true, nerve: 0.14, rings: 4, pitch: 0.05, droop: 0.95, cup: -0.22, roll: 0.15 } }],
    head: { type: 'single', nod: 0.75, crook: 0.03, face: 0.75, zoom: 1.8 },
    flower: { r: 0.027, petals: [{ n: 4, w: 0.42, shape: 'round', e0: 0.75, e1: 0.25, from: 0.05 }, { n: 4, w: 0.38, shape: 'round', e0: 0.95, e1: 0.5, len: 0.88, from: 0.04, shift: 0.5 }],
      stamens: { n: 12, len: 0.34, spread: 0.26, ring: true, colour: '#f7ecb4', anther: '#f0c33a', fat: 0.05, long: 2.6 }, pistil: [0.14, 0.34, '#cfd36a'], fruit: [0.75, 0.95, '#d6c052'] },
  },
  'Jack-in-the-pulpit': {
    stems: 1, stature: 0.66, girth: 0.0052, fine: 0.75, root: 0, splay: 0.05, bow: 0.06, stemColour: '#8a8a5c',
    leaves: [{ at: 0.42, n: 1, whorl: 2, leaf: { petiole: 0.2, stand: 1.05, arch: 0.15, girth: 0.0038, len: 0.006, ternate: true, angle: 1.35, pitch: 0.2, leaflet: { len: 0.135, w: 0.042, shape: 'oval', pitch: 0.12, droop: 0.75, fold: 0.12, rows: 10, cols: 4 } } }],
    head: { type: 'heads', draw: pulpit },
    flower: { r: 0.03 },
  },
  "False Solomon's Seal": {
    stems: 2, stature: 0.86, uneven: 0.2, girth: 0.0036, fine: 0.5, root: 0.1, splay: 0.85, curl: 1.25, arch: 1.15, bow: 0.06, steps: 14,
    leaves: [{ n: 12, from: 0.24, to: 0.86, taper: 0.4, ranked: 1.25, leaf: { len: 0.15, w: 0.034, shape: 'oval', pitch: 0.28, droop: 0.55, fold: 0.1, rows: 10, cols: 6, roll: 0.25 } }],
    head: { type: 'panicle', arms: 16, from: 0.88, reach: 0.05, n: 9, rise: 0.75, len: 0.006, taper: 0.5, bare: 0.1, closed: 0.08 },
    flower: { r: 0.0066, petals: [{ n: 6, w: 0.17, shape: 'lance', e0: 0.3, e1: 0, rows: 2, cols: 1 }], stamens: { n: 5, len: 0.8, spread: 0.7, ring: true, colour: '#fffbe8', anther: '#efe0a0', fat: 0.1, thin: 0.06 }, bud: [0.25, 0.3], fruit: [0.55, 0.55, '#a8483a'] },
  },
  'Trout Lily': {
    stems: 1, stature: 0.9, girth: 0.0012, fine: 0.8, root: 0.55, splay: 0.06, bow: 0.12, stemColour: '#8a5f45',
    basal: { n: 6, crowns: 3, fan: 0.1, leaf: { len: 0.135, w: 0.0185, shape: 'lance', pitch: 0.85, droop: 0.65, fold: 0.3, rows: 20, cols: 8, shade: mottle('#6e4a38', 0.75) } },
    leaves: [],
    head: { type: 'single', nod: 0.72, crook: 0.024, face: 0.7, zoom: 1.7 },
    flower: { r: 0.027, petals: [{ n: 3, w: 0.17, shape: 'lance', e0: 0.85, e1: -0.75, from: 0.06, rows: 7 }, { n: 3, w: 0.16, shape: 'lance', e0: 0.95, e1: -0.6, shift: 0.5, from: 0.05, rows: 7 }],
      stamens: { n: 6, len: 0.5, spread: 0.14, ring: true, colour: '#f2d56a', anther: '#a8462c', fat: 0.035, long: 3.4 }, pistil: [0.04, 0.6, '#d8dc82'], fruit: [0.25, 0.32] },
  },
  'Sharp-lobed Hepatica': {
    stems: 7, stature: 0.93, uneven: 0.35, girth: 0.0009, fine: 0.9, root: 0.1, splay: 0.62, bow: 0.16, stemColour: '#a98a78',
    basal: { n: 9, fan: 0.6, leaf: { petiole: 0.05, stand: 0.95, arch: 0.35, girth: 0.001, stalkColour: '#a98a78', len: 0.038, outline: 'hepaticaSharp', pitch: 0.42, droop: 0.4, cup: 0.14, rings: 6, nerve: 0.1, shade: mottle('#38452c', 0.45, 700), roll: 0.35 } },
    head: { type: 'single', lean: 0.5 },
    flower: { r: 0.0115, petals: [{ n: 7, w: 0.23, shape: 'oval', e0: 0.35, e1: 0.02, from: 0.06, rows: 5, ragged: 0.14 }], calyx: { n: 3, len: 0.6, w: 0.2, e0: 0.2, e1: 0, colour: '#8a8a58' },
      stamens: { n: 18, len: 0.3, spread: 0.32, colour: '#f7f2ff', anther: '#f5f1e2', fat: 0.05 }, pistil: [0.1, 0.18, '#a9bd55'] },
  },
  'Spring Beauty': {
    stems: 3, stature: 0.9, uneven: 0.3, girth: 0.0009, fine: 0.8, root: 0.14, splay: 0.62, bow: 0.14, stemColour: '#a8785a',
    basal: { n: 5, fan: 0.4, leaf: { len: 0.1, w: 0.0026, shape: 'linear', pitch: 0.95, droop: 0.9, fold: 0.3 } },
    leaves: [{ at: 0.5, n: 1, whorl: 2, leaf: { len: 0.075, w: 0.0034, shape: 'lance', pitch: 0.85, droop: 0.9, fold: 0.25 } }],
    head: { type: 'raceme', n: 7, from: 0.72, len: 0.022, rise: 0.75, buds: 0.3, taper: 0.15, shrink: 0.3, tilt: 0.8 },
    flower: { r: 0.0098, petals: [{ n: 5, w: 0.38, shape: 'round', e0: 0.35, e1: 0.02, from: 0.03, rows: 6, cols: 8, fold: 0.06, shade: (c, t, x) => { if (t < 0.86 && Math.abs(Math.sin(4 * Math.PI * x + 1.57)) > 0.9 && Math.abs(x) > 0.1) c.lerp(rose, 0.5); if (t < 0.2) c.lerp(lemon, 0.6) } }],
      stamens: { n: 5, len: 0.32, spread: 0.3, ring: true, colour: '#fff2f6', anther: '#e58ab0', fat: 0.05 }, calyx: { n: 2, len: 0.5, w: 0.2, e0: 0.4, e1: 0.6 }, bud: [0.24, 0.36] },
  },
  Foamflower: {
    stems: 4, stature: 0.93, uneven: 0.25, girth: 0.0015, fine: 0.7, root: 0.1, splay: 0.28, bow: 0.08, stemColour: '#8f9566',
    basal: { n: 11, crowns: 2, fan: 0.6, leaf: { petiole: 0.1, stand: 0.85, girth: 0.0014, len: 0.058, outline: palm(5, 0.26, { arc: 2.7, back: 0.72, teeth: 0.07, steps: 7 }), palmate: true, nerve: 0.14, pitch: 0.25, droop: 0.45 } },
    head: { type: 'raceme', n: 44, from: 0.56, len: 0.0095, rise: 0.3, buds: 0.26, taper: 0.25, shrink: 0.35, girth: 0.0006 },
    flower: { r: 0.0064, petals: [{ n: 5, w: 0.13, shape: 'lance', e0: 0.35, e1: 0.05, rows: 3, cols: 2 }, { n: 5, w: 0.2, len: 0.62, shift: 0.5, shape: 'oval', e0: 0.45, e1: 0.25, rows: 3, cols: 2 }],
      stamens: { n: 6, len: 0.85, spread: 0.55, ring: true, colour: '#fffaf0', anther: '#f0a03c', fat: 0.07, thin: 0.025 }, bud: [0.28, 0.36, '#f6dcd8'] },
  },
  'Golden Ragwort': {
    stems: 4, stature: 0.88, uneven: 0.24, girth: 0.0026, root: 0.12, splay: 0.35, bow: 0.06, stemColour: '#8a6a58',
    basal: { n: 17, crowns: 4, fan: 0.6, leaf: { petiole: 0.075, stand: 0.85, girth: 0.0015, len: 0.058, outline: 'heart', width: 1.12, teeth: 0.06, pitch: 0.35, droop: 0.45, cup: 0.14 } },
    leaves: [{ n: 5, from: 0.2, to: 0.75, taper: 0.55, leaf: { len: 0.062, w: 0.013, shape: 'strap', lobes: 4, depth: 0.7, sweep: 0.5, pitch: 0.65, droop: 0.5 } }],
    head: { type: 'corymb', arms: 13, n: 1, reach: 0.055, cluster: 0.018, lift: 0.42, dome: 0.22, depth: 0.09, tilt: 0.5, closed: 0.1 },
    flower: { r: 0.0135, petals: [{ n: 10, w: 0.125, shape: 'ray', e0: 0.1, e1: -0.1, from: 0.26, rows: 3, cols: 2, ragged: 0.2 }], disc: [0.3, 0.2, '#e89a10', 16], calyx: { rows: [[-0.35, 0.08], [-0.25, 0.27], [0, 0.3]] }, bud: [0.24, 0.3] },
  },
  'Big-leaved Aster': {
    stems: 2, stature: 0.88, uneven: 0.2, girth: 0.0034, root: 0.12, splay: 0.32, bow: 0.06, stemColour: '#7a6a4c',
    basal: { n: 11, crowns: 3, fan: 0.6, leaf: { petiole: 0.13, stand: 0.75, girth: 0.0026, len: 0.155, outline: 'heart', width: 0.98, teeth: 0.05, pitch: 0.3, droop: 0.5, cup: 0.14, rings: 4 } },
    leaves: [{ n: 5, from: 0.22, to: 0.82, taper: 0.7, leaf: { len: 0.1, w: 0.021, shape: 'oval', teeth: 0.1, rows: 10, pitch: 0.5, droop: 0.5 } }],
    head: { type: 'corymb', arms: 13, n: 2, reach: 0.115, cluster: 0.032, lift: 0.35, dome: 0.18, depth: 0.14, tilt: 0.5, girth: 0.0015 },
    flower: { r: 0.0185, petals: [{ n: 12, w: 0.095, shape: 'ray', e0: 0.1, e1: -0.12, from: 0.24, rows: 3, cols: 2, ragged: 0.25 }], disc: [0.26, 0.2, '#e0b13a', 14], calyx: { rows: [[-0.5, 0.08], [-0.35, 0.22], [0, 0.26]] }, bud: [0.22, 0.34] },
  },
  "Jacob's Ladder": {
    stems: 5, stature: 0.93, uneven: 0.35, girth: 0.0019, root: 0.12, splay: 0.6, bow: 0.12,
    basal: { n: 11, crowns: 3, fan: 0.7, leaf: { petiole: 0.055, stand: 0.9, len: 0.13, pairs: 6, start: 0.05, angle: 1.35, pitch: 0.62, droop: 0.9, girth: 0.0013, leaflet: { len: 0.027, w: 0.0066, shape: 'oval', rows: 5, droop: 0.3 } } },
    leaves: [{ n: 4, from: 0.25, to: 0.8, taper: 0.6, leaf: { petiole: 0.012, len: 0.095, pairs: 5, start: 0.08, angle: 1.3, pitch: 0.55, droop: 0.7, girth: 0.0012, leaflet: { len: 0.024, w: 0.0058, shape: 'oval', rows: 5, droop: 0.3 } } }],
    head: { type: 'cyme', n: 7, len: 0.028, nod: 0.5, face: 0.7, stagger: 0.02, closed: 0.12 },
    flower: { r: 0.0105, calyx: { rows: [[-0.3, 0.1], [0, 0.26], [0.25, 0.3]], n: 5, len: 0.25, w: 0.1, e0: 1.3, e1: 1.2 }, tube: [[0, 0.26], [0.35, 0.34], [0.5, 0.4]],
      petals: [{ n: 5, w: 0.36, shape: 'round', e0: 1.05, e1: 0.5, len: 0.75, from: 0.38, rows: 4 }], stamens: { n: 5, len: 0.7, spread: 0.14, ring: true, colour: '#f0f0ff', anther: '#fff7e0', fat: 0.05 }, bud: [0.24, 0.36] },
  },
  'Virginia Waterleaf': {
    stems: 4, stature: 0.93, uneven: 0.28, girth: 0.0028, root: 0.14, splay: 0.55, bow: 0.1,
    basal: { n: 6, crowns: 2, fan: 0.5, leaf: { petiole: 0.13, stand: 0.95, girth: 0.0022, len: 0.115, pairs: 2, start: 0.2, angle: 1.05, pitch: 0.3, droop: 0.6, leaflet: { len: 0.066, w: 0.017, shape: 'oval', teeth: 0.22, rows: 10, fold: 0.1, shade: mottle('#a9bd90', 0.4, 330) } } },
    leaves: [{ n: 3, from: 0.3, to: 0.76, taper: 0.45, leaf: { petiole: 0.05, stand: 0.7, len: 0.1, pairs: 2, start: 0.2, angle: 1.05, pitch: 0.3, droop: 0.6, leaflet: { len: 0.06, w: 0.0155, shape: 'oval', teeth: 0.22, rows: 10, fold: 0.1 } } }],
    head: { type: 'umbel', n: 15, reach: 0.019, low: -0.1, pack: 0.9, closed: 0.12, zoom: 1.6 },
    flower: { r: 0.0088, calyx: { n: 5, len: 0.6, w: 0.07, e0: 1, e1: 0.7 }, petals: [{ n: 5, w: 0.28, shape: 'oval', e0: 1.35, e1: 1.05, from: 0.14, rows: 4, cols: 2 }], stamens: { n: 5, len: 1.7, spread: 0.32, ring: true, colour: '#efe6fa', anther: '#8a7a6a', fat: 0.07, thin: 0.022 }, bud: [0.24, 0.36] },
  },
  'White Turtlehead': {
    stems: 4, stature: 0.93, uneven: 0.25, girth: 0.0034, root: 0.14, splay: 0.35, bow: 0.06,
    leaves: [{ n: 9, from: 0.06, to: 0.84, whorl: 2, taper: 0.35, leaf: { len: 0.125, w: 0.0125, shape: 'lance', teeth: 0.09, rows: 12, pitch: 0.4, droop: 0.6, fold: 0.18 } }],
    head: { type: 'raceme', n: 18, whorl: 4, from: 0.86, len: 0.003, rise: 0.55, buds: 0.24, taper: 0.3, tilt: 0.5 },
    flower: { r: 0.019, calyx: { n: 5, len: 0.35, w: 0.16, e0: 1.2, e1: 1.2 }, draw: turtle, bud: [0.32, 0.5] },
  },
  'Southern Blue Flag': {
    stems: 3, stature: 0.84, uneven: 0.2, girth: 0.0042, fine: 0.75, root: 0.18, splay: 0.3, bow: 0.05,
    basal: { n: 17, crowns: 4, fan: 0.35, leaf: { ...strap, len: 0.62, w: 0.0125, pitch: 1.36, droop: 0.42, fold: 0.22, rows: 9, colour: '#5f8f62' } },
    leaves: [{ n: 2, from: 0.35, to: 0.75, leaf: { len: 0.16, w: 0.006, pitch: 1.2, droop: 0.3 } }],
    head: { type: 'cyme', n: 2, len: 0.045, rise: 1.25, tilt: 1.45, stagger: 0.12, closed: 0.45, zoom: 1.2 },
    flower: { r: 0.057, draw: iris, bud: [0.14, 0.42], fruit: [0.25, 0.5] },
  },
  'Michigan Lily': {
    stems: 1, stature: 0.86, girth: 0.0052, fine: 0.6, root: 0, splay: 0.12, bow: 0.05,
    leaves: [{ n: 9, from: 0.12, to: 0.82, whorl: 6, taper: 0.35, leaf: { len: 0.135, w: 0.0145, shape: 'lance', pitch: 0.35, droop: 0.75, fold: 0.18 } }],
    head: { type: 'cyme', n: 6, len: 0.155, nod: 0.8, face: 0.4, stagger: 0.028, girth: 0.0024, closed: 0.06, zoom: 1.5 },
    flower: { r: 0.058, petals: [{ n: 6, w: 0.155, shape: 'lance', e0: 1.05, e1: -1.75, from: 0.05, rows: 14, cols: 6, fold: 0.15, shade: (c, t, x) => {
      if (t < 0.32) c.lerp(gold, 0.5)
      if (t > 0.1 && t < 0.66 && Math.sin(47 * t + 7 * x) * Math.cos(13 * x + 21 * t) > 0.34) c.lerp(wine, 0.92)
    } }], stamens: { n: 6, len: 0.92, spread: 0.36, ring: true, colour: '#c5cf78', anther: '#8a3a22', fat: 0.032, long: 3 }, pistil: [0.03, 0.9, '#c98b4a'], bud: [0.13, 0.5], fruit: [0.2, 0.3] },
  },
  'Broad-leaved Arrowhead': {
    stems: 2, stature: 0.86, uneven: 0.18, girth: 0.0046, root: 0.06, splay: 0.14, bow: 0.05,
    basal: { n: 11, crowns: 2, fan: 0.4, ring: 0.02, leaf: { petiole: 0.3, stand: 1.12, arch: 0.14, girth: 0.0046, len: 0.165, outline: 'arrow', width: 1.12, pitch: 0.62, droop: 0.35, cup: 0.16, rings: 4, roll: 0.7 } },
    head: { type: 'raceme', n: 21, whorl: 3, from: 0.62, len: 0.026, rise: 0.4, buds: 0.24, taper: 0.2, shrink: 0.4, girth: 0.0014, tilt: 0.4 },
    flower: { r: 0.0185, petals: [{ n: 3, w: 0.52, shape: 'round', e0: 0.3, e1: 0, from: 0.05, rows: 5, cols: 6, ripple: 0.05 }], disc: [0.2, 0.2, '#f2c12c', 18], bud: [0.24, 0.26], fruit: [0.42, 0.42, '#8fa050'] },
  },
  'Fragrant White Water Lily': {
    // Pads lie on the water plane, each with one narrow radial slit.
    stems: 1, stature: 0.24, girth: 0.004, root: 0, splay: 0.02,
    basal: { n: 8, fan: 0.12, leaf: { petiole: 0.165, stand: 0, scatter: 0, arch: 0, girth: 0.0009, stalkColour: '#2d5a3c', len: 0.098, outline: pad, palmate: true, rings: 4, pitch: 0, droop: 0, stir: 0, roll: 0.02, cup: 0.02 } },
    head: { type: 'single', lean: 0.15, zoom: 1.4 },
    flower: { r: 0.068, petals: [
      { n: 9, w: 0.165, shape: 'lance', e0: 0.4, e1: 0.15, from: 0.06, rows: 6, fold: 0.3 }, { n: 8, w: 0.155, shape: 'lance', e0: 0.7, e1: 0.45, len: 0.92, from: 0.06, rows: 6, fold: 0.3 },
      { n: 7, w: 0.135, shape: 'lance', e0: 0.98, e1: 0.75, len: 0.78, from: 0.05, rows: 5, fold: 0.3 }, { n: 4, w: 0.18, shape: 'lance', e0: 0.2, e1: 0.02, len: 0.98, shift: 0.5, from: 0.05, rows: 5, colour: '#8fa06a' }],
    draw: ({ organ, base, axis, around, r, paint }) => {
      for (let k = 0; k < 44; k++) {
        const q = 0.05 + 0.15 * Math.sqrt(k / 44), d = around(k * 2.4)
        organ.strip(base.clone().addScaledVector(d, q * r), d, (0.2 + 0.12 * k / 44) * r, 0.018 * r, paint('#ffc81c'), { axis, panel: 1, shape: 'strap', pitch: 1.3 - 0.5 * k / 44, droop: -0.5, rows: 3, cols: 1 })
      }
      organ.ball(base.clone().addScaledVector(axis, 0.05 * r), axis, 0.09 * r, 0.06 * r, paint('#f0b814'), 9, 4)
    }, bud: [0.24, 0.42], fruit: [0.3, 0.25] },
  },
  'Common Milkweed': {
    stems: 1, stature: 0.95, girth: 0.0068, fine: 0.55, root: 0, splay: 0.08, bow: 0.05, stemColour: '#8f9d68',
    leaves: [{ n: 11, from: 0.07, to: 0.99, whorl: 2, taper: 0.45, leaf: { petiole: 0.009, len: 0.205, w: 0.052, shape: 'oval', pitch: 0.65, droop: 0.65, fold: 0.13, rows: 12, cols: 6, roll: 0.3,
      shade: (c, t, x) => { if (Math.abs(x) < 0.1) c.lerp(cream, 0.6); else if (Math.sin(34 * t - 9 * Math.abs(x)) > 0.72) c.lerp(cream, 0.14) } } }],
    head: { type: 'heads', draw: axillary },
    flower: { r: 0.0108, petals: [{ n: 5, w: 0.3, shape: 'oval', e0: -0.75, e1: -1.35, from: 0.1, rows: 3, cols: 2 }, { n: 5, w: 0.2, len: 0.55, shape: 'oval', e0: 1.1, e1: 1.5, shift: 0.5, from: 0.16, rows: 3, cols: 2, colour: '#f1c9d6' }], bud: [0.32, 0.36, '#c59aa4'] },
  },
  'Wild Geranium': {
    stems: 6, stature: 0.92, uneven: 0.3, girth: 0.0022, root: 0.18, splay: 0.55, bow: 0.12, stemColour: '#8a8a5a',
    basal: { n: 12, crowns: 3, fan: 0.6, leaf: { petiole: 0.16, stand: 0.9, girth: 0.0017, len: 0.075, outline: palm(5, 0.68, { arc: 2.5, point: 1.15, back: 0.8, teeth: 0.13, steps: 8 }), palmate: true, nerve: 0.14, pitch: 0.12, droop: 0.4, cup: 0.12 } },
    leaves: [{ at: 0.66, n: 1, whorl: 2, leaf: { petiole: 0.02, stand: 0.6, len: 0.066, outline: palm(5, 0.68, { arc: 2.3, point: 1.15, back: 0.75, teeth: 0.13, steps: 8 }), palmate: true, nerve: 0.14, pitch: 0.2, droop: 0.5 } }],
    head: { type: 'cyme', n: 5, len: 0.034, rise: 0.9, tilt: 0.95, stagger: 0.03, closed: 0.12 },
    flower: { r: 0.0165, petals: [{ n: 5, w: 0.45, shape: 'round', e0: 0.35, e1: 0.02, from: 0.03, rows: 6, cols: 8, fold: 0.06, shade: (c, t, x) => { if (t < 0.75 && Math.abs(Math.sin(4 * Math.PI * x + 1.57)) > 0.9) c.lerp(rose, 0.35); if (t < 0.2) c.lerp(blush, 0.6) } }],
      stamens: { n: 10, len: 0.32, spread: 0.2, colour: '#f3d9ee', anther: '#8a7f9a', fat: 0.045 }, pistil: [0.05, 0.36, '#c98fae'], calyx: { n: 5, len: 0.45, w: 0.12, e0: 0.4, e1: 0.2 }, fruit: [0.12, 0.8] },
  },
  'Showy Goldenrod': {
    stems: 5, stature: 0.95, uneven: 0.24, girth: 0.0042, root: 0.24, splay: 0.14, bow: 0.05, stemColour: '#8a5a48',
    leaves: [{ n: 26, from: 0.04, to: 0.8, taper: 0.7, leaf: { len: 0.12, w: 0.0165, shape: 'oval', pitch: 0.5, droop: 0.55, fold: 0.14, rows: 6 } }],
    head: { type: 'panicle', arms: 34, from: 0.72, reach: 0.075, n: 9, rise: 1.05, len: 0.007, taper: 0.72, bare: 0.05, closed: 0.05, zoom: 4 },
    flower: goldHead(0.0098),
  },
  'Canada Goldenrod': {
    stems: 6, stature: 0.95, uneven: 0.2, girth: 0.004, root: 0.22, splay: 0.32, bow: 0.05,
    leaves: [{ n: 30, from: 0.04, to: 0.8, taper: 0.6, leaf: { len: 0.115, w: 0.0088, shape: 'lance', pitch: 0.4, droop: 0.65, fold: 0.16, rows: 6 } }],
    head: { type: 'panicle', arms: 24, from: 0.76, reach: 0.19, n: 14, rise: 0.12, sag: true, len: 0.006, taper: 0.85, bare: 0.15, closed: 0.05, lift: 1.1, zoom: 4 },
    flower: goldHead(0.0108),
  },
  'Foxglove Beardtongue': {
    stems: 4, stature: 0.95, uneven: 0.22, girth: 0.0032, root: 0.16, splay: 0.3, bow: 0.05, stemColour: '#7d7552',
    basal: { n: 10, crowns: 4, leaf: { len: 0.13, w: 0.021, shape: 'spoon', pitch: 0.6, droop: 0.7 } },
    leaves: [{ n: 6, from: 0.1, to: 0.62, whorl: 2, taper: 0.4, leaf: { len: 0.12, w: 0.0165, shape: 'oval', pitch: 0.4, droop: 0.6, fold: 0.16, rows: 8 } }],
    head: { type: 'raceme', n: 32, whorl: 4, from: 0.62, len: 0.034, rise: 0.75, buds: 0.2, taper: 0.25, shrink: 0.45, tilt: 0.18 },
    flower: { r: 0.0165, calyx: { n: 5, len: 0.28, w: 0.1, e0: 1.2, e1: 1.1 }, draw: ({ organ, base, axis, r, colour, paint }) => trumpet(organ, base, axis, r, colour, paint('#e6d3ea')), bud: [0.2, 0.42], fruit: [0.2, 0.34] },
  },
  'Compass Plant': {
    stems: 1, stature: 0.95, girth: 0.0105, fine: 0.5, root: 0, splay: 0.1, bow: 0.04, stemColour: '#8a9458',
    basal: { n: 10, fan: 0.35, ring: 0.035, leaf: { petiole: 0.12, stand: 1.25, arch: 0.05, girth: 0.0065, len: 0.5, w: 0.135, shape: 'oval', lobes: 7, depth: 0.86, sweep: 0.45, pitch: 1.15, droop: 0.35, fold: 0.06, roll: 0.7 } },
    leaves: [{ n: 6, from: 0.14, to: 0.6, taper: 0.75, leaf: { len: 0.3, w: 0.075, shape: 'oval', lobes: 5, depth: 0.82, sweep: 0.5, pitch: 0.85, droop: 0.5 } }],
    head: { type: 'raceme', n: 13, from: 0.6, len: 0.085, rise: 0.7, buds: 0.24, taper: 0.15, shrink: 0.4, girth: 0.0042, tilt: 0.5, bract: { len: 0.08, w: 0.015, pitch: 0.6 } },
    flower: sunflower(0.05, 22, '#c9920c'),
  },
  'Cup Plant': {
    stems: 3, stature: 0.86, uneven: 0.18, girth: 0.0098, sides: 4, root: 0.16, splay: 0.3, bow: 0.04, stemColour: '#7f9455',
    // Opposite pairs join round the square stem to make each cup.
    leaves: [{ n: 7, from: 0.1, to: 0.88, whorl: 2, taper: 0.5, leaf: { len: 0.36, w: 0.112, shape: 'oval', pitch: 0.55, droop: 0.75, teeth: 0.09, rows: 12, cols: 2, fold: 0.2, roll: 0.15 } }],
    branches: { n: 4, from: 0.8, to: 0.95, len: 0.3, rise: 1.05, pair: true, size: 0.95 },
    head: { type: 'cyme', n: 3, len: 0.12, rise: 0.95, tilt: 0.75, girth: 0.0034, closed: 0.2 },
    flower: sunflower(0.038, 21, '#d99010'),
  },
  'Cylindrical Blazing Star': {
    stems: 4, stature: 0.93, uneven: 0.3, girth: 0.0021, root: 0.12, splay: 0.36, bow: 0.06,
    leaves: [{ n: 20, from: 0.03, to: 0.92, taper: 0.6, leaf: { len: 0.105, w: 0.0024, shape: 'linear', pitch: 0.75, droop: 0.55, fold: 0.25, rows: 6 } }],
    head: { type: 'raceme', n: 9, from: 0.52, len: 0.008, rise: 0.8, buds: 0.02, taper: 0.1, tilt: 0.9 },
    flower: { r: 0.0115, calyx: { rows: [[0, 0.18], [0.3, 0.36], [1.35, 0.38], [1.5, 0.3]], sides: 8, shade: (c, t, u, i) => c.multiplyScalar(0.75 + 0.22 * ((i + Math.round(t * 6)) % 2)) },
      draw: florets, bud: [0.3, 0.3], fruit: [0.3, 0.3] },
  },
  'Prairie Phlox': {
    stems: 9, stature: 0.88, uneven: 0.3, girth: 0.0016, root: 0.14, splay: 0.62, curl: 0.85, bow: 0.12,
    leaves: [{ n: 9, from: 0.04, to: 0.92, whorl: 2, taper: 0.25, leaf: { len: 0.055, w: 0.0036, shape: 'linear', pitch: 0.55, droop: 0.4, fold: 0.22, rows: 6 } }],
    head: { type: 'cyme', n: 9, len: 0.021, rise: 0.75, stagger: 0.012, tilt: 1, closed: 0.12 },
    flower: { r: 0.0098, calyx: { rows: [[-1.35, 0.06], [-1.1, 0.13], [-0.6, 0.12]], n: 5, len: 0.35, w: 0.05, e0: 1.35, e1: 1.2 }, tube: [[-0.7, 0.06], [0, 0.08]],
      petals: [{ n: 5, w: 0.41, shape: 'obovate', e0: 0.1, e1: -0.05, from: 0.06, rows: 5, shade: eye('#a83c8e', 0.12, 0.2) }], bud: [0.13, 0.55] },
  },
}
