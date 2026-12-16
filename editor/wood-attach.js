// Follow branches and leaves back to the wood they grow from. Trees are made of separate tubes,
// so a cut through one of them has to decide which half keeps all the others.

function weld(count, read) {
  const ids = new Int32Array(count)
  const size = 2 * count + 1
  const slots = new Int32Array(size).fill(-1)
  const keys = new Float64Array(count * 3)
  let next = 0
  return {
    ids,
    get count() {
      return next
    },
    // `salt` keeps the two faces of the cut apart although they share positions.
    add(i, salt = 0) {
      const [px, py, pz] = read(i)
      const x = Math.round(px * 1e5),
        y = Math.round(py * 1e5),
        z = Math.round(pz * 1e5) * 4 + salt
      let slot =
        ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z | 0, 83492791)) >>> 0) % size
      for (; slots[slot] !== -1; slot = (slot + 1) % size) {
        const k = slots[slot] * 3
        if (keys[k] === x && keys[k + 1] === y && keys[k + 2] === z) return slots[slot]
      }
      keys.set([x, y, z], next * 3)
      return (slots[slot] = next++)
    },
  }
}

function sets(count) {
  const parent = Int32Array.from({ length: count }, (_, i) => i)
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  return {
    find,
    // The lowest id leads, which keeps shells in the order the tree grew them.
    join(a, b) {
      a = find(a)
      b = find(b)
      if (a < b) parent[b] = a
      else parent[a] = b
    },
  }
}

// Nearest wood to a point, over every vertex on a coarse grid.
function lookup(points, owners) {
  let size = 0
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < points.length; i++) {
    min[i % 3] = Math.min(min[i % 3], points[i])
    max[i % 3] = Math.max(max[i % 3], points[i])
  }
  size = Math.max(0.02, Math.hypot(...max.map((v, i) => v - min[i])) / 60)
  const cells = new Map()
  const key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512)
  const cell = (v, k) => Math.floor((v - min[k]) / size)
  for (let i = 0; i < owners.length; i++) {
    const k = key(cell(points[i * 3], 0), cell(points[i * 3 + 1], 1), cell(points[i * 3 + 2], 2))
    if (cells.has(k)) cells.get(k).push(i)
    else cells.set(k, [i])
  }
  return (px, py, pz, before = Infinity) => {
    const x = cell(px, 0),
      y = cell(py, 1),
      z = cell(pz, 2)
    let best = -1,
      nearest = Infinity
    for (let r = 0; r < 12 && nearest > ((r - 1) * size) ** 2; r++)
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++) {
          const face = Math.abs(i) === r || Math.abs(j) === r
          for (let k = -r; k <= r; k += face || !r ? 1 : 2 * r)
            for (const id of cells.get(key(x + i, y + j, z + k)) ?? []) {
              if (owners[id] >= before) continue
              const d =
                (points[id * 3] - px) ** 2 +
                (points[id * 3 + 1] - py) ** 2 +
                (points[id * 3 + 2] - pz) ** 2
              if (d < nearest) {
                nearest = d
                best = owners[id]
              }
            }
        }
    return best
  }
}

/**
 * Sort the triangles of a local cut into its two halves.
 *
 * `corners` holds x, y, z for every triangle corner in growth order. `faces` is 0 or 1 for
 * triangles on that side of the cut face and -1 elsewhere; `rim` marks corners on the cut.
 * Returns the side of each triangle and a lookup for leaves, or null if the wood still holds.
 */
export function attach(corners, faces, rim, height) {
  const count = faces.length
  const read = (i) => [corners[i * 3], corners[i * 3 + 1], corners[i * 3 + 2]]
  const points = weld(count * 3, read),
    uncut = weld(count * 3, read)
  const a = new Int32Array(count * 3),
    b = new Int32Array(count * 3)
  for (let i = 0; i < count * 3; i++) {
    a[i] = points.add(i, rim[i] ? 1 + faces[Math.floor(i / 3)] : 0)
    b[i] = uncut.add(i)
  }
  const shells = sets(points.count),
    whole = sets(uncut.count)
  for (let i = 0; i < count * 3; i += 3) {
    for (const j of [1, 2]) {
      shells.join(a[i], a[i + j])
      whole.join(b[i], b[i + j])
    }
  }
  // First triangle, cut side and owner for each shell.
  const info = new Map(),
    rooted = new Set()
  for (let i = 0; i < count; i++) {
    const id = shells.find(a[i * 3]),
      tree = whole.find(b[i * 3])
    if (!info.has(id)) {
      info.set(id, { id, first: i, side: -1, base: !rooted.has(tree), links: [] })
      rooted.add(tree)
    }
    if (!rim[i * 3] && !rim[i * 3 + 1] && !rim[i * 3 + 2]) continue
    const shell = info.get(id)
    if (shell.side >= 0 && shell.side !== faces[i]) return null
    shell.side = faces[i]
  }
  const order = new Int32Array(count * 3)
  for (let i = 0; i < order.length; i++) order[i] = info.get(shells.find(a[i])).first
  const nearest = lookup(corners, order)
  const byFirst = new Map([...info.values()].map((shell) => [shell.first, shell]))
  for (const shell of info.values()) {
    if (!shell.base || !shell.first) continue
    const parent = byFirst.get(nearest(...read(shell.first * 3), shell.first))
    if (!parent) continue
    shell.links.push(parent)
    parent.links.push(shell)
  }
  const queue = [...info.values()].filter((shell) => shell.side >= 0)
  for (const shell of queue)
    for (const other of shell.links) {
      if (other.side >= 0) continue
      other.side = shell.side
      queue.push(other)
    }
  for (const shell of info.values())
    if (shell.side < 0) shell.side = height(...read(shell.first * 3)) >= 0 ? 0 : 1
  return {
    sides: Int8Array.from({ length: count }, (_, i) => info.get(shells.find(a[i * 3])).side),
    leaf(x, y, z) {
      const shell = byFirst.get(nearest(x, y, z))
      return shell ? shell.side : height(x, y, z) >= 0 ? 0 : 1
    },
  }
}
