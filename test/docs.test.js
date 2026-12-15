import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildDocs, docsReadme, site, sitemap } from '../scripts/docs.js'

test('every docs page has working links, search data and its own metadata', () => {
  const folder = mkdtempSync(join(tmpdir(), 'treegen-docs-'))
  try {
    // Building also checks each local link, image and section anchor.
    const { files, urls } = buildDocs(folder)
    const pages = files.filter((file) => file.endsWith('.html'))
    assert.equal(pages.length, urls.length)
    const titles = new Set(),
      descriptions = new Set()
    for (const file of pages) {
      const html = readFileSync(join(folder, file), 'utf8')
      const title = /<title>(.*?)<\/title>/.exec(html)[1]
      const description = /name="description" content="(.*?)"/.exec(html)[1]
      titles.add(title)
      descriptions.add(description)
      assert.ok(description.length >= 40 && description.length <= 170, file + ' ' + description.length)
      assert.equal(html.match(/<h1[ >]/g).length, 1, file)
      const canonical = site + 'docs/' + (file === 'index.html' ? '' : file)
      assert.ok(html.includes(`rel="canonical" href="${canonical}"`), file)
      const [, data] = /ld\+json">(.*?)<\/script>/.exec(html)
      assert.ok(JSON.parse(data)['@context'])
      for (const [, src] of html.matchAll(/<img ([^>]*)>/g)) assert.match(src, /alt="/)
    }
    assert.equal(titles.size, pages.length)
    assert.equal(descriptions.size, pages.length)
    for (const url of urls) assert.ok(sitemap(urls).includes('<loc>' + site + 'docs/' + url + '</loc>'))
    const window = {}
    new Function('window', readFileSync(join(folder, 'search-index.js'), 'utf8'))(window)
    assert.equal(window.docsIndex.pages.length, pages.length - 1)
    assert.ok(window.docsIndex.entries.length > 400)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('the docs folder index lists every page', () => {
  const index = readFileSync('docs/README.md', 'utf8').replaceAll('\r\n', '\n')
  assert.equal(index, docsReadme(), 'Run npm run docs:index')
  assert.deepEqual(
    readdirSync('docs').filter((file) => file.endsWith('.md')),
    ['README.md'],
    'Put new pages in one of the docs folders',
  )
})
