import { up, polar, shift, mix, shade, pi, tau, turn } from './brush.js'
const { sin, cos, sqrt, abs } = Math

function saltmarsh(b) {
  const {
    stem,
    sweep,
    blade,
    bead,
    base,
    accent,
    phase,
    rng,
    close,
    m: { form: f, width: w, count },
  } = b
  const glass = f === 'glasswort'
  function jointed(root, dir, n, size, depth = 0) {
    let from = root
    for (let j = 0; j < n; j++) {
      const to = shift(from, dir, 3.28 * size)
      const c = mix(base, accent, (j / n) ** 2 * 0.98)
      sweep(
        (t) => mix(from, to, t),
        (t) => size * (0.7 + 0.37 * t + 0.156 * sin(t * pi) - 0.414 * t ** 7),
        c,
        { tile: 3, rows: 5, cols: close ? 9 : 6, fine: depth > 1 },
      )
      if (n >= 7 && j > 1 && j < n - 2 && j % 2 === 0)
        for (let k = 0; k < 2; k++) {
          const d = polar(j * turn + pi * k, 0.535, 0.86)
          jointed(from, shift(d, dir, 0.76).normalize(), n - j - 1, size * 0.714, depth + 1)
        }
      from = to
    }
  }
  for (let i = 0; i < count; i++) {
    const a = i * turn + phase,
      k = sqrt(i / count),
      h = (0.74 + 0.28 * rng()) * (1 - 0.28 * k)
    const foot = polar(a, k * 0.193)
    if (glass) {
      jointed(foot, polar(a, k * 0.91, 1).normalize(), 9 + Math.floor(5 * rng()), w)
      continue
    }
    const path = (t) =>
      polar(a + 0.097 * sin(i + t * 6), k * 0.193 + t * 0.59 * k, t * h)
    sweep(path, (t) => 0.014 * (1 - 0.58 * t), base, {
      rows: 11,
      cols: 6,
      minRows: 4,
    })
    for (let j = 0; j < 6; j++) {
      const t = j / 6
      const pt = path(0.033 * t)
      const len = w * 4.8 * (1.02 - 0.46 * t)
      blade(pt, a + j * turn, len, 0.21 * len, w, base, {
        arch: len * 0.33,
        fold: 0.18,
        ripple: 0.067,
        flare: 0.74,
        rows: close ? 21 : 14,
        paint: (t, x, c) => shade(c, 1 + 0.58 * abs(x) ** 6),
      })
    }
    for (let j = 0; j < 9; j++) {
      const dir = a + j * turn,
        node = path(0.59 + (0.39 * j) / 9)
      const at = shift(node, polar(dir), j === 0 ? 0.003 : 0.14 + 0.09 * rng()).addScaledVector(
        up,
        j === 0 ? h * 0.44 : 0.11,
      )
      stem(node, at, 0.0069, 0.0043, base)
      for (let m = 0; m < 4; m++) {
        const d = polar(dir + m * turn),
          tip = shift(at, d, 0.052 + rng() * 0.034).addScaledVector(up, 0.049)
        stem(at, tip, 0.0029, 0.0016, base)
        for (let n = 0; n < 6; n++) {
          const pt = shift(mix(at, tip, (n + 0.52) / 6), polar(n * turn), 0.009)
          bead(pt, 0.013, 0.022, b.varied(accent, 0.63), {
            cols: 5,
            rows: 3,
            fine: n % 3 !== 0,
            shape: (z) => 1 + 0.54 * z,
          })
        }
      }
    }
  }
}

export function marshes(b) {
  const {
    sweep,
    stem,
    blade,
    bead,
    base,
    accent,
    phase,
    rng,
    random,
    close,
    m: { form: f, width: w, count },
  } = b
  const sedge = f === 'pendula',
    papyrus = f === 'papyrus',
    rush = f === 'rush',
    joint = f === 'horsetail'
  if (!sedge && !papyrus && !rush && !joint) return saltmarsh(b)
  for (let i = 0; i < count; i++) {
    const a = phase + turn * i,
      q = sqrt((i + 0.5) / count),
      h = (0.78 + 0.28 * rng()) * (1 - (rush ? 0.35 : 0.21) * q)
    const foot = polar(a, q * (rush ? 0.114 : joint ? 0.32 : 0.177))
    const path = (t) =>
      shift(foot, polar(a), q * t * t * (sedge ? 0.572 : papyrus ? 0.374 : 0.234)).addScaledVector(
        up,
        h * t * (1 - (sedge ? 0.34 : 0.092) * t ** 5),
      )
    const r = papyrus ? 0.0091 : sedge ? 0.005 : w
    sweep(path, (t) => r * (1 - (rush ? 0.99 * t ** 5 : 0.45 * t)), b.varied(base), {
      rows: close ? 19 : 12,
      cols: close ? 8 : 5,
      minRows: 4,
      tile: 0,
      paint: (t, x, c) => shade(c, 0.58 + t * 0.52 + 0.093 * cos(4 * x)),
    })
    const at = path(1)
    if (papyrus) {
      for (let j = 0; j < 86; j++) {
        const d = a + j * turn,
          k = j / 86,
          length = w * (1 - 0.65 * k) * (0.77 + 0.25 * rng())
        const end = blade(at, d, length, w * (1.19 * k - 0.54), 0.0022, j % 3 ? base : accent, {
          arch: length * (0.23 + 0.21 * rng()),
          curve: 0.05 * random(),
          rows: close ? 12 : 8,
          cols: 2,
          minRows: 4,
          fine: j % 2 === 1,
        })
        if (j % 4 === 0)
          for (let l = -1; l <= 1; l++)
            blade(end, d + 0.62 * l, 0.034, 0.026, 0.0043, accent, {
              rows: 3,
              cols: 2,
              minRows: 2,
              fine: true,
            })
      }
      for (let j = 0; j < 4; j++)
        blade(at, a + j * 1.57, w, -0.25, 0.014, base, { arch: 0.071, flare: -0.56 })
    } else if (sedge) {
      for (let j = 0; j < 10; j++) {
        const k = j / 10
        blade(foot, a + j * turn, 0.64 - 0.31 * k, 0.26 * k + 0.1, w, base, {
          arch: 0.21 + 0.22 * k,
          twist: random() * 0.48,
          fold: 0.73,
          rows: close ? 18 : 11,
        })
      }
      for (let j = 0; j < 5; j++) {
        const pt = path(0.672 + j * 0.081),
          dir = a + j * turn
        const droop = (t) =>
          shift(pt, polar(dir), 0.085 * sin(t * 1.94)).addScaledVector(up, -0.27 * t * t)
        sweep(droop, (t) => 0.0018 + 0.0072 * sin(pi * t) ** 0.6, accent, {
          rows: close ? 31 : 19,
          cols: 6,
          tile: 3,
          minRows: 5,
          paint: (t) => shade(accent, 0.78 + 0.26 * cos(17 * pi * t)),
        })
      }
    } else if (joint) {
      for (let j = 1; j <= 10; j++) {
        const t = j / 11,
          pt = path(t),
          spurs = 5 + (j % 4)
        stem(pt, path(t + 0.018), r * 1.34, r * 1.21, accent, { cols: 8 })
        for (let k = 0; k < spurs; k++) {
          const d = (tau * k) / spurs + 0.36 * j + a
          const tip = shift(pt, polar(d), (0.127 + 0.037 * random()) * (1 - 0.7 * t)).addScaledVector(
            up,
            0.102 + 0.072 * rng(),
          )
          stem(pt, tip, r * 0.35, r * 0.049, base, { cols: 4 })
        }
      }
      if (i % 2 === 0) bead(at, 0.018, 0.047, accent)
    } else if (i % 3 === 0) {
      for (let j = 0; j < 9; j++) {
        const pt = path(0.73),
          end = shift(pt, polar(a + turn * j), 0.026 * rng() + 0.024).addScaledVector(up, 0.073 * rng())
        stem(pt, end, 0.0018, 0.0011, base)
        bead(end, 0.006, 0.012, b.varied(accent))
      }
    }
  }
}
