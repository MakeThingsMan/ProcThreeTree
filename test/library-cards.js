// The library draws only the cards near the viewport. Scroll through it to read them all.
// gpu.js places this script before each editor fixture.
globalThis.libraryCards = async (read) => {
  const trees = document.getElementById('trees')
  const seen = new Map()
  const scrollTo = (top) => {
    trees.scrollTop = top
    trees.dispatchEvent(new Event('scroll'))
  }
  scrollTo(0)
  for (;;) {
    for (const card of trees.querySelectorAll('.tree')) if (!seen.has(card)) seen.set(card, read(card))
    const before = trees.scrollTop
    scrollTo(before + Math.max(60, trees.clientHeight * 0.8))
    if (trees.scrollTop === before) break
  }
  scrollTo(0)
  return [...seen.values()]
}
