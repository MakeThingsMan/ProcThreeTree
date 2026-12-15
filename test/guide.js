// Open the packaged docs in a browser at four sizes. Use GUIDE_URL to check a published copy.
import { chromium } from 'playwright-core'
import { delimiter, join, isAbsolute } from 'node:path'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const path = process.env.CHROME || 'chromium'
const executablePath = isAbsolute(path)
  ? path
  : process.env.PATH.split(delimiter)
      .map((dir) => join(dir, path))
      .find(existsSync)
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const readme = readFileSync('README.md', 'utf8')
const root = process.env.GUIDE_URL || pathToFileURL('dist/site/docs/index.html').href
const dest = process.env.GUIDE_SHOTS || 'dist/guide-check'
mkdirSync(dest, { recursive: true })
const browser = await chromium.launch({ executablePath })
try {
  for (const width of [1440, 768, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 910 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const fits = async (name) => {
      const [content, view] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ])
      assert.ok(content <= view, name + ' overflows at ' + width)
    }
    await page.goto(root)
    assert.ok((await page.locator('footer').textContent()).includes('v' + version))
    await fits('home')
    await page.screenshot({ path: join(dest, 'home-' + width + '.png') })

    // Filter, then search inside the filter.
    const cards = page.locator('.cards a:visible')
    const all = await cards.count()
    await page.locator('[data-section="tutorials"]').click()
    await page.locator('button[data-tag="godot"]').click()
    const some = await cards.count()
    assert.ok(some > 0 && some < all, 'Filters')
    assert.equal(await page.locator('.found').textContent(), some + ' pages')
    await page.locator('#filter').fill('sprite')
    await page.locator('.hit').first().waitFor()
    assert.ok((await page.locator('.hit').first().getAttribute('href')).includes('animated-sprite'))
    await page.locator('button[data-tag=""]').click()
    await page.locator('[data-section=""]').click()
    for (const [query, url] of [
      ['nanite', 'engines/unreal.html'],
      ['PARAMO', 'library/colombia.html'],
      ['timer', 'scenes/blueprints.html'],
      ['keyboard', 'reference/shortcuts.html'],
    ]) {
      await page.locator('#filter').fill(query)
      await page.waitForFunction(
        (url) =>
          [...document.querySelectorAll('.hit')].slice(0, 3).some((hit) => hit.href.includes(url)),
        url,
      )
    }
    await page.locator('#filter').fill('zzzz')
    await page.waitForFunction(() => document.querySelector('.found').textContent.startsWith('Nothing'))

    // Quick search from an article, with the keyboard.
    await page.goto(new URL('tutorials/first-tree.html', root).href)
    await fits('tutorial')
    await page.evaluate(() =>
      Promise.all(
        [...document.images].map((img) => {
          img.loading = 'eager'
          return img.decode()
        }),
      ),
    )
    await page.screenshot({ path: join(dest, 'tutorial-' + width + '.png') })
    await page.keyboard.press('/')
    await page.keyboard.type('wind zone')
    await page.locator('dialog .hit').first().waitFor()
    await page.keyboard.press('Enter')
    await page.waitForURL(/cameras-lights-wind|unity/)
    if (width < 860) {
      await page.locator('.menu').click()
      assert.ok(await page.locator('#nav [aria-current]').isVisible(), 'Contents')
    }

    // Anchors of the earlier single page still arrive somewhere useful.
    await page.goto(new URL('#unreal', root).href)
    await page.waitForURL(/engines\/unreal\.html/)
    await page.goto(new URL('tutorials/grove-in-four-engines.html', root).href)
    const videos = await page
      .locator('article a[href^="https://youtu.be/"]')
      .evaluateAll((nodes) => [...new Set(nodes.map((node) => node.href))])
    assert.equal(videos.length, 5)
    for (const url of videos) assert.ok(readme.includes(url), url)
    assert.deepEqual(errors, [])
    console.log('PASS docs', width)
    await page.close()
  }
} finally {
  await browser.close()
}
