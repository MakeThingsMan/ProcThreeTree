import { v, up, polar, shift, shade, mix, colour, turn, pi, tau, origin, clamp } from './brush.js'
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
  const bracket = f === 'shelf' || f === 'oyster'
  for (let i = 0; i < count; i++) {
    const a = phase + i * turn,
      h = i ? 0.52 + 0.41 * rng() : 1,
      r = w * h
    const foot = polar(a, sqrt(i) * w * 0.99)
    const capColour = varied(accent)
    if (bracket) {
      const center = v(0.038 * random(), i * 0.048, 0)
      const facing = a * 0.7
      const loc = (u, t, side) => {
        const ang = facing + (u - 0.5) * 2.44,
          flute = 1 + 0.055 * sin(17 * ang + 2 * t) + 0.031 * sin(33 * ang)
        return shift(center, polar(ang), (0.012 + 0.96 * t) * flute * r).addScaledVector(
          up,
          r * (0.18 * t + 0.071 * sin(6 * ang) * t + side * (0.08 - 0.07 * t)),
        )
      }
      for (const side of [-1, 1])
        patch(
          close ? 15 : 10,
          close ? 36 : 22,
          3,
          (u, t) => {
            const x = t + 0.022 * sin(u * 21 + t)
            const c =
              side < 0
                ? base
                : f === 'shelf'
                  ? mix(capColour, base, clamp(0.43 + 0.33 * cos(x * 33) + 0.17 * sin(57 * x) + x ** 14))
                  : mix(capColour, base, t ** 6)
            return [loc(u, t, side), shade(c, 0.58 + 0.55 * t)]
          },
          { minRows: 3, minCols: 8 },
        )
      continue
    }
    const tall = f === 'morel' || f === 'ink' || f === 'puff'
    const shaft = f === 'puff' ? 0.34 : tall ? 0.51 : f === 'bolete' ? 0.57 : 0.76
    const path = (t) =>
      shift(foot, polar(a), h * (0.09 * t + 0.046 * sin(t * pi))).addScaledVector(up, t * h * shaft)
    const at = path(1),
      thick = (f === 'bolete' || f === 'puff' ? 0.169 : f === 'ink' ? 0.037 : 0.078) * h
    sweep(path, (t) => thick * (1.25 - 0.58 * t + 0.16 * cos(t * 6)), base, {
      cols: close ? 14 : 8,
      rows: 9,
      tile: 0,
      minRows: 4,
    })
    if (f === 'agaric')
      sweep(
        (t) => path(0.62 + 0.17 * t),
        (t) => thick * (2.06 - 1.22 * t),
        base,
        { rows: 4, cols: 14, sculpt: (pt, o, t, x) => shift(pt, up, 0.017 * h * sin(8 * x) * (1 - t)) },
      )
    if (tall) {
      const length = f === 'puff' ? 0.38 : 0.29
      bead(shift(at, up, h * length * 0.79), r, h * length, f === 'puff' ? base : capColour, {
        rows: close ? 30 : 17,
        cols: close ? 40 : 24,
        shape: (z, x) =>
          f === 'morel'
            ? 1 - 0.19 * z + 0.089 * sin(13 * x + z * 5) * cos(z * 13)
            : f === 'ink'
              ? 1 - 0.32 * z + 0.043 * sin(27 * x)
              : 1 + 0.1 * z,
        paint: (t, x, c) =>
          f === 'ink' ? mix(colour('#2a2630'), c, clamp(t * 4)) : shade(c, 0.72 + 0.42 * t),
      })
      continue
    }
    const funnel = f === 'chanterelle',
      bolete = f === 'bolete'
    function cap(t, a, underside) {
      const flute = 0.68 * sin(a * 6 + i) + 0.32 * cos(a * 13 - 2 * t)
      const radius = r * (0.003 + 0.997 * t) * (1 + (funnel ? 0.13 : 0.035) * flute)
      const z = funnel ? 0.21 * t ** 1.5 : (bolete ? 0.38 : 0.31) * sqrt(max(0, 1 - t * t))
      const gill = underside ? 0.024 * sin(a * 52) : 0
      const y =
        (underside ? (funnel ? 0.33 * t ** 1.7 - 0.12 : -0.043 * (1 - t)) + gill * (1 - t) : z) +
        (0.016 + (funnel ? 0.066 : 0.012) * t) * flute * t
      return shift(at, polar(a), radius).addScaledVector(up, h * y)
    }
    for (const underside of [false, true]) {
      patch(
        close ? 19 : 12,
        close ? 64 : 32,
        3,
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
