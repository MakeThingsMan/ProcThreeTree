import { v, up, polar, shift, shade, mix, colour, turn, pi, tau, origin, clamp } from './brush.js'
import { brackets, vessel, morelPits } from './turned.js'
const { sin, cos, abs, sqrt, max } = Math
export function fungi(b) {
  const {
    sweep,
    patch,
    bead,
    base,
    accent,
    rng,
    random,
    phase,
    close,
    varied,
    m: { form: f, count, width: w },
  } = b
  if (f === 'shelf' || f === 'oyster') return brackets(b)
  const pits = f === 'morel' && morelPits(b.p.seed)
  for (let i = 0; i < count; i++) {
    const a = phase + i * turn,
      h = i ? 0.52 + 0.41 * rng() : 1,
      r = w * h
    const foot = polar(a, sqrt(i) * w * 0.99)
    const capColour = varied(accent)
    if (f === 'puff') {
      puffball(b, foot, h, r)
      continue
    }
    if (f === 'chanterelle') {
      chanterelle(b, foot, a, h, r, capColour, i)
      continue
    }
    const tall = f === 'morel' || f === 'ink'
    const shaft = f === 'ink' ? 0.42 : tall ? 0.45 : f === 'bolete' ? 0.57 : 0.76
    const path = (t) =>
      shift(foot, polar(a), h * (0.09 * t + 0.046 * sin(t * pi))).addScaledVector(up, t * h * shaft)
    const at = path(1),
      thick = (f === 'bolete' ? 0.169 : f === 'ink' ? 0.043 : 0.078) * h
    sweep(path, (t) => thick * (1.25 - 0.58 * t + 0.16 * cos(t * 6)), base, {
      cols: close ? 18 : 12,
      rows: 9,
      tile: 0,
      minRows: 4,
    })
    if (f === 'agaric')
      sweep(
        (t) => path(0.62 + 0.17 * t),
        (t) => thick * (2.06 - 1.22 * t),
        base,
        { rows: 4, cols: 22, paint: (t) => shade(base, 1.12 - 0.12 * t), sculpt: (pt, o, t, x) => shift(pt, up, 0.012 * h * sin(5 * x) * (1 - t)) },
      )
    if (tall) {
      if (f === 'ink') inkCap(b, at, h, r, i)
      else {
        const spin = rng()
        const length = 0.3
        bead(shift(at, up, h * length * 0.82), r * 0.92, h * length, capColour, {
          rows: close ? 44 : 30,
          cols: close ? 64 : 36,
          minRows: 14,
          minCols: 18,
          angle: spin * tau,
          shape: (z, x) =>
            (1 - 0.2 * z) * (0.8 + 0.2 * pits(x / tau, (Math.asin(clamp((z + 1) / 2) * 2 - 1) / pi + 0.5))),
          paint: (t, x) => {
            const rim = pits(x / tau, t)
            return shade(mix(base, capColour, 0.72), 1.02 + 0.5 * (1 - rim) + 0.12 * t)
          },
        })
      }
      continue
    }
    const bolete = f === 'bolete'
    function cap(t, a, underside) {
      const flute = 0.68 * sin(a * 6 + i) + 0.32 * cos(a * 13 - 2 * t)
      const radius = r * (0.003 + 0.997 * t) * (1 + 0.022 * flute)
      const z = (bolete ? 0.38 : 0.31) * sqrt(max(0, 1 - t * t))
      const gill = underside ? 0.024 * sin(a * 52) : 0
      const y =
        (underside ? -0.043 * (1 - t) + gill * (1 - t) : z) + (0.01 + 0.008 * t) * flute * t
      return shift(at, polar(a), radius).addScaledVector(up, h * y)
    }
    for (const underside of [false, true]) {
      patch(
        close ? 19 : 12,
        close ? 64 : 36,
        underside && !bolete ? 2 : 3,
        (u, t) => {
          const theta = u * tau,
            light = underside
              ? 0.61 + 0.26 * t + 0.085 * cos(theta * 37)
              : 1.14 - 0.27 * t + 0.06 * sin(theta * 6)
          return [
            cap(t, theta, underside),
            shade(underside ? base : mix(capColour, base, t ** 23 * 0.5), light),
          ]
        },
        { wrap: true, minRows: 5, minCols: 10 },
      )
    }
    if (f === 'agaric')
      for (let k = 0; k < 43; k++) {
        const t = sqrt((k + 0.28) / 44) * 0.96,
          pt = cap(t, turn * k, false)
        bead(pt, r * (0.038 + 0.039 * rng()), h * 0.022, base, { cols: 6, rows: 3, fine: true })
      }
  }
}
export function timber(b) {
  const {
    patch,
    sweep,
    base,
    accent,
    bead,
    phase,
    rng,
    random,
    close,
    varied,
    m: { form: f, count, width: w },
  } = b
  const log = ['log', 'hollow', 'mossLog'].includes(f),
    root = f === 'roots',
    rough = f === 'shattered'
  const axis = log ? v(1, 0, 0.13).normalize() : up,
    across = log ? v(-0.13, 0, 1).normalize() : v(1, 0, 0)
  const other = axis.clone().cross(across)
  const radius = log ? 0.43 : root ? 0.21 : w,
    length = log ? w : root ? 0.24 : 1
  const start = log ? v(-w / 2, radius, 0) : root ? v(0, 0.54, 0) : origin
  // Match the cut faces and outer/inner rings, including the broken rim.
  const columns = close ? 144 : 88
  const fissure = (a, t) => {
    const phase = 17 * a + 1.7 * sin(4 * a + t * 2) + 0.53 * sin(11 * a - 9 * t)
    return (0.5 + 0.5 * cos(phase)) ** 4 * (0.78 + 0.22 * sin(8 * a + 9 * t))
  }
  const edge = (a, t) =>
    radius *
    (1 +
      0.054 * sin(7 * a + 2 * t) +
      0.028 * sin(15 * a) -
      0.074 * fissure(a, t) +
      (!log ? (0.36 + 0.22 * sin(5 * a)) * (1 - t) ** 4 : 0))
  function ring(a, t, s = 1) {
    const tear = rough ? 0.37 : log ? 0.09 : 0.012
    const jagged = (sin(5 * a) + 0.38 * cos(17 * a) + 0.26 * sin(27 * a)) * s
    const end = length * t + tear * (jagged * t ** 7 + (log ? sin(13 * a) * (1 - t) ** 6 * s : 0))
    return shift(start, axis, end)
      .addScaledVector(across, edge(a, t) * s * cos(a))
      .addScaledVector(other, edge(a, t) * s * sin(a))
  }
  if (!root) {
    patch(
      close ? 43 : 26,
      columns,
      0,
      (u, t) => {
        const a = u * tau
        return [
          ring(a, t),
          shade(
            base,
            1.11 + 0.19 * sin(9 * a + 3 * t) + 0.13 * sin(31 * a - 6 * t) - 0.66 * fissure(a, t),
          ),
        ]
      },
      { wrap: true, minRows: 5, minCols: 14 },
    )
    const inner = f === 'hollow' ? 0.656 : 0.006
    if (f === 'hollow')
      patch(
        close ? 24 : 14,
        columns,
        0,
        (u, t) => [ring(tau * u, t, inner), shade(base, 0.34 + 0.45 * abs(2 * t - 1) ** 4)],
        { wrap: true, minRows: 4, minCols: 14 },
      )
    for (const t of [0, 1])
      patch(
        close ? 36 : 22,
        columns,
        3,
        (u, y) => {
          const r = inner + (1 - inner) * y,
            a = u * tau
          const c = f === 'mossLog' ? colour('#ab8964') : accent
          return [
            ring(a, t, r),
            shade(
              mix(c, base, r ** 13),
              0.92 +
                0.12 * sin(64 * r + sin(5 * a) * r) +
                0.062 * sin(33 * r) -
                0.51 * r ** 3 * max(0, cos(6 * a + 2 * sin(3 * a) + 0.56 * r)) ** 15,
            ),
          ]
        },
        { wrap: true, minRows: 5, minCols: 14 },
      )
  }
  for (let i = 0; i < count; i++) {
    const a = i * turn + phase,
      t = log ? 0.11 + 0.78 * rng() : 0.21 + rng() * 0.15
    const pt = root ? start : ring(a, t, 0.66)
    const end = root
      ? v(cos(a) * (0.53 + 0.48 * rng()), 0.56 + 0.51 * sin(a), 0.5 * random())
      : log
        ? ring(a, t + 0.046 * random(), 1.2 + 0.48 * rng()).addScaledVector(up, 0.28 + 0.43 * rng())
        : polar(a + 0.19 * random(), radius * (1.65 + rng()), 0.005)
    const bend = random() * 0.105
    const side = polar(a + pi / 2)
    const path = (u) =>
      mix(pt, end, u)
        .addScaledVector(side, bend * sin(u * 7) * u)
        .addScaledVector(up, (root ? 0.087 : log ? 0.041 : -0.071) * sin(u * pi))
    const width = radius * (root ? 0.61 : log ? 0.23 : 0.39)
    const thickness = (u) => width * ((1 - u) ** 1.37 + (log ? 0.17 : 0.043))
    sweep(path, thickness, varied(base), {
      rows: close ? 22 : 16,
      cols: close ? 20 : 13,
      sculpt: (p, c, u, x) => p.lerp(c, 0.083 * sin(5 * x + 4 * u)),
      minRows: 5,
      minCols: 5,
    })
    if (log) bead(path(1), thickness(1), 0.012, shade(base, 1.45), { cols: 10, rows: 5 })
    if (root || log)
      for (let k = 0; k < 3; k++) {
        const u = 0.33 + 0.19 * k
        const fork = path(u)
        const tip = shift(path(u + 0.26), polar(a + k * turn), 0.12 + 0.15 * rng()).addScaledVector(
          up,
          0.18 * random(),
        )
        const arch = 0.071 * random()
        sweep(
          (v) =>
            mix(fork, tip, v)
              .addScaledVector(up, arch * sin(5 * v) * v)
              .addScaledVector(side, bend * sin(pi * v)),
          (v) => thickness(u) * (0.46 - 0.43 * v),
          base,
          { rows: 9, cols: close ? 9 : 6 },
        )
      }
  }
  if (f === 'mossLog')
    for (let i = 0; i < 130; i++) {
      const pt = ring(-pi / 2 + random() * 0.72, rng())
      const r = 0.083 + 0.087 * rng()
      const c = varied(mix(accent, base, rng() * 0.37))
      bead(pt, r, 0.037, c, {
        tile: 1,
        cols: close ? 16 : 11,
        rows: close ? 8 : 6,
        fine: i % 3 !== 0,
        shape: (z, a) => 1 + 0.126 * sin(4 * a + 6 * z + i),
        paint: (t, a) => shade(c, 0.59 + 0.53 * t + 0.18 * sin(6 * a + 7 * t)),
      })
      for (let j = 0; j < 7; j++) {
        const a = j * turn + i
        const foot = shift(pt, polar(a), r * sqrt(j / 8)).addScaledVector(up, 0.02)
        b.blade(foot, a, 0.022, 0.019 + 0.022 * rng(), 0.012, c, { rows: 3, cols: 2, fine: true })
      }
    }
}
export function litter(b) {
  const {
    bead,
    blade,
    stem,
    phase,
    rng,
    random,
    base,
    accent,
    close,
    varied,
    m: { form: f, count, width: w },
  } = b
  for (let i = 0; i < count; i++) {
    const a = i * turn + phase,
      dir = rng() * tau
    const pt = polar(
      a,
      (f === 'cones' ? 1.27 : w) * sqrt(i / count) * (0.78 + 0.22 * rng()),
      rng() * 0.074,
    )
    const c = varied(mix(base, accent, rng())),
      l = 0.65 + rng() * 0.44
    if (f === 'cones' || f === 'husks' || f === 'acorns') {
      const cone = f === 'cones'
      const axis = polar(
        f === 'acorns' ? a + 0.38 * sin(dir) : dir,
        i % 2 ? 0.94 : 0.45,
        i % 2 ? 0.341 : 0.89,
      ).normalize()
      const tip = shift(pt, axis, l)
      stem(pt, f === 'husks' ? mix(pt, tip, 0.22) : tip, cone ? 0.067 : 0.056, 0.027, base, { cols: 10 })
      if (f === 'acorns') {
        bead(shift(pt, axis, 0.54 * l), 0.27, 0.449 * l, varied(base), {
          axis,
          rows: close ? 22 : 14,
          cols: close ? 36 : 22,
          shape: (z, a) => 1 - 0.19 * z + 0.015 * cos(9 * a),
        })
        bead(shift(pt, axis, 0.25 * l), 0.309, 0.212 * l, accent, {
          axis,
          rows: close ? 27 : 16,
          cols: close ? 48 : 32,
          shape: (z, a) => 1 + 0.057 * cos(13 * a + 19 * z) * cos(19 * z),
          paint: (t, a, c) => shade(c, 0.94 + 0.24 * sin(13 * a + 32 * t) * cos(31 * t)),
        })
      } else if (!cone) {
        // Four curved valves around the nut, bristled on the outer face.
        const side = axis.clone().cross(up).normalize()
        const other = axis.clone().cross(side)
        const basePoint = mix(pt, tip, 0.14)
        for (let k = 0; k < 4; k++) {
          const a = dir + (pi * k) / 2
          const spread = 0.38 + 0.25 * rng()
          const tint = varied(mix(base, accent, 0.37))
          function valve(x, t) {
            const angle = a + x * (0.78 - 0.62 * t ** 4)
            const r = 0.04 + t * spread + 0.12 * sin(t * pi)
            return shift(basePoint, axis, 0.63 * t - 0.091 * x * x * t)
              .addScaledVector(side, r * cos(angle))
              .addScaledVector(other, r * sin(angle))
          }
          b.patch(
            close ? 18 : 12,
            close ? 14 : 8,
            0,
            (u, t) => [valve(2 * u - 1, t), shade(tint, 0.67 + 0.56 * t + 0.12 * cos(15 * u))],
            { minRows: 4, minCols: 3 },
          )
          for (let j = 0; j < (close ? 48 : 29); j++) {
            const x = random(),
              t = 0.18 + 0.79 * rng()
            const ang = a + 0.67 * x
            const d = side.clone().multiplyScalar(cos(ang)).addScaledVector(other, sin(ang))
            blade(valve(x, t), d, 0.048 + 0.047 * rng(), -0.026, 0.012, tint, {
              axis,
              arch: 0.022,
              rows: 4,
              cols: 2,
              fine: true,
              tile: 0,
            })
          }
        }
      } else {
        const n = 71
        for (let k = 0; k < n; k++) {
          const t = k / n,
            side = axis.clone().cross(up).normalize(),
            d = side
              .clone()
              .multiplyScalar(cos(k * turn))
              .addScaledVector(axis.clone().cross(side), sin(k * turn))
          blade(
            mix(pt, tip, t * 0.94),
            d,
            0.275 * (0.31 + 0.69 * sin((t + 0.15) * pi * 0.852)),
            0.111 + 0.133 * t,
            0.081 - 0.032 * t ** 3,
            varied(mix(base, accent, 0.15 + t * 0.53)),
            {
              axis,
              power: 0.35,
              flare: 0.88,
              fold: 0.54,
              cols: close ? 10 : 6,
              rows: close ? 12 : 8,
              arch: -0.036,
              tile: 0,
              paint: (s, x, c) => shade(c, 0.65 + 0.6 * s + 0.16 * cos(7 * x)),
            },
          )
        }
      }
    } else if (f === 'twigs' || f === 'needles') {
      const r = f === 'twigs' ? 0.047 : 0.012,
        tip = shift(pt, polar(dir), l * 2.15).addScaledVector(up, r * random())
      const side = polar(dir + pi / 2)
      const path = (t) =>
        mix(pt, tip, t)
          .addScaledVector(side, r * 1.6 * sin(7 * t + i) * sin(pi * t))
          .addScaledVector(up, r * sin(t * pi))
      b.sweep(path, (t) => r * (1 - t * 0.76), c, {
        rows: f === 'twigs' ? 12 : 5,
        cols: f === 'twigs' ? 9 : 4,
        fine: f === 'needles' && i % 3 === 0,
      })
      if (f === 'twigs')
        for (let j = 0; j < 3; j++) {
          const fork = path(0.31 + 0.22 * j)
          stem(
            fork,
            shift(fork, polar(dir + random()), l * 0.73).addScaledVector(up, rng() * 0.31),
            r * 0.61,
            r * 0.1,
            base,
            { fine: j === 1 },
          )
        }
    } else if (f === 'ribbons') {
      blade(pt, dir, l * 2.8, 0.053, 0.188, c, {
        power: 0.27,
        rows: close ? 36 : 24,
        cols: 8,
        edge: (t, x) => 1 + 0.13 * sin(31 * t + 3 * x),
        tile: 0,
        arch: 0.14,
        twist: random() * 4,
        curve: 1.2 * random(),
        ripple: 0.23,
      })
    } else {
      const maple = f === 'mapleLitter'
      stem(pt, shift(pt, polar(dir), -0.31), 0.018, 0.009, base)
      for (let k = 0; k < (maple ? 5 : 1); k++) {
        blade(
          pt,
          dir + (maple ? (k - 2) * 0.72 : 0),
          l * (maple ? 1 - 0.13 * abs(k - 2) : 1.57),
          0.082 * random(),
          maple ? 0.25 : 0.49,
          c,
          {
            rows: close ? 26 : 17,
            edge: (t, x) => 0.78 + 0.207 * cos((maple ? 28 : 33) * t + 0.86 * x),
            arch: 0.115,
            twist: random() * 0.64,
            ripple: 0.097,
          },
        )
      }
    }
  }
}
export function moss(b) {
  const {
    bead,
    stem,
    blade,
    phase,
    rng,
    random,
    base,
    accent,
    varied,
    m: { form: f, count, width: w },
  } = b
  for (let i = 0; i < count; i++) {
    const a = i * turn + phase,
      r = 0.55 + 0.44 * rng(),
      pt = polar(a, w * sqrt(i / count), 0.086 * rng())
    bead(pt, r, r * 0.57, varied(base), {
      rows: 10,
      cols: 14,
      shape: (z, a) => 1 + 0.079 * cos(a * 9 + z * 8),
    })
    for (let k = 0; k < 96; k++) {
      const q = Math.sqrt(k / 97),
        p = shift(pt, polar(k * turn), r * q).addScaledVector(up, r * 0.56 * sqrt(1 - q * q))
      const h = 0.084 + rng() * 0.108
      blade(p, k * turn, 0.088, h, 0.047, varied(mix(base, accent, rng())), {
        cols: 2,
        rows: 4,
        fine: k % 5 !== 0,
      })
      if (f === 'haircap' && k % 13 === 0) {
        const tip = shift(p, polar(k), 0.18 * random()).addScaledVector(up, 0.51 + rng() * 0.42)
        stem(p, tip, 0.008, 0.004, colour('#974731'))
        bead(tip, 0.032, 0.061, colour('#c58b45'), { cols: 5, rows: 4 })
      }
    }
  }
}
function puffball(b, foot, h, r) {
  const { base, accent, close } = b
  const tint = b.varied(mix(base, accent, 0.3))
  // A pear: the round head runs into the sterile stalk without a joint.
  b.bead(shift(foot, up, h * 0.5), r * 0.98, h * 0.5, tint, {
    rows: close ? 34 : 22,
    cols: close ? 44 : 28,
    minRows: 8,
    minCols: 10,
    shape: (z, a) => {
      const stalk = clamp((0.25 - z) / 0.75)
      return (1 - 0.1 * z * z) * (1 - 0.42 * stalk ** 0.8) * (1 + 0.45 * stalk ** 5) * (1 + 0.02 * sin(3 * a + 5 * z))
    },
    paint: (t, a, c) => shade(mix(c, base, 1 - t), 0.76 + 0.3 * t),
  })
}
function chanterelle(b, foot, a, h, r, tint, i) {
  const { base, accent, close } = b
  // Stem and cap are one trumpet, with decurrent ridges and a wavy margin.
  const lean = 0.13 * h
  vessel(
    b,
    foot,
    (k, d) => {
      const fold = 0.62 * sin(3 * d + i) + 0.38 * sin(7 * d - 2 * i)
      const flare = r * (0.2 + 0.1 * (1 - k) ** 3 + 0.8 * k ** 3.4)
      return [
        Math.min(1, k / 0.09) * flare * (1 + 0.09 * fold * k ** 5),
        h * (0.98 * max(0, (k - 0.09) / 0.91) ** 0.92 - 0.17 * k ** 9 + 0.07 * fold * k ** 7),
      ]
    },
    h * 0.05,
    {
      tile: 2,
      innerTile: 3,
      rows: close ? 46 : 30,
      cols: close ? 72 : 40,
      warp: (pt, k) => pt.addScaledVector(polar(a), lean * k * k),
      paint: (k, d, inner) =>
        inner
          ? shade(mix(tint, accent, 0.5), 0.8 + 0.3 * k)
          : shade(mix(base, tint, 0.25 + 0.3 * k), 0.8 + 0.26 * k),
    },
  )
}
function inkCap(b, at, h, r, i) {
  const { base, accent, close, rng, random } = b
  const crown = mix(accent, colour('#8a5c34'), 0.75),
    ink = colour('#2c2629'),
    white = mix(base, colour('#ffffff'), 0.55)
  const old = i % 3 === 1
  const top = 0.565 * h,
    bottom = -0.13 * h
  // Tall bullet cap that opens a little at the inky margin with age.
  const radius = (t) => r * (0.62 + 0.36 * t ** 0.7) * sqrt(max(0, 1 - (1 - t) ** 3.1)) * (old ? 1 + 0.3 * t ** 7 : 1 - 0.13 * t ** 8)
  const place = (t, a) => shift(at, polar(a), radius(t) * (1 + 0.02 * sin(5 * a))).addScaledVector(up, top + (bottom - top) * (1 - (1 - t) ** 1.25))
  const colourAt = (t) => {
    const c = mix(crown, white, clamp((t - 0.06) * 9))
    return mix(c, ink, clamp((t - (old ? 0.72 : 0.93)) * (old ? 5 : 9)) * 0.85)
  }
  b.patch(close ? 22 : 14, close ? 34 : 22, 3, (u, s) => {
    const t = s ** 1.7
    return [place(t, u * tau), shade(colourAt(t), 0.94 + 0.1 * (1 - t))]
  }, {
    wrap: true,
    minRows: 7,
    minCols: 9,
  })
  b.patch(4, close ? 34 : 22, 2, (u, t) => [place(1, u * tau).lerp(shift(at, up, bottom * 0.3), t), shade(ink, 1.5 - 0.6 * t)], {
    wrap: true,
    minRows: 1,
    minCols: 9,
  })
  // Upturned scales in loose rows, browner toward the crown.
  const n = close ? 120 : 64
  for (let k = 0; k < n; k++) {
    const t = 0.1 + 0.82 * ((k + rng()) / n) ** 0.85,
      a = k * turn + 0.4 * random()
    const s = r * (0.36 + 0.2 * rng())
    b.blade(place(t, a), polar(a, 0.25, -1).normalize(), s, s * (0.16 + 0.24 * rng()), s * 0.27, mix(colourAt(t), crown, clamp(0.75 - t) * 0.6), {
      cols: 2,
      rows: 3,
      power: 0.45,
      tile: 3,
      axis: polar(a),
      arch: -s * 0.03,
      fine: k % 3 !== 0,
      minRows: 1,
      paint: (y, x, c) => shade(mix(c, crown, 0.4 * y), 1.1),
    })
  }
}
