import english from './en-US.json' with { type: 'json' }
import spanish from './es-ES.json' with { type: 'json' }
import chinese from './zh-CN.json' with { type: 'json' }
import japanese from './ja-JP.json' with { type: 'json' }
import german from './de-DE.json' with { type: 'json' }
import portuguese from './pt-BR.json' with { type: 'json' }
import french from './fr-FR.json' with { type: 'json' }
import korean from './ko-KR.json' with { type: 'json' }
import italian from './it-IT.json' with { type: 'json' }
import polish from './pl-PL.json' with { type: 'json' }
import filipino from './fil-PH.json' with { type: 'json' }
import hindi from './hi-IN.json' with { type: 'json' }
import indonesian from './id-ID.json' with { type: 'json' }
import vietnamese from './vi-VN.json' with { type: 'json' }
import bengali from './bn-IN.json' with { type: 'json' }
import russian from './ru-RU.json' with { type: 'json' }
import ukrainian from './uk-UA.json' with { type: 'json' }

const packs = {
  'en-US': english,
  'es-ES': spanish,
  'zh-CN': chinese,
  'ja-JP': japanese,
  'de-DE': german,
  'pt-BR': portuguese,
  'fr-FR': french,
  'ko-KR': korean,
  'it-IT': italian,
  'pl-PL': polish,
  'fil-PH': filipino,
  'hi-IN': hindi,
  'id-ID': indonesian,
  'vi-VN': vietnamese,
  'bn-IN': bengali,
  'ru-RU': russian,
  'uk-UA': ukrainian,
}
export const languages = Object.keys(packs)
const countries = {
  ...Object.fromEntries(languages.map((id) => [id.split('-')[1].toLowerCase(), id])),
  // A country-only override needs a default even when two packs share a region.
  in: 'hi-IN',
  bd: 'bn-IN',
}
export function culture(
  preferred = globalThis.navigator?.languages ?? globalThis.navigator?.language,
  override = 'auto',
) {
  const country = String(override).toLowerCase()
  if (Object.hasOwn(countries, country)) return countries[country]
  for (const locale of [override, ...[preferred].flat()]) {
    const language = String(locale).split(/[-_]/)[0].toLowerCase()
    if (language === 'tl') return 'fil-PH'
    const match = languages.find((id) => id.startsWith(language + '-'))
    if (match) return match
  }
  return 'en-US'
}

let current = culture()
export function t(key, values = [], locale = current) {
  if (!Object.hasOwn(english, key)) return key
  const message = (packs[locale] ?? packs[culture([], locale)])?.[key] ?? english[key]
  return message.replace(/\{(\d+)\}/g, (token, i) => values[i] ?? token)
}

// Studio builds controls from English labels, including labels from the public
// generator. Resolve them here, never on the recipe or catalog objects.
const keys = new Map()
const messages = new Map()
for (const [key, text] of Object.entries(english)) {
  if (!key.startsWith('message.')) {
    keys.set(text, key)
    continue
  }
  const parts = text.split(/\{\d+\}/)
  const initial = parts[0][0] || ''
  if (!messages.has(initial)) messages.set(initial, [])
  messages.get(initial).push({ key, parts })
}
for (const group of messages.values())
  group.sort((a, b) => b.parts.join('').length - a.parts.join('').length)

function lookup(text) {
  return keys.get(text) ?? keys.get(text[0]?.toUpperCase() + text.slice(1))
}

function match(text, parts) {
  if (!text.startsWith(parts[0]) || !text.endsWith(parts.at(-1))) return
  let start = parts[0].length
  const values = []
  for (let i = 1; i < parts.length; i++) {
    const end = i === parts.length - 1 ? text.length - parts[i].length : text.indexOf(parts[i], start)
    if (end <= start) return
    const value = text.slice(start, end)
    values.push(value)
    start = end + parts[i].length
  }
  return values
}

function phrase(text) {
  const key = lookup(text)
  if (key) return t(key)
  const counted = text.match(/^(.+?)(\s*·\s*\d+)$/)
  const collection = counted && lookup(counted[1])
  if (collection) return t(collection) + counted[2]
  const compound = text.includes('·') || text.includes('\n')
  for (const initial of [text[0], '']) {
    for (const { key, parts } of messages.get(initial) ?? []) {
      if (compound && !parts.some((part) => part.includes('·'))) continue
      const values = match(text, parts)
      if (values?.some((value) => /[·\n]/.test(value))) continue
      if (values)
        return t(
          key,
          values.map((value) => {
            const label = lookup(value)
            return label ? t(label) : value
          }),
        )
    }
  }
  const numbered = text.match(/^([\d.,]+\s+)?(.+?)(\s+(?:\([^)]+\)|\+?\d+|↑|↓))?$/)
  const label = numbered && lookup(numbered[2])
  if (label) return (numbered[1] ?? '') + t(label) + (numbered[3] ?? '')
}

export function displayText(source) {
  if (current === 'en-US' || !/[a-z]/i.test(source)) return source
  const text = source.trim().replace(/\s+/g, ' ')
  const result =
    phrase(text) ??
    source
      .trim()
      .split(/(\s*·\s*|\n+|, | +\/ +)/)
      .map((s) => (/[a-z]/i.test(s) ? (phrase(s.replace(/\s+/g, ' ')) ?? s) : s))
      .join('')
  return source.replace(source.trim(), () => result)
}

const originals = new WeakMap()
export function sourceText(node, attr) {
  if (!node) return
  if (!attr && node.nodeType === 1) {
    if (node.firstChild?.nodeType === 3 && node.firstChild === node.lastChild)
      return sourceText(node.firstChild)
    return Array.from(node.childNodes, (child) => (child.nodeType === 8 ? '' : sourceText(child))).join(
      '',
    )
  }
  const value = attr ? node.getAttribute(attr) : node.textContent
  const saved = originals.get(node)?.get(attr)
  return saved && value === saved.display ? saved.source : value
}

const attributes = ['title', 'aria-label', 'aria-description', 'placeholder', 'alt', 'label']
function translate(node, attr) {
  const source = sourceText(node, attr)
  if (!source) return
  const display = displayText(source)
  if (display === source && !originals.has(node)) return
  if (!originals.has(node)) originals.set(node, new Map())
  originals.get(node).set(attr, { source, display })
  if (attr) {
    if (node.getAttribute(attr) !== display) node.setAttribute(attr, display)
  } else if (node.data !== display) {
    const option = node.parentElement
    if (option.tagName === 'OPTION' && !option.hasAttribute('value')) option.value = option.value
    node.data = display
  }
}

const skip = 'script, style, code, pre, [contenteditable], [translate="no"]'
function render(node) {
  if (node.nodeType === 3) return translate(node)
  if (node.nodeType !== 1 || node.matches(skip)) return
  for (const key of attributes) if (node.hasAttribute(key)) translate(node, key)
  if (node.tagName === 'TEXTAREA') return
  for (const child of node.childNodes) render(child)
}

let observer
export function setLanguage(override) {
  current = culture(undefined, override)
  document.documentElement.lang = current
  const style = document.documentElement.style
  style.setProperty('--preset-stats', JSON.stringify(t('ui.preset_statistics')))
  style.setProperty('--preset', JSON.stringify(t('ui.preset')))
  if (current === 'en-US' && !observer) return
  observer ??= new MutationObserver((records) => {
    for (const { target, type, addedNodes, attributeName } of records) {
      if (!target.isConnected || (target.parentElement ?? target).closest(skip + ', textarea')) continue
      if (type === 'childList') {
        if (!target.matches(skip + ', textarea'))
          for (const node of addedNodes) if (node.parentNode === target) render(node)
      } else if (type === 'characterData') translate(target)
      else if (!target.matches(skip)) translate(target, attributeName)
    }
  })
  observer.disconnect()
  render(document.querySelector('title'))
  render(document.body)
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: attributes,
  })
}
