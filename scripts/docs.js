// Build the documentation site from docs/**/*.md. Every page is static HTML with its styles
// inlined, so it renders without JavaScript and after a single request.
// Run `node scripts/docs.js [folder]` to preview it on its own.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, posix, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { transformSync } from 'esbuild'
import { Marked } from 'marked'

export const site = 'https://samg-coder.github.io/ProcThreeTree/'
const repo = 'https://github.com/SamG-Coder/ProcThreeTree'
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const { tags, sections } = JSON.parse(readFileSync('docs/site/pages.json', 'utf8'))

const escape = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }
const plain = (html) =>
  html
    .replace(/<\/?(?:a|b|strong|em|code|kbd)\b[^>]*>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => entities[name])
    .replace(/\s+/g, ' ')
    .trim()

// The same anchors as GitHub, so a link works in both places.
export function slugger() {
  const seen = new Map()
  return (text) => {
    const slug = text
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .replace(/\s/g, '-')
    const n = seen.get(slug) ?? 0
    seen.set(slug, n + 1)
    return n ? slug + '-' + n : slug
  }
}

// Reserve the space of every picture before it loads.
export function imageSize(path) {
  const b = readFileSync(path)
  if (b.toString('latin1', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)]
  if (b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16)
    if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
    if (kind === 'VP8L') {
      const bits = b.readUInt32LE(21)
      return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]
    }
    return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]
  }
  if (b[0] === 0xff && b[1] === 0xd8)
    for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2))
      if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(b[i + 1]))
        return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
  throw Error('Unknown image size ' + path)
}

// A page that is missing from pages.json still appears, described by its first paragraph.
function directory() {
  return sections.map((section) => {
    const listed = new Set(section.pages.map((page) => page.path + '.md'))
    const extra = readdirSync('docs/' + section.id)
      .filter((file) => file.endsWith('.md') && !listed.has(file))
      .sort()
      .map((file) => {
        console.warn('Add docs/' + section.id + '/' + file + ' to docs/site/pages.json')
        const text = readFileSync(join('docs', section.id, file), 'utf8')
        const lead = text.split(/\r?\n\r?\n/).find((block) => /^[A-Z]/.test(block)) ?? ''
        return {
          path: file.slice(0, -3),
          title: /^# (.*)/m.exec(text)?.[1].trim() ?? file,
          description: lead
            .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
            .replace(/[*`]/g, '')
            .slice(0, 155),
          tags: [],
        }
      })
    return { ...section, pages: [...section.pages, ...extra] }
  })
}

function renderMarkdown(source, file, assets) {
  const slug = slugger(),
    headings = [],
    links = []
  let pictures = 0
  const locate = (href) => posix.normalize(posix.join(posix.dirname(file), decodeURIComponent(href)))
  function local(href) {
    if (/^(https?:|mailto:)/.test(href)) return href
    const [path, hash] = href.split('#')
    const target = path ? locate(path) : file
    const tail = hash ? '#' + hash : ''
    if (hash && target.endsWith('.md')) links.push([target, decodeURIComponent(hash)])
    if (!path) return href
    if (!existsSync(target)) throw Error(file + ' links to missing ' + target)
    if (target === 'docs/README.md') return posix.relative(posix.dirname(file), 'docs/index.html') + tail
    if (target.startsWith('docs/') && target.endsWith('.md')) return path.slice(0, -3) + '.html' + tail
    if (!target.startsWith('docs/')) return repo + '/blob/main/' + target + tail
    assets.add(target)
    return href
  }
  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens)
        const text = plain(html),
          id = slug(text)
        if (depth === 1) return ''
        headings.push({ depth, id, text })
        const label = escape('Link to ' + text)
        return `<h${depth} id="${id}">${html}<a class="anchor" href="#${id}" aria-label="${label}">#</a></h${depth}>\n`
      },
      link({ href, title, tokens }) {
        const url = local(href)
        const away = /^https?:/.test(url) && !url.startsWith(site)
        const tip = title ? ` title="${escape(title)}"` : ''
        return `<a href="${escape(url)}"${tip}${away ? ' rel="noopener"' : ''}>${this.parser.parseInline(tokens)}</a>`
      },
      image({ href, text }) {
        const url = local(href)
        const [width, height] = imageSize(locate(href))
        const loading = pictures++ ? 'loading="lazy"' : 'fetchpriority="high"'
        return `<img src="${escape(url)}" alt="${escape(text)}" width="${width}" height="${height}" ${loading} decoding="async">`
      },
      table({ header, rows }) {
        const line = (cells, tag) => {
          const html = cells.map(
            ({ align, tokens }) =>
              `<${tag}${align ? ` class="${align}"` : ''}>${this.parser.parseInline(tokens)}</${tag}>`,
          )
          return '<tr>' + html.join('') + '</tr>'
        }
        const body = rows.map((row) => line(row, 'td')).join('')
        return `<div class="table" tabindex="0" role="region" aria-label="Table"><table><thead>${line(header, 'th')}</thead><tbody>${body}</tbody></table></div>\n`
      },
      code({ text }) {
        return `<div class="code"><button type="button" data-copy>Copy</button><pre><code>${escape(text)}</code></pre></div>\n`
      },
    },
  })
  return { html: marked.parse(source), headings, links }
}

// One search entry per heading: a readable extract and the remaining distinct words.
const words = (text) => text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}.-]+/gu) ?? []
function searchEntries(index, page, html) {
  return html.split(/(?=<h[23] id=)/).flatMap((part, i) => {
    const head = /^<h[23] id="([^"]+)">(.*?)<a class="anchor"/.exec(part)
    const text = plain(part.replace(/^<h[23][^]*?<\/h[23]>/, '').replace(/<button[^]*?<\/button>/g, ''))
    if (!text && i) return []
    const extract = i ? text.slice(0, 150) : page.description
    const rest = new Set(words(text))
    for (const word of words(extract)) rest.delete(word)
    return [[index, head ? plain(head[2]) : '', head?.[1] ?? '', extract, [...rest].join(' ')]]
  })
}

const drawing = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`
const icon = {
  search: drawing('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
  menu: drawing('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  theme: drawing('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/>'),
}
const website = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'TreeGen Studio docs',
  url: site + 'docs/',
  description: 'Tutorials, guides and reference for TreeGen Studio.',
}
// Set the theme before the first paint.
const boot = `try{document.documentElement.dataset.theme=localStorage.getItem('docs-theme')||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')}catch(e){}`

export function buildDocs(output) {
  const tree = directory()
  const pages = tree.flatMap((section) =>
    section.pages.map((page) => ({ ...page, section, url: section.id + '/' + page.path + '.html' })),
  )
  const minify = (file, options) =>
    transformSync(readFileSync(file, 'utf8'), { minify: true, ...options }).code
  const css = minify('docs/site/docs.css', { loader: 'css' }).trim()
  const assets = new Set(['docs/treegen.svg', 'docs/images/social.jpg'])
  const files = []
  function write(path, text) {
    mkdirSync(dirname(join(output, path)), { recursive: true })
    writeFileSync(join(output, path), text)
    files.push(path)
  }

  function shell({ url, title, description, root, body, nav, data }) {
    const canonical = site + 'docs/' + (url === 'index.html' ? '' : url)
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="${data ? 'article' : 'website'}">
<meta property="og:site_name" content="TreeGen Studio docs">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${site}docs/images/social.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}treegen.svg">
<script>${boot}</script>
<style>${css}</style>
<script defer src="${root}docs.js?v=${version}" data-root="${root}"></script>
<script type="application/ld+json">${JSON.stringify(data ?? website).replaceAll('<', '\\u003c')}</script>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header>
<button class="menu" type="button" aria-label="Contents" aria-expanded="false" aria-controls="nav"${nav ? '' : ' hidden'}>${icon.menu}</button>
<a class="brand" href="${root}index.html"><img src="${root}treegen.svg" width="24" height="26" alt=""><b>TreeGen</b> Docs</a>
<a class="find" href="${root}index.html#search" aria-label="Search docs" data-search>${icon.search}<span>Search docs</span><kbd>/</kbd></a>
<a class="top" href="${root}reference/downloads.html">Downloads</a>
<a class="top" href="${repo}" rel="noopener">GitHub</a>
<button class="theme" type="button" aria-label="Switch between light and dark">${icon.theme}</button>
<a class="button" href="${site}">Open Studio</a>
</header>
<div class="layout${nav ? '' : ' home'}">
${nav ?? ''}${body}
</div>
<footer><span>TreeGen Studio v${version} · MIT licence</span><a href="${repo}/issues" rel="noopener">Report a problem</a></footer>
</body>
</html>
`
  }

  function navigation(current) {
    const groups = tree.map((section) => {
      const open = section.id === current.section.id
      const links = section.pages.map((page) => {
        const here = open && page.path === current.path ? ' aria-current="page"' : ''
        return `<a href="../${section.id}/${page.path}.html"${here}>${escape(page.title)}</a>`
      })
      return `<details${open ? ' open' : ''}><summary>${escape(section.title)}</summary>${links.join('')}</details>`
    })
    return `<nav id="nav" aria-label="Docs">\n${groups.join('\n')}\n</nav>\n`
  }

  const entries = [],
    anchors = new Map(),
    wanted = []
  for (const [index, page] of pages.entries()) {
    const { section, url, title, description } = page
    const file = 'docs/' + url.replace(/html$/, 'md')
    const source = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
    const { html, headings, links } = renderMarkdown(source, file, assets)
    anchors.set(file, new Set(headings.map((h) => h.id)))
    wanted.push(...links.map((link) => [file, ...link]))
    entries.push(...searchEntries(index, page, html))
    const at = section.pages.findIndex((p) => p.path === page.path)
    const near = (other, label, rel) =>
      other
        ? `<a rel="${rel}" href="${other.path}.html"><small>${label}</small>${escape(other.title)}</a>`
        : ''
    const contents = headings.filter((h) => h.depth === 2 || (h.depth === 3 && headings.length < 24))
    const toc = contents.map((h) => `<a class="h${h.depth}" href="#${h.id}">${escape(h.text)}</a>`)
    const body = `<main id="content">
<p class="crumbs"><a href="../index.html">Docs</a><span>/</span><a href="../index.html#${section.id}">${escape(section.title)}</a></p>
<h1>${escape(title)}</h1>
<article>
${html}</article>
<div class="near">${near(section.pages[at - 1], 'Previous', 'prev')}${near(section.pages[at + 1], 'Next', 'next')}</div>
<p class="edit"><a href="${repo}/blob/main/${file}" rel="noopener">Edit this page on GitHub</a></p>
</main>
${toc.length > 1 ? `<aside class="toc" aria-label="On this page"><strong>On this page</strong>${toc.join('')}</aside>` : ''}`
    const canonical = site + 'docs/' + url
    const data = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TechArticle',
          headline: title,
          description,
          url: canonical,
          image: site + 'docs/images/social.jpg',
          inLanguage: 'en',
          isPartOf: { '@type': 'WebSite', name: website.name, url: website.url },
          about: { '@type': 'SoftwareApplication', name: 'TreeGen Studio', url: site },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Docs', item: site + 'docs/' },
            { '@type': 'ListItem', position: 2, name: title, item: canonical },
          ],
        },
      ],
    }
    const nav = navigation(page)
    write(
      url,
      shell({ url, title: title + ' · TreeGen Studio docs', description, root: '../', nav, body, data }),
    )
  }
  for (const [file, target, hash] of wanted)
    if (anchors.has(target) && !anchors.get(target).has(hash))
      throw Error(file + ' links to missing section ' + target + '#' + hash)

  const chip = (group, id, label) =>
    `<button type="button" data-${group}="${id}" aria-pressed="${!id}">${escape(label)}</button>`
  const topics = Object.entries(tags).filter(([id]) => pages.some((page) => page.tags.includes(id)))
  const groups = tree.map(({ id, title, summary, pages }) => {
    const cards = pages.map(
      (page) =>
        `<a href="${id}/${page.path}.html" data-tags="${page.tags.join(' ')}"><b>${escape(page.title)}</b><span>${escape(page.description)}</span></a>`,
    )
    return `<section id="${id}" data-group="${id}"><h2>${escape(title)}</h2><p>${escape(summary)}</p><div class="cards">\n${cards.join('\n')}\n</div></section>`
  })
  write(
    'index.html',
    shell({
      url: 'index.html',
      title: 'TreeGen Studio docs · Tutorials, guides and API',
      description:
        'Learn TreeGen Studio: make procedural trees in the browser, build scenes and export them to Unity, Unreal Engine, Godot, Blender and Three.js.',
      root: '',
      body: `<main id="content">
<h1>TreeGen Studio docs</h1>
<p class="lede">Make procedural trees in your browser, build scenes with them and take both into your engine. New here? <a href="tutorials/first-tree.html">Export your first tree</a>.</p>
<form class="finder" id="search" role="search" onsubmit="return false">
<label>${icon.search}<input type="search" id="filter" placeholder="Search tutorials, guides and settings" aria-label="Search the docs" autocomplete="off" spellcheck="false"></label>
<div class="chips" role="group" aria-label="Section">${chip('section', '', 'Everything')}${tree.map((s) => chip('section', s.id, s.title)).join('')}</div>
<div class="chips topics" role="group" aria-label="Topic">${chip('tag', '', 'Any topic')}${topics.map(([id, name]) => chip('tag', id, name)).join('')}</div>
</form>
<p class="found" role="status"></p>
<div id="hits" hidden></div>
${groups.join('\n')}
</main>`,
    }),
  )
  write('docs.js', minify('docs/site/docs.js', { target: 'es2022' }))
  // A script rather than JSON, so search also works from a downloaded copy.
  const listing = pages.map((p) => [p.title, p.url, p.section.id, p.section.title, p.tags])
  const index = JSON.stringify({ pages: listing, entries }).replaceAll('<', '\\u003c')
  write('search-index.js', 'window.docsIndex=' + index)
  for (const asset of assets) {
    const path = asset.slice('docs/'.length)
    mkdirSync(dirname(join(output, path)), { recursive: true })
    copyFileSync(asset, join(output, path))
    files.push(path)
  }
  return { files, urls: ['', ...pages.map((page) => page.url)] }
}

export function sitemap(urls) {
  const all = [site, ...urls.map((url) => site + 'docs/' + url)]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${all.map((url) => `<url><loc>${url}</loc></url>`).join('\n')}
</urlset>
`
}

// The folder index that GitHub shows.
export function docsReadme() {
  const list = sections.map(({ id, title, summary, pages }) => {
    const links = pages.map((page) => `- [${page.title}](${id}/${page.path}.md): ${page.description}`)
    return `## ${title}\n\n${summary}\n\n${links.join('\n')}`
  })
  return `# TreeGen Studio docs

[Read these with search](${site}docs/index.html) on the website. This list comes from \`docs/site/pages.json\`. Run \`npm run docs:index\` after editing it.

${list.join('\n\n')}
`
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.includes('--index')) writeFileSync('docs/README.md', docsReadme())
  else {
    const output = process.argv[2] ?? 'dist/docs'
    rmSync(output, { recursive: true, force: true })
    console.log(buildDocs(output).files.length + ' files in ' + output)
  }
}
