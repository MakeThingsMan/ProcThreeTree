import { compound } from './edible.js'
import { flower } from './parts.js'
import { v, origin, up, polar, shift, shade, mix, colour, turn, pi, tau } from './brush.js'
const { sin, cos, abs, sqrt, max } = Math
// Head structure: radius, petal count, whorls, cup depth, petal shape, spread.
const heads = {
  tulip: [0.105, 6, 2, 1.72, 0.48, 0.63],
}
// Double flowers as whorls of smooth petals from the outside in:
// count, tilt at the base, tilt at the tip, length and width.
const doubles = {
  rose: {
    r: 0.1,
    tip: 0.42,
    cup: 0.45,
    leaf: [0.094, 2, { wide: 0.34, tooth: 0.16, rows: 7, cols: 2, droop: 0.6 }],
    whorls: [
      [5, 1.05, 1.62, 1, 0.45],
      [5, 0.8, 1.2, 0.95, 0.45],
      [5, 0.55, 0.75, 0.88, 0.4],
      [5, 0.35, 0.25, 0.78, 0.32],
      [4, 0.18, -0.15, 0.66, 0.24],
      [3, 0.05, -0.4, 0.55, 0.16],
    ],
  },
  peony: {
    r: 0.14,
    tip: 0.38,
    cup: 0.4,
    wave: 0.05,
    leaf: [0.13, 1, { wide: 0.21, tooth: 0, rows: 5, cols: 2, droop: 0.7, tip: 1 }],
    whorls: [
      [8, 1.15, 1.55, 1, 0.36],
      [9, 0.9, 1.3, 0.94, 0.33],
      [9, 0.65, 0.95, 0.86, 0.28],
      [9, 0.42, 0.55, 0.76, 0.24],
      [8, 0.22, 0.2, 0.66, 0.19],
      [6, 0.05, -0.15, 0.56, 0.15],
    ],
  },
  dahlia: {
    r: 0.115,
    tip: 0.6,
    cup: 0.75,
    leaf: [0.12, 1, { wide: 0.29, tooth: 0.15, rows: 7, cols: 2, droop: 0.7 }],
    whorls: [
      [15, 1.6, 1.8, 1, 0.16],
      [15, 1.3, 1.5, 0.96, 0.155],
      [14, 1.02, 1.2, 0.88, 0.145],
      [12, 0.75, 0.9, 0.77, 0.13],
      [10, 0.48, 0.55, 0.64, 0.11],
      [8, 0.2, 0.15, 0.5, 0.09],
    ],
  },
  marigold: {
    r: 0.078,
    tip: 0.3,
    cup: 0.2,
    wave: 0.3,
    leaf: [0.078, 3, { wide: 0.19, tooth: 0, rows: 3, cols: 2, droop: 0.4, tip: 1 }],
    whorls: [
      [12, 1.7, 2.15, 1, 0.23],
      [12, 1.35, 1.75, 1, 0.22],
      [12, 1.02, 1.35, 0.98, 0.21],
      [10, 0.7, 0.95, 0.95, 0.2],
      [8, 0.4, 0.55, 0.92, 0.19],
      [5, 0.12, 0.15, 0.9, 0.18],
    ],
  },
}
export function herbs(b) {
  const {
    sweep,
    stem,
    bead,
    blade,
    bloom,
    base,
    accent,
    phase,
    close,
    rng,
    random,
    varied,
    m: { form: f, count, width: w },
  } = b
  if (f === 'grasstree') {
    sweep(
      (t) => v(0.031 * sin(3 * t), 0.518 * t, 0),
      (t) => 0.099 + 0.011 * sin(12 * t),
      colour('#40332b'),
      { rows: 29, cols: 24 },
    )
    const at = v(0, 0.51, 0)
    for (let i = 0; i < count; i++) {
      const t = i / count
      blade(
        at,
        i * turn,
        0.43 * (1 - 0.76 * t),
        0.55 * t - 0.238,
        w,
        t < 0.16 ? colour('#a48a58') : base,
        { arch: 0.158, curve: random() * 0.06, cols: 2, rows: 8, fine: i % 3 !== 0 },
      )
    }
    stem(at, up, 0.009, 0.007, base)
    stem(up, v(0, 1.53, 0), 0.017, 0.014, accent, { cols: 12 })
    return
  }
  const shrubby = f === 'saltbush' || f === 'emu'
  const rosette = f === 'tulip'
  const creeping = f === 'desertPea',
    double = doubles[f]
  for (let i = 0; i < count; i++) {
    const a = phase + turn * i,
      h = (0.58 + 0.42 * rng()) * (creeping ? 0.39 : 1),
      r = sqrt(i / count)
    const path = (t) =>
      polar(
        a + 0.15 * sin(6 * t + i),
        r * (0.23 + t * (creeping ? 0.82 : shrubby ? 0.59 : 0.25)),
        h * t + 0.037 * sin(t * pi * 2),
      )
    const top = path(1)
    sweep(
      path,
      (t) => (shrubby ? 0.014 : 0.007) * (1.07 - 0.58 * t),
      shrubby ? colour('#765539') : base,
      { rows: 8, cols: 5 },
    )
    const n = rosette ? 3 : shrubby ? 22 : f === 'lavender' ? 11 : 9
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n,
        dir = k * turn + a,
        len = w * (rosette ? 4.9 : shrubby ? 2.47 : 3.19) * (0.78 + 0.45 * rng())
      const pt = path(rosette ? 0.028 * k : 0.13 + 0.852 * t)
      if (double) {
        const [size, pairs, shape] = double.leaf
        compound(b, pt, dir, size * (0.8 + 0.35 * rng()) * (1.1 - 0.4 * t), pairs, varied(base), {
          rise: 0.45 + 0.3 * random(),
          ...shape,
        })
        continue
      }
      const opts = {
        arch: len * 0.28,
        twist: 0.42 * random(),
        fold: rosette ? 0.66 : 0.23,
        power: 0.66,
        rows: close ? 9 : 5,
        cols: shrubby ? 2 : 4,
        fine: shrubby && k % 3 === 1,
      }
      if (f === 'desertPea') {
        const end = shift(pt, polar(dir), 0.196)
        stem(pt, end, 0.004, 0.002, base)
        for (let j = 0; j < 7; j++)
          blade(mix(pt, end, j / 7), dir + (j % 2 ? -1 : 1), 0.075, 0.029, 0.023, base, {
            cols: 2,
            rows: 4,
          })
      } else
        blade(
          pt,
          dir,
          len,
          rosette ? 0.29 + rng() * 0.41 : len * (0.13 + 0.59 * random()),
          w,
          base,
          opts,
        )
      if (f === 'emu' && k % 5 === 1) {
        const end = shift(pt, polar(dir), 0.11)
        stem(pt, end, 0.012, 0.024, accent)
        bloom(end, 0.038, accent, 5, 1, 0.51, { axis: polar(dir), small: true })
      }
    }
    if (double) {
      flower(b, top, double.r * max(0.8, h), varied(accent), double.whorls, {
        axis: polar(a, 0.3, 0.95).normalize(),
        tip: double.tip,
        cup: double.cup,
        sepals: 5,
        stalk: 0.2,
        turnBy: i,
        petal: {
          wave: double.wave ?? 0,
          waves: 1.5,
          rows: close ? 9 : double.whorls[0][0] > 11 ? 5 : 7,
          cols: double.whorls[0][0] > 11 ? 2 : 4,
          light: [0.62, 1.08],
          tile: 2,
        },
      })
    } else if (heads[f]) {
      const [radius, n, layers, cup, point, spread] = heads[f]
      bloom(top, radius * max(0.77, h), varied(accent), n, layers, cup, {
        point,
        spread,
        axis: polar(a, 0.22, 0.975).normalize(),
      })
    } else if (f === 'lavender') {
      const n = 22
      for (let k = 0; k < n; k++) {
        const width = 0.021 * (1 - (0.58 * k) / n)
        bead(
          shift(path(0.72 + (0.28 * k) / n), polar(k * turn), width),
          width * 0.73,
          width * 1.28,
          varied(accent),
          { rows: 3, cols: 5, fine: k % 2 === 0 },
        )
      }
    } else if (f === 'desertPea') {
      for (let k = 0; k < 4; k++) {
        const tip = shift(top, polar((k * pi) / 2), 0.077)
        blade(tip, (k * pi) / 2, 0.082, 0.219, 0.061, accent, { fold: 0.78, arch: -0.029 })
        bead(tip, 0.042, 0.055, colour('#281321'))
      }
    }
  }
}
export function plantations(b) {
  const {
    bead,
    blade,
    bloom,
    stem,
    phase,
    base,
    accent,
    rng,
    random,
    varied,
    m: { form: f, count, width: w },
  } = b
  const tea = f === 'tea',
    tobacco = f === 'tobacco',
    coffee = f === 'coffee',
    cocoa = f === 'cocoa'
  const bark = tobacco ? base : colour('#705342')
  stem(origin, up, cocoa ? 0.043 : 0.022, 0.005, bark, { cols: 12 })
  for (let i = 0; i < count; i++) {
    const a = i * turn + phase,
      t = (i + 0.5) / count
    if (tobacco) {
      blade(
        shift(origin, up, 0.07 + 0.78 * t),
        a,
        0.38 - 0.19 * t,
        0.19 * t - 0.079,
        w * (1 - 0.51 * t),
        base,
        { ripple: 0.16, arch: 0.15, twist: 0.31 * random() },
      )
      if (i < 9) {
        const pt = polar(a, 0.058, 1 + 0.085 * rng())
        stem(up, pt, 0.004, 0.009, base)
        bloom(pt, 0.036, accent, 5, 1, 0.57, { small: true })
      }
      continue
    }
    const start = shift(origin, up, tea ? 0.031 : (cocoa ? 0.38 : 0.126) + t * (cocoa ? 0.54 : 0.722))
    const end = polar(
      a,
      (tea ? 0.57 : 0.486) * (1 - 0.58 * t ** 3),
      tea ? 0.54 + 0.29 * t + 0.18 * rng() : start.y + 0.106 + 0.131 * rng(),
    )
    const sway = random() * 0.069
    const path = (u) =>
      mix(start, end, u)
        .addScaledVector(polar(a + pi / 2), sway * sin(pi * u))
        .addScaledVector(up, (tea ? -0.07 : 0.048) * sin(pi * u))
    b.sweep(path, (u) => 0.003 + (tea ? 0.013 : 0.009) * (1 - u), bark, { rows: 9, cols: 7 })
    const nodes = tea ? 16 : 9
    for (let j = 1; j <= nodes; j++) {
      const u = j / nodes
      const p = path(tea ? 0.19 + 0.81 * u : u)
      for (const sign of coffee ? [1, -1] : [j % 2 ? 1 : -1]) {
        const ang = a + sign * (1.43 - 0.66 * u) + random() * (tea ? 0.89 : 0.36)
        const size = (0.84 + rng() * 0.32) * (1 - 0.23 * u ** 4)
        blade(
          p,
          ang,
          size * w * (cocoa ? 4.2 : tea ? 4.08 : 3.35),
          (tea ? 0.062 : cocoa ? -0.089 : -0.034) + 0.069 * random(),
          w * size * (coffee ? 0.74 : tea ? 1.14 : 1),
          tea ? mix(base, accent, u ** 4 * 0.64) : shade(base, 0.71 + 0.43 * u),
          {
            arch: (0.021 + 0.029 * rng()) * size,
            twist: random() * 0.49,
            curve: random() * w * 0.43,
            ripple: coffee ? 0.139 : 0.073,
            rows: b.close ? 20 : 11,
            cols: b.close ? 10 : 6,
            power: tea ? 0.64 : 0.78,
          },
        )
        if (coffee && j < 8)
          for (let k = 0; k < 3; k++) {
            const berry = shift(p, polar(ang + k), 0.021).addScaledVector(up, 0.011 * random())
            bead(berry, 0.014, 0.016, rng() < 0.74 ? accent : base, { cols: 9, rows: 6 })
          }
      }
    }
    if (cocoa) {
      const pod = polar(a, 0.074, 0.23 + i * 0.056)
      stem(shift(origin, up, pod.y + 0.043), pod, 0.006, 0.005, bark)
      bead(pod, 0.037, 0.082, varied(accent), {
        axis: polar(a, 0.34, -0.94).normalize(),
        cols: 24,
        rows: 11,
        shape: (z, x) => (1 + 0.119 * cos(10 * x)) * (1 + 0.19 * z),
      })
    }
  }
}
export function landscaping(b) {
  const {
    sweep,
    bead,
    stem,
    blade,
    base,
    accent,
    varied,
    rng,
    random,
    phase,
    close,
    m: { form: f, count, width: w },
  } = b
  if (f === 'lawn') {
    const n = close ? 48 : 34
    b.patch(n, n, 1, (u, t) => [
      v(w * (2 * u - 1), 0, w * (2 * t - 1)),
      shade(base, 0.62 + 0.1 * sin(u * 6 * pi)),
    ])
    for (let x = 0; x < n; x++)
      for (let y = 0; y < n; y++) {
        const pt = v(w * ((2 * (x + rng())) / n - 1), 0, w * ((2 * (y + rng())) / n - 1))
        const a = (Math.floor((x * 6) / n) % 2 ? pi : 0) + random() * 0.68
        blade(
          pt,
          a,
          0.38,
          0.69 + 0.24 * rng(),
          0.087,
          varied(mix(base, accent, (Math.floor((x * 6) / n) % 2 ? 0.31 : 0.02) + rng() * 0.29)),
          { arch: 0.14, cols: 2, rows: 4, fine: y % 3 !== 0 },
        )
      }
    return
  }
  const hedge = f === 'hedge',
    ball = f === 'ball'
  const path = (t) =>
    ball ? v(0, 0.66, 0) : polar(phase + tau * 3.35 * t, w * (1 - 0.89 * t), 0.16 + 0.79 * t)
  if (!hedge) stem(origin, shift(origin, up, ball ? 0.64 : 0.93), 0.036, 0.018, colour('#654734'))
  if (hedge) {
    for (let k = 0; k < count; k++) {
      const c = v(w * ((2 * k) / (count - 1) - 1) * 0.79, 0.49, 0)
      b.patch(
        14,
        28,
        1,
        (u, t) => {
          const square = (x) => Math.sign(x) * abs(x) ** 0.24
          const x = square(cos(tau * u)),
            z = square(sin(tau * u)),
            r = square(sin(pi * t))
          return [
            c.clone().add(v(0.269 * r * x, -0.475 * square(cos(pi * t)), 0.326 * r * z)),
            shade(base, 0.59 + 0.34 * t),
          ]
        },
        { wrap: true, minRows: 5, minCols: 8 },
      )
    }
  } else if (ball) bead(path(0), w, w, shade(base, 0.82), { rows: 24, cols: 36 })
  else
    sweep(path, (t) => 0.108 - 0.055 * t, shade(base, 0.86), {
      rows: 95,
      cols: 15,
      minRows: 33,
      minCols: 6,
    })
  for (let j = 0; j < (close ? 1680 : 980); j++) {
    const t = rng(),
      a = turn * j,
      y = random(),
      d = polar(a, sqrt(1 - y * y), y)
    let pt
    if (hedge) {
      const side = j % 5
      pt =
        side === 0
          ? v(w * random(), 0.958, 0.32 * random())
          : side === 1
            ? v(Math.sign(y) * w, t, 0.323 * random())
            : v(w * random(), t, Math.sign(y) * 0.319)
    } else pt = shift(path(t), d, ball ? w : 0.114 - 0.059 * t)
    blade(
      pt,
      a,
      hedge ? 0.069 : 0.036,
      0.036 * random(),
      hedge ? 0.032 : 0.018,
      varied(mix(base, accent, 0.43 * rng())),
      { rows: 3, cols: 2, arch: 0.018, fine: j % 4 !== 0 },
    )
  }
}
