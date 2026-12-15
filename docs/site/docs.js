// Search, filters and small conveniences. Every page reads normally without this file.
const script = document.currentScript
const root = script.dataset.root
const page = document.documentElement
const $ = (selector, from = document) => from.querySelector(selector)
const $$ = (selector, from = document) => [...from.querySelectorAll(selector)]
const create = (tag, text = '', className = '') => {
  const el = document.createElement(tag)
  el.append(text)
  el.className = className
  return el
}

// The old guide was a single page. Send its anchors to the pages that replaced them.
const moved = {
  start: 'tutorials/first-tree',
  describe: 'tutorials/describe-a-tree',
  draw: 'tutorials/draw-a-tree',
  roots: 'tutorials/crown-and-roots',
  detail: 'guides/levels',
  formats: 'engines/formats',
  'shader-graph': 'tutorials/cel-shaded-tree',
  sprites: 'tutorials/animated-sprite',
  videos: 'tutorials/grove-in-four-engines',
  unity: 'engines/unity',
  unreal: 'engines/unreal',
  godot: 'engines/godot',
  blender: 'engines/blender',
  bridge: 'engines/live-bridge',
  fixes: 'reference/troubleshooting',
  downloads: 'reference/downloads',
}
const filter = $('#filter')
const old = filter && moved[location.hash.slice(1)]
if (old) location.replace(old + '.html')

$('.theme').onclick = () => {
  page.dataset.theme = page.dataset.theme === 'dark' ? 'light' : 'dark'
  try {
    localStorage.setItem('docs-theme', page.dataset.theme)
  } catch {}
}
const menu = $('.menu')
menu.onclick = () => menu.setAttribute('aria-expanded', page.classList.toggle('open'))
const here = $('nav [aria-current]')
if (here) $('#nav').scrollTop = here.offsetTop - innerHeight / 3

for (const button of $$('[data-copy]'))
  button.onclick = async () => {
    const code = $('code', button.parentNode)
    try {
      await navigator.clipboard.writeText(code.textContent)
      button.textContent = 'Copied'
    } catch {
      getSelection().selectAllChildren(code)
      button.textContent = 'Selected'
    }
    setTimeout(() => (button.textContent = 'Copy'), 1600)
  }

// Mark the section being read.
const contents = $$('.toc a')
if (contents.length) {
  const heads = contents.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))))
  const mark = () => {
    let at = heads.findLastIndex((h) => h.getBoundingClientRect().top < 120)
    if (scrollY + innerHeight >= page.scrollHeight - 4) at = heads.length - 1
    contents.forEach((a, i) => a.classList.toggle('here', i === at))
  }
  addEventListener('scroll', mark, { passive: true })
  mark()
}

// The index loads the first time someone searches.
let loading
function load() {
  loading ??= new Promise((done, fail) => {
    const el = create('script')
    el.src = root + 'search-index.js' + new URL(script.src).search
    el.onload = () => done(window.docsIndex)
    el.onerror = () => {
      loading = null
      fail(Error('Search could not load. Check your connection.'))
    }
    document.head.append(el)
  })
  return loading
}

const fold = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const quote = (text) => text.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')
let folded
// Every word must match the start of a word on the page. Titles and headings count most.
function search({ pages, entries }, query, section = '', tag = '') {
  folded ??= entries.map(([id, heading, , extract, rest]) => [
    ' ' + fold(pages[id][0]),
    ' ' + fold(heading),
    ' ' + fold(extract),
    ' ' + fold(rest),
  ])
  const terms = fold(query)
    .split(/[^\p{L}\p{N}.-]+/u)
    .filter(Boolean)
  if (!terms.length) return { terms, hits: [] }
  const tests = terms.map(
    (term) => new RegExp('[^\\p{L}\\p{N}]' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u'),
  )
  const phrase = ' ' + terms.join(' ')
  const best = new Map()
  for (const [i, entry] of entries.entries()) {
    const id = entry[0],
      [, , group, , tags] = pages[id]
    if ((section && group !== section) || (tag && !tags.includes(tag))) continue
    const [title, heading, extract, rest] = folded[i]
    let score = heading === ' ' ? 1 : 0
    for (const test of tests) {
      const found =
        (test.test(title) ? 12 : 0) +
        (test.test(heading) ? 14 : 0) +
        (test.test(extract) ? 4 : 0) +
        (test.test(rest) ? 2 : 0)
      score = found ? score + found : -Infinity
    }
    if (score < 0) continue
    if (heading === ' ') score += title === phrase ? 60 : title.includes(phrase) ? 16 : 0
    else if (heading.includes(phrase)) score += heading === phrase ? 20 : 12
    if (group === 'tutorials') score += 3
    // Two results from one page are enough.
    const list = best.get(id) ?? []
    list.push([score, entry])
    best.set(id, list.sort((a, b) => b[0] - a[0]).slice(0, 2))
  }
  const hits = [...best.values()].flat().sort((a, b) => b[0] - a[0])
  return { terms, hits: hits.slice(0, 24).map(([, entry]) => entry) }
}

function show(box, { pages }, { terms, hits }) {
  const split = new RegExp('(' + terms.map(quote).join('|') + ')', 'iu')
  const light = (text) => {
    const out = document.createDocumentFragment()
    for (const [i, part] of text.split(split).entries()) out.append(i % 2 ? create('mark', part) : part)
    return out
  }
  box.replaceChildren(
    ...hits.map(([id, heading, anchor, extract]) => {
      const [title, url, , section] = pages[id]
      const a = create('a', '', 'hit')
      a.href = root + url + (anchor ? '#' + anchor : '')
      a.append(
        create('small', section),
        create('b', light(heading ? title + ' › ' + heading : title)),
        create('p', light(extract)),
      )
      return a
    }),
  )
}

if (filter) {
  const hits = $('#hits'),
    found = $('.found')
  const params = new URLSearchParams(location.search)
  const state = Object.fromEntries(['section', 'tag', 'q'].map((key) => [key, params.get(key) ?? '']))
  filter.value = state.q
  let turn = 0
  const update = async () => {
    const mine = ++turn
    const q = (state.q = filter.value.trim())
    for (const key of ['section', 'tag'])
      for (const button of $$(`button[data-${key}]`))
        button.setAttribute('aria-pressed', button.dataset[key] === state[key])
    let count = 0
    for (const group of $$('[data-group]')) {
      let left = 0
      for (const card of $$('a', group)) {
        card.hidden = !!state.tag && !card.dataset.tags.split(' ').includes(state.tag)
        left += !card.hidden
      }
      group.hidden = !!q || !left || (!!state.section && group.id !== state.section)
      if (!group.hidden) count += left
    }
    hits.hidden = !q
    found.textContent = state.section || state.tag ? count + (count === 1 ? ' page' : ' pages') : ''
    if (q)
      try {
        const index = await load()
        if (mine !== turn) return
        const result = search(index, q, state.section, state.tag)
        show(hits, index, result)
        const n = result.hits.length
        found.textContent = n
          ? n + (n === 1 ? ' result' : ' results')
          : 'Nothing matches “' + q + '”. Try fewer words or clear a filter.'
      } catch (error) {
        found.textContent = error.message
      }
  }
  // Keep the address shareable without adding history entries.
  const remember = () => {
    const query = new URLSearchParams(Object.entries(state).filter(([, value]) => value)).toString()
    try {
      history.replaceState(null, '', (query ? '?' + query : location.pathname) + location.hash)
    } catch {}
  }
  const change = () => {
    update()
    remember()
  }
  filter.oninput = change
  filter.onfocus = () => load().catch(() => {})
  for (const button of $$('.finder button'))
    button.onclick = () => {
      const key = 'tag' in button.dataset ? 'tag' : 'section'
      state[key] = button.dataset[key]
      change()
    }
  update()
}

// Quick search from any page.
let dialog
function quickSearch() {
  if (filter) {
    scrollTo({ top: 0 })
    filter.focus()
    return
  }
  dialog ??= searchDialog()
  dialog.showModal()
  $('input', dialog).select()
  dialog.run()
}
function searchDialog() {
  const box = create('dialog')
  box.setAttribute('aria-label', 'Search the docs')
  const label = create('label'),
    input = create('input'),
    chips = create('div', '', 'chips topics'),
    list = create('div', '', 'list')
  input.type = 'search'
  input.placeholder = 'Search the docs'
  input.autocomplete = 'off'
  input.spellcheck = false
  input.setAttribute('aria-label', 'Search the docs')
  label.append($('.find svg').cloneNode(true), input, create('kbd', 'Esc'))
  box.append(label, chips, list)
  document.body.append(box)
  let section = '',
    at = 0
  const choose = (next) => {
    const rows = $$('.hit', list)
    at = Math.max(0, Math.min(rows.length - 1, next))
    rows.forEach((row, i) => row.classList.toggle('on', i === at))
    rows[at]?.scrollIntoView({ block: 'nearest' })
  }
  box.run = async () => {
    try {
      const index = await load()
      if (!chips.childElementCount) {
        const names = new Map([['', 'Everything'], ...index.pages.map((p) => [p[2], p[3]])])
        for (const [id, name] of names) {
          const button = create('button', name)
          button.type = 'button'
          button.dataset.id = id
          button.onclick = () => {
            section = id
            box.run()
            input.focus()
          }
          chips.append(button)
        }
      }
      for (const button of chips.children)
        button.setAttribute('aria-pressed', button.dataset.id === section)
      const q = input.value.trim()
      if (!q) return list.replaceChildren()
      const result = search(index, q, section)
      show(list, index, result)
      if (result.hits.length) choose(0)
      else list.append(create('p', 'Nothing matches. Try fewer words.'))
    } catch (error) {
      list.replaceChildren(create('p', error.message))
    }
  }
  input.oninput = box.run
  box.onkeydown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      choose(at + (event.key === 'ArrowDown' ? 1 : -1))
    } else if (event.key === 'Enter' && event.target === input) {
      event.preventDefault()
      $('.hit.on', list)?.click()
    }
  }
  box.onclick = (event) => {
    if (event.target === box || event.target.closest('.hit')) box.close()
  }
  return box
}
$('[data-search]').onclick = (event) => {
  event.preventDefault()
  quickSearch()
}
addEventListener('keydown', (event) => {
  const typing = event.target.closest?.('input, textarea, select')
  const shortcut =
    event.key === '/' ? !typing : event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)
  if (!shortcut || event.altKey) return
  event.preventDefault()
  if (!dialog?.open) quickSearch()
})
