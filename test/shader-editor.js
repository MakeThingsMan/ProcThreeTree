// Run after npm run build, with CHROME pointing to a Chromium executable.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { delimiter, isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { unzipSync, strFromU8 } from 'fflate'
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
  args: ['--enable-unsafe-swiftshader', '--use-angle=' + (process.env.SHADER_ANGLE || 'swiftshader')],
})
const errors = []
try {
  const p = await browser.newPage({
    viewport: { width: 1520, height: 970 },
    offline: true,
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(30000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|INVALID_OPERATION/.test(m.text()))
      errors.push(m.text().slice(0, 500))
  })
  const wait = () =>
    p.waitForFunction(() => document.getElementById('busy').hidden && !document.body.inert)
  const call = (name, args = {}) =>
    p.evaluate(([name, arg]) => window.treeGenStudio.call('treegen_' + name, arg), [name, args])
  const click = (selector) => p.locator(selector).click()
  const out = 'dist/test/shader'
  mkdirSync(out, { recursive: true })
  const download = async (id) => {
    const [d] = await Promise.all([
      p.waitForEvent('download'),
      p.evaluate((id) => document.getElementById(id).click(), id),
    ])
    const path = out + '/' + d.suggestedFilename()
    await d.saveAs(path)
    await wait()
    return readFileSync(path)
  }
  const graph = async () => (await call('shader')).graph
  const read = (obj, key) => JSON.parse(strFromU8(obj[key]))
  const glb = (data) => JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)))
  // Preview compilation is debounced. Software renderers can take several
  // seconds per frame. Wait for actual new RGBA data, including alpha.
  async function nextFrame(previous) {
    const deadline = Date.now() + 60000
    do {
      const hash = await p.evaluate(async () => {
        const canvas = document.querySelector('#sgPreview')
        const gl = canvas.getContext('webgl2')
        const w = gl.drawingBufferWidth,
          h = gl.drawingBufferHeight
        const rgba = new Uint8Array(w * h * 4)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
        if (!rgba.some((v, i) => i % 4 === 3 && v)) return false
        return new Uint8Array(await crypto.subtle.digest('SHA-256', rgba)).join('-')
      })
      if (hash && !previous.has(hash)) return hash
      await p.waitForTimeout(120)
    } while (Date.now() < deadline)
    assert.fail('Preview did not change for ' + (await graph()).name)
  }
  await p.goto(
    pathToFileURL(resolve('dist/TreeGen.html')).href + '?view=shader&species=English+Oak&seed=42',
  )
  await p.waitForSelector('#shaderDialog[open]')
  await p.waitForFunction(() => document.querySelector('#sgStatus').textContent === 'GPU preview')
  assert.ok((await call('shader')).draft)
  const library = await call('shader', { catalog: true })
  assert.ok(library.nodes.surface.inputs.metallic)
  assert.equal(await p.locator('.sg-node.sink').count(), 4)
  const frames = new Set()
  for (const name of library.presets) {
    await click('[data-preset="' + name + '"]')
    frames.add(await nextFrame(frames))
    assert.deepEqual(errors, [])
    console.log('Rendered', name)
  }
  assert.equal(frames.size, library.presets.length)
  await click('[data-preset="realism"]')
  await p.waitForFunction(() => document.querySelector('#sgName').value === 'Woodland daylight')
  const daylightFrame = await nextFrame(new Set([[...frames].at(-1)]))
  const daylight = await graph()
  const lighting = new Set([daylightFrame])
  for (const value of ['overcast', 'backlight', 'evening']) {
    await p.selectOption('#sgLight', value)
    lighting.add(await nextFrame(lighting))
  }
  assert.equal(lighting.size, 4)
  await p.selectOption('#sgLight', 'daylight')
  lighting.delete(daylightFrame)
  assert.equal(await nextFrame(lighting), daylightFrame)
  assert.deepEqual(await graph(), daylight)
  await click('[data-preset="anime"]')
  await click('[data-node="vertex:canopy"] .sg-title')
  await p.fill('#sgProps [data-param="lights"]', '#ffce76')
  await p.selectOption('#sgGo', 'tree')
  assert.equal((await graph()).vertex.find((n) => n.id === 'canopy').params.lights, '#ffce76')
  assert.deepEqual(errors, [])
  await click('[data-preset="anime"]')
  await click('#sgBefore')
  await p.waitForFunction(() => document.querySelector('#sgStatus').textContent === 'Original model')
  await click('#sgBefore')
  for (const key of [
    'bark:height',
    'leaf:normal',
    'leaf:roughness',
    'leaf:metallic',
    'leaf:ao',
    'leaf:opacity',
  ]) {
    await p.selectOption('#sgChannel', key)
    assert.ok(await p.isVisible('#sgTexture'))
  }
  await p.selectOption('#sgChannel', 'model')
  await p.selectOption('#sgGo', 'leaf')
  const pin = (id, port) => p.locator('.sg-pin[data-id="leaf:' + id + '"][data-port="' + port + '"]')
  await pin('out', 'albedo').click({ button: 'right' })
  assert.equal((await graph()).leaf.at(-1).inputs.albedo, undefined)
  await pin('paint', '').click()
  await pin('out', 'albedo').click()
  assert.equal((await graph()).leaf.at(-1).inputs.albedo, 'paint')
  await click('#sgUndo')
  await click('#sgUndo')
  await p.selectOption('#sgGo', 'leaf')
  assert.equal((await graph()).leaf.at(-1).inputs.albedo, 'ink')
  // Drag off an empty scalar socket, then choose a compatible source.
  const a = await pin('out', 'metallic').boundingBox()
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await p.mouse.down()
  await p.mouse.move(a.x + 48, a.y + 170, { steps: 8 })
  await p.mouse.up()
  await p.waitForSelector('#sgPalette:not([hidden])')
  assert.equal(await p.locator('#sgTypes [data-type="color"]').count(), 0)
  await click('#sgTypes button[data-type="value"]')
  assert.equal((await graph()).leaf.find((n) => n.id === 'out').inputs.metallic, 'value1')
  await click('#sgUndo')
  await p.selectOption('#sgGo', 'leaf')
  const mid = p.locator('[data-node="leaf:paint"] input[type="range"]')
  await mid.focus()
  await mid.press('ArrowRight')
  assert.equal((await graph()).leaf.find((n) => n.id === 'paint').params.midpoint, 0.51)
  await click('#sgAdd')
  await p.fill('#sgSearch', 'Number')
  await click('#sgTypes button[data-type="value"]')
  assert.equal((await graph()).leaf.at(-1).type, 'value')
  await click('#sgUndo')
  await p.selectOption('#sgGo', 'bark')
  await p.selectOption('#sgGo', 'leaf')
  await click('[data-node="tree"] .sg-switch >> nth=0')
  assert.equal((await graph()).output.bark, false)
  await click('#sgUndo')
  await p.selectOption('[aria-label="Foliage texture size"]', '256')
  await p.selectOption('[aria-label="Bark texture size"]', '128')
  await call('set_shader', { stage: 'leaf', node: 'steps', params: { steps: 3 } })
  const saved = await graph()
  assert.equal(saved.output.leafSize, 256)
  assert.equal(saved.leaf[0].params.steps, 3)
  await assert.rejects(call('set_shader', { stage: 'leaf', node: 'steps', params: { steps: 90 } }))
  assert.deepEqual(await graph(), saved)
  const json = await download('sgSave')
  assert.deepEqual(JSON.parse(json), saved)
  await click('#sgNew')
  await p.setInputFiles('#sgFile', { name: 'style.json', mimeType: 'application/json', buffer: json })
  await p.waitForFunction(() => document.querySelector('#sgName').value === 'Anime canopy')
  assert.deepEqual(await graph(), saved)
  await click('#sgApply')
  await wait()
  await p.waitForSelector('#shaderDialog', { state: 'detached' })
  assert.deepEqual((await call('project')).project.shader, saved)
  assert.deepEqual(await graph(), saved)
  await call('history', { action: 'undo' })
  assert.equal((await call('shader')).active, false)
  await call('history', { action: 'redo' })
  assert.deepEqual(await graph(), saved)
  const cel = glb(await download('glb'))
  assert.ok(cel.extensionsUsed.includes('KHR_materials_unlit'))
  assert.ok(cel.materials.every((m) => m.extensions.KHR_materials_unlit))
  console.log('Canvas, draft, history, unlit and project passed')
  const styled = (await call('shader', { preset: 'copper' })).graph
  styled.output = { leafSize: 256, barkSize: 128 }
  await call('set_shader', { graph: styled })
  assert.deepEqual((await call('project')).project.shader, styled)
  await call('export', { format: 'shaderGraph' })
  assert.equal(await p.evaluate(() => document.activeElement.id), 'shaderGraph')
  const files = unzipSync(await download('shaderGraph'))
  assert.deepEqual(read(files, 'shader/graph.json'), styled)
  assert.match(strFromU8(files['shader/vertex.glsl']), /tgPosition/)
  const model = glb(await download('glb'))
  assert.ok(model.nodes.some((n) => n.extras?.treegenShader?.name === styled.name))
  for (const m of model.materials) {
    assert.ok(m.pbrMetallicRoughness.metallicRoughnessTexture && m.normalTexture && m.occlusionTexture)
    assert.equal(m.pbrMetallicRoughness.metallicFactor ?? 1, 1)
  }
  assert.ok(model.meshes.every((m) => m.primitives.every((t) => t.attributes.COLOR_0 !== undefined)))
  console.log('GLB, GLSL, graph archive passed')
  for (const id of ['maps', 'obj', 'shaderWind']) {
    const archive = unzipSync(await download(id))
    assert.deepEqual(read(archive, 'shader/graph.json'), styled)
    if (id === 'shaderWind') continue
    for (const [stage, size] of [
      ['bark', 128],
      ['leaf', 256],
    ]) {
      for (const map of ['albedo', 'normal', 'height', 'metallic', 'roughness', 'ao', 'orm']) {
        const bytes = archive[stage + '-' + map + '.png']
        assert.equal(Buffer.from(bytes).readUInt32BE(16), size)
      }
    }
  }
  for (const id of ['engine', 'nanite']) {
    const data = await download(id)
    assert.equal(data.subarray(0, 4).toString(), 'TGE1')
    const h = data.readUInt32LE(4)
    const header = JSON.parse(data.subarray(8, 8 + h))
    assert.deepEqual(header.recipe.shader, styled)
    assert.equal(header.nanite, id === 'nanite')
    assert.equal(header.materials[0].maps[2].width, 128)
    assert.equal(header.materials[1].maps[2].width, 256)
    const packed = data.subarray(8 + h + 128 * 128 * 8, 8 + h + 128 * 128 * 12)
    for (const i of [0, 2, 3]) assert.ok(new Set(packed.filter((v, j) => j % 4 === i)).size > 2)
    assert.equal(packed[1], Math.round(0.46 * 255))
  }
  console.log('PBR, OBJ, wind, engine and Nanite packs passed')
  const { assets } = await call('search', { search: 'Bearberry' })
  await call('select', { id: assets.find((a) => a.name === 'Bearberry').id })
  assert.deepEqual((await call('project')).project.shader, styled)
  await call('set_shader', { clear: true })
  assert.equal((await call('shader')).active, false)
  await p.setViewportSize({ width: 390, height: 844 })
  await p.evaluate(() => document.getElementById('styleGraph').click())
  await p.waitForSelector('#shaderDialog[open]')
  await click('[data-preset="gale"]')
  await click('#sgApply')
  await p.waitForSelector('#shaderDialog', { state: 'detached' })
  assert.equal((await graph()).name, 'Wind-carved silhouette')
  assert.deepEqual(errors, [])
  console.log('Shader graph checks passed')
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
