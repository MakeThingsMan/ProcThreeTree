// Keep only the cards near the viewport in the document. Every theme, resize and drag
// restyles what is on the page, and the full library is thousands of elements.
// Cards in one view share a height, so a single measurement places the rest.
const overscan = 3

export function virtualList(root, body) {
  let items = [],
    cardFor = null,
    first = 0,
    last = 0,
    row = 0,
    gap = 0,
    columns = 1
  function measure() {
    const card = root.firstElementChild
    if (!card?.offsetHeight) return false
    const style = getComputedStyle(root)
    columns = style.display === 'grid' ? style.gridTemplateColumns.split(' ').length : 1
    // Measure before replacing cards so neither spacer forces a partial layout.
    gap = parseFloat(style.rowGap) || 0
    row = card.getBoundingClientRect().height + gap
    return row > 0
  }
  // A short window scrolls the whole panel body instead of the list.
  function visible() {
    const box = root.getBoundingClientRect(),
      frame = body.getBoundingClientRect()
    const top = Math.max(box.top, frame.top, 0)
    const bottom = Math.min(box.bottom, frame.bottom, innerHeight)
    const start = root.scrollTop + top - box.top
    return [start, start + Math.max(0, bottom - top)]
  }
  function spacer(side, rows) {
    // The spacer is a grid row, so the grid adds one gap of its own.
    if (rows > 0) {
      root.style.setProperty('--' + side, rows * row - gap + 'px')
      root.dataset[side] = ''
    } else delete root.dataset[side]
  }
  function place(a, b) {
    first = a
    last = b
    const cards = new Set()
    for (let i = a; i < b; i++) cards.add(cardFor(items[i]))
    const focused = document.activeElement
    for (const child of [...root.children]) {
      if (cards.has(child)) continue
      // Tab continues from the list when a focused card scrolls out of it.
      if (child === focused) root.focus({ preventScroll: true })
      child.remove()
    }
    let cursor = root.firstElementChild
    for (const card of cards) {
      if (card === cursor) cursor = cursor.nextElementSibling
      else root.insertBefore(card, cursor)
    }
  }
  function update(force = false) {
    if (!items.length) return
    if (!root.firstElementChild || root.firstElementChild.className === 'empty')
      place(0, Math.min(items.length, 12))
    if (!row && !measure()) return
    const rows = Math.ceil(items.length / columns)
    const [top, bottom] = visible()
    const from = Math.max(0, Math.min(rows - 1, Math.floor(top / row)) - overscan)
    const to = Math.min(rows, Math.ceil(bottom / row) + overscan)
    const a = from * columns,
      b = Math.min(items.length, Math.max(to * columns, a + columns))
    if (!force && a === first && b === last) return
    place(a, b)
    spacer('before', from)
    spacer('after', rows - Math.ceil(b / columns))
  }
  root.tabIndex = -1
  body.addEventListener('scroll', () => update(), { capture: true, passive: true })
  function layout() {
    if (measure()) update(true)
  }
  new ResizeObserver(layout).observe(root)
  return {
    layout,
    show(next, create) {
      items = next
      cardFor = create
      row = 0
      delete root.dataset.before
      delete root.dataset.after
      // Measure the new view with real cards before placing the rest.
      place(0, Math.min(items.length, 12))
      update(true)
    },
    clear(message) {
      items = []
      delete root.dataset.before
      delete root.dataset.after
      root.replaceChildren(message)
    },
  }
}
