import { v, up, polar, shift, shade, mix, pi, tau, clamp } from './brush.js'
const { sin, cos, sqrt, max, min } = Math

// A thin sheet that fans out of a narrow holdfast. The folds grow toward a rounded
// margin, so neighbouring sheets read as ruffles and never as pointed blades.
export function ruffle(
  b,
  root,
  a,
  size,
  { spread = 1.2, rise = 1, curl = 0.4, fold = 0.2, waves = 3, seed = 0, tile = 1, rows, cols, paint },
) {
  const side = polar(a + pi / 2)
  b.patch(
    rows,
    cols,
    tile,
    (u, t) => {
      const x = 2 * u - 1,
        ang = x * spread,
        k = t ** 0.85
      const lobe = 0.06 * sin(5 * x + seed) + 0.035 * sin(11 * x - seed)
      const r = size * k * (0.78 + 0.22 * cos(1.45 * x) + lobe * k)
      const lift = rise - curl * k * k
      const e = polar(a, cos(lift), sin(lift)),
        n = polar(a, -sin(lift), cos(lift))
      const wave =
        sin(waves * pi * x + seed + 1.2 * k) * k ** 1.7 +
        0.42 * sin((waves * 2 + 1) * pi * x - 1.7 * seed) * k ** 4 +
        0.35 * sin(4 * k + seed) * k
      const pt = shift(root, side, sin(ang) * r)
        .addScaledVector(e, cos(ang) * r + size * 0.02)
        .addScaledVector(n, size * fold * wave)
      return [pt, paint(k, x, wave)]
    },
    { minRows: 5, minCols: 10 },
  )
}

// Fucus: one strap that keeps its width and forks again and again, with a raised
// midrib and paired air bladders set into the blade.
export function bladderwrack(b) {
  const {
    patch,
    bead,
    base,
    accent,
    phase,
    rng,
    random,
    close,
    varied,
    m: { count, width },
  } = b
  function strap(from, dir, face, lean, len, w, depth, tint) {
    const last = !depth
    const across = dir.clone().cross(face).normalize()
    const end = shift(dir, across, lean).normalize()
    const path = (t) =>
      shift(from, dir, len * (t - 0.5 * t * t))
        .addScaledVector(end, len * 0.5 * t * t)
        .addScaledVector(face, len * 0.1 * sin(pi * t))
    const wide = (t) =>
      last
        ? w * (1 + 0.35 * sin(pi * min(1, t * 1.2)) * t) * sqrt(max(0.0004, 1 - t ** 9))
        : w * (1 + 0.45 * t ** 4)
    const c = mix(tint, accent, (3 - depth) * 0.14)
    patch(
      close ? 10 : last ? 7 : 5,
      close ? 8 : 4,
      1,
      (u, t) => {
        const x = 2 * u - 1,
          s = last ? 1 - (1 - t) ** 1.6 : t
        const pt = shift(path(s), across, x * wide(s)).addScaledVector(
          face,
          w * (0.24 * (1 - x * x) ** 2 + 0.12 * sin(9 * s + 5 * x) * x * x + (last ? 0.25 * s * (1 - x * x) : 0)),
        )
        return [pt, shade(mix(c, accent, last ? 0.5 * s : 0), 0.82 + 0.2 * s - 0.14 * (1 - x * x) ** 4)]
      },
      { minRows: 2, minCols: 2 },
    )
    if (depth && depth < 3)
      for (const sign of [-1, 1])
        bead(shift(path(0.6), across, sign * w * 0.52), w * 0.5, w * 0.78, shade(mix(c, accent, 0.8), 1.15), {
          axis: dir,
          rows: 5,
          cols: 7,
          tile: 3,
          fine: depth === 1,
        })
    if (last) return
    const tip = path(1),
      next = path(1).sub(path(0.97)).normalize(),
      turned = face.clone().addScaledVector(across, 0.3 * random()).normalize()
    for (const sign of [-1, 1])
      strap(
        shift(tip, next, -0.01),
        next,
        turned.clone().addScaledVector(next, -turned.dot(next)).normalize(),
        sign * (0.5 + 0.22 * rng()),
        len * (0.76 + 0.2 * rng()),
        w * 0.9,
        depth - 1,
        tint,
      )
  }
  for (let i = 0; i < count; i++) {
    const a = phase + (i * tau) / count + 0.4 * random(),
      open = 0.12 + 0.5 * rng()
    const dir = polar(a, sin(open), cos(open)),
      face = polar(a, -cos(open), sin(open))
    strap(polar(a, 0.03), dir, face, 0.2 * random(), 0.24 + 0.07 * rng(), width * 0.7, 3, varied(base))
  }
}

// Macrocystis: flexible stipes bend over in the current. Every blade leaves its own
// pear-shaped float and trails downstream.
export function giantKelp(b) {
  const {
    sweep,
    bead,
    blade,
    base,
    accent,
    phase,
    rng,
    random,
    varied,
    m: { count, width },
  } = b
  const flow = polar(0.15 + phase * 0.06),
    side = v(-flow.z, 0, flow.x)
  for (let i = 0; i < 9; i++)
    sweep(
      (t) => shift(polar(i * 2.4, 0.075 * t), up, 0.035 * (1 - t * t)),
      (t) => 0.008 * (1 - 0.7 * t),
      shade(base, 0.8),
      { rows: 3, cols: 5, fine: i % 2 === 0 },
    )
  for (let i = 0; i < count; i++) {
    const l = 0.7 + 0.3 * rng(),
      foot = polar(phase + i * 2.4, sqrt(i / count) * 0.15),
      sway = 0.3 + 0.32 * rng(),
      drift = 0.2 * random()
    const path = (t) =>
      shift(foot, up, l * t * (1 - 0.16 * t ** 4))
        .addScaledVector(flow, sway * t ** 2.3)
        .addScaledVector(side, drift * t + 0.035 * sin(t * 8 + i))
    sweep(path, (t) => 0.0052 * (1 - 0.5 * t), mix(base, accent, 0.4), { rows: 19, cols: 5, minRows: 6 })
    const n = 20
    for (let j = 1; j <= n; j++) {
      const t = (j + 0.4 * random()) / n,
        at = path(min(1, t)),
        s = j % 2 ? 1 : -1
      const out = flow
        .clone()
        .addScaledVector(side, s * (0.75 + 0.3 * rng()))
        .addScaledVector(up, 0.35)
        .normalize()
      const float = shift(at, out, 0.03)
      bead(float, 0.0115, 0.026, accent, { axis: out, cols: 6, rows: 5, shape: (z) => 1 - 0.3 * z })
      const len = (0.31 - 0.17 * t ** 3) * (0.8 + 0.3 * rng()),
        dip = 0.02 + 0.13 * rng(),
        ph = rng() * tau,
        start = shift(float, out, 0.022)
      const lateral = side.clone().addScaledVector(up, 0.5 * random()).normalize()
      blade(start, flow, len, 0, width * 0.72, varied(mix(base, accent, 0.25 + 0.35 * t)), {
        mid: (q) =>
          shift(start, out, 0.15 * q * (1 - 0.5 * q))
            .addScaledVector(flow, len * q ** 1.25)
            .addScaledVector(up, -dip * len * 2 * q * q + 0.03 * sin(5 * q + ph) * q)
            .addScaledVector(lateral, 0.018 * sin(7 * q + ph) * q),
        axis: shift(up, side, s * (0.2 + 0.4 * rng())).normalize(),
        rows: 11,
        cols: 4,
        power: 0.42,
        ripple: 0.3,
        fold: 0.12,
        twist: 0.7 * random(),
      })
    }
  }
}
