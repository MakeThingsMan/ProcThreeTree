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
    // Include the virtual list's overscan instead of repeatedly laying out
    // the same cards while checking every row in the expanded catalogue.
    const last = trees.lastElementChild?.getBoundingClientRect()
    scrollTo(before + Math.max(60, last ? last.top - trees.getBoundingClientRect().top : 0))
    if (trees.scrollTop === before) break
  }
  scrollTo(0)
  return [...seen.values()]
}
