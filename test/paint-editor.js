// Run after npm run build, with CHROME pointing to a Chromium executable.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { delimiter, isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const chrome = process.env.CHROME || 'chromium'
const executablePath = isAbsolute(chrome)
  ? chrome
  : process.env.PATH.split(delimiter)
      .map((dir) => join(dir, chrome))
      .find(existsSync)
if (!executablePath) throw Error('Set CHROME to a Chromium executable')
const browser = await chromium.launch({
  executablePath,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const errors = []
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    offline: true,
    reducedMotion: 'reduce',
  })
  p.on('pageerror', (e) => {
    console.log(e.stack)
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|INVALID_OPERATION/.test(m.text()))
      errors.push(m.text().slice(0, 500))
  })
  const out = 'dist/test/paint'
  mkdirSync(out, { recursive: true })
  const shot = async (name) => {
    await p.evaluate(
      () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
    await p.screenshot({ path: `${out}/${name}.png` })
  }
  p.setDefaultTimeout(90000)
  const click = (id) => p.locator('#' + id).click()
  const wait = () =>
    p.waitForFunction(() => document.getElementById('busy').hidden && !document.body.inert)
  await p.goto(pathToFileURL(resolve('dist/TreeGen.html')).href + '?species=English+Oak&seed=11')
  await wait()
  await click('paintMesh')
  await p.locator('#paintDone').waitFor()
  assert.equal(await p.locator('#inspector').isVisible(), false)
  const area = await p.locator('#viewport').boundingBox()
  const count = () => p.locator('.paintLayer').count()
  const line = async (y, w) => {
    await p.mouse.move(area.x + area.width * (0.5 - w), area.y + area.height * y)
    await p.mouse.down()
    await p.mouse.move(area.x + area.width * (0.5 + w), area.y + area.height * y, { steps: 8 })
    await p.mouse.up()
  }
  await shot('start')
  assert.equal(await count(), 2)
  const choose = async (id, value) => {
    const label = await p.locator(`#${id} option[value="${value}"]`).textContent()
    await p.locator(`.choiceFace:has(#${id})`).click()
    await p.locator('#choiceList [role=option]').filter({ hasText: label }).first().click()
  }
  const mode = (value) => choose('paintMode', value)
  await mode('bark')
  await click('paintAdd')
  await p.locator('#paintRelief').fill('145')
  const square = await p.locator('#textureArea canvas').boundingBox()
  const draw2D = async () => {
    await p.mouse.move(square.x + 0.28 * square.width, square.y + 0.31 * square.height)
    await p.mouse.down()
    await p.mouse.move(square.x + 0.6 * square.width, square.y + 0.49 * square.height, { steps: 10 })
    await p.mouse.up()
  }
  await draw2D()
  const boardPixels = () => p.locator('#textureArea canvas').evaluate((c) => c.toDataURL())
  const paintedBark = await boardPixels()
  await click('paintUndo')
  assert((await boardPixels()) !== paintedBark)
  await click('paintRedo')
  assert((await boardPixels()) === paintedBark)
  await shot('bark')
  for (const key of ['normal', 'height', 'ao', 'roughness']) {
    await choose('paintChannel', key)
    if (key === 'normal') await shot('normals')
  }
  await mode('leaf')
  await p.locator('#paintPalette button').nth(8).click()
  await draw2D()
  await click('paintSample')
  await p.mouse.click(square.x + 0.3 * square.width, square.y + 0.32 * square.height)
  await click('paintBrush')
  await shot('leaf')
  await mode('')
  await p.locator('#paintPalette button').nth(4).click()
  await p.locator('#paintSize').fill('148')
  await line(0.75, 0.1)
  await p.locator('.paintLayer').last().locator('button').last().click()
  await p.locator('#paintPalette button').nth(8).click()
  await line(0.32, 0.18)
  await click('paintAirbrush')
  await line(0.42, 0.13)
  await shot('layers')
  await click('paintSample')
  // This seed's trunk is right of the crown centre. The floor shadow is black
  // in the WebGL buffer, so a change of swatch alone doesn't prove a bark hit.
  await p.mouse.click(area.x + area.width * 0.575, area.y + area.height * 0.77)
  await p.waitForFunction(() => {
    const hex = document.getElementById('paintColour').value
    const [r, g, b] = hex
      .slice(1)
      .match(/../g)
      .map((c) => parseInt(c, 16))
    return r > g && g > 120 && g > b + 25
  })
  await click('paintBrush')
  await click('paintDuplicate')
  assert.equal(await count(), 3)
  await p.keyboard.press('Control+z')
  assert.equal(await count(), 2)
  await click('paintRedo')
  await click('paintDelete')
  await click('paintOrbit')
  await line(0.5, 0.08)
  await click('paintBrush')
  await line(0.4, 0.1)
  assert.equal(await count(), 3)
  await click('paintUndo')
  await click('paintFrame')
  await click('paintRecall')
  await line(0.4, 0.1)
  assert.equal(await count(), 2, 'Frame then Recall should edit the existing projection')
  await click('paintUndo')
  await click('paintFlatten')
  await p.waitForFunction(() => document.querySelectorAll('#paintMaps canvas').length === 2)
  await shot('flattened')
  await click('paintDone')
  const save = async () => {
    const [file] = await Promise.all([
      p.waitForEvent('download'),
      p.evaluate(() => document.getElementById('save').click()),
    ])
    return JSON.parse(readFileSync(await file.path()))
  }
  const json = await save()
  assert(json.paint.optimized)
  assert.equal(json.paint.textures.length, 3)
  assert.equal(json.paint.textures[1].relief, 1.45)
  assert(json.paint.layers.every((l) => l.data))
  await click('undo')
  await wait()
  assert(!('paint' in (await save())))
  await p.setInputFiles('#file', {
    name: 'oak.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(json)),
  })
  await wait()
  assert.deepEqual((await save()).paint, json.paint)
  await click('paintMesh')
  await p.locator('#paintDone').waitFor()
  await shot('restored')
  await p.setViewportSize({ width: 390, height: 844 })
  await click('paintFold')
  await shot('mobile')
  await click('paintDone')
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('treegen.recent.v1'))?.[0]?.paintId)
  await p.reload()
  await wait()
  await p.evaluate(() => document.getElementById('projectMenu').click())
  await p.locator('#recents button').first().click()
  await p.waitForFunction(() => document.getElementById('paintMesh').classList.contains('lit'))
  await wait()
  assert.deepEqual((await save()).paint, json.paint)
  assert.deepEqual(errors, [])
  console.log('PASS Mesh Paint, camera changes, layers, UV previews and recipe round trip')
} finally {
  await browser.close()
}
