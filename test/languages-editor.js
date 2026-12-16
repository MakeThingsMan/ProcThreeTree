const report = (body) => fetch('/result', { method: 'POST', body })
window.onerror = (message) => report('FAIL ' + message)
window.onunhandledrejection = (event) => report('FAIL ' + event.reason?.stack)
Object.defineProperty(navigator, 'languages', { value: ['fr-CA', 'es-MX'] })
window.addEventListener('load', async () => {
  const el = (id) => document.getElementById(id)
  const check = (ok, message) => {
    if (!ok) throw Error(message)
  }
  const frame = () => new Promise(requestAnimationFrame)
  while (!el('busy').hidden) await frame()
  const key = 'treegen-foliage-v1'
  const lang = () => document.documentElement.lang
  const select = async (override) => {
    el('openSettings').click()
    el('studioLanguage').value = override
    el('preferencesForm').requestSubmit()
    await frame()
    check(JSON.parse(localStorage.getItem(key)).language === override, 'Override not saved')
  }
  const search = async (query) => {
    el('search').value = query
    el('search').dispatchEvent(new Event('input'))
    await frame()
    return Array.from(el('trees').querySelectorAll('.tree em'), (e) => e.textContent)
  }
  if (localStorage.getItem(key)) {
    check(lang() === 'ja-JP' && el('mesh').textContent.trim() === 'メッシュ', 'Reload lost override')
    await el('sceneDesigner').onclick()
    el('sceneTitleEdit').value = 'Save'
    el('sceneTitleEdit').dispatchEvent(new Event('change'))
    await frame()
    check(el('sceneTitle').textContent === 'Save', 'Translated scene name')
    check(el('status').textContent === 'シーンデザイナー', 'Scene status')
    el('toolbar-scripts').querySelector('button').click()
    await frame()
    const graph = document.querySelector('.bp-editor[open]')
    check(graph?.getAttribute('aria-label') === 'ブループリントエディター', 'Blueprint editor')
    check(graph.querySelector('input[type=search]').placeholder === 'ノードを検索', 'Node search')
    graph.close()
    await select('auto')
    check(lang() === 'fr-FR', 'Automatic reset')
    navigator.languages[0] = 'de-AT'
    window.dispatchEvent(new Event('languagechange'))
    check(lang() === 'de-DE', 'Browser language changed')
    check(el('sceneTitle').textContent === 'Save', 'Scene name changed with language')
    return report('PASS offline Studio language selection, persistence, dynamic UI and library search')
  }
  check(lang() === 'fr-FR', 'Automatic culture')
  const values = () => JSON.stringify(Array.from(el('category').options, (o) => o.value))
  const categories = values()
  const query = 'Japanese oak'
  const names = await search(query)
  check(names.length === 6 && names.every((n) => n.startsWith('Quercus ')), 'Oak results: ' + names)
  for (const [locale, mesh, language] of [
    ['es-ES', 'Malla', 'Idioma'],
    ['zh-CN', '网格', '语言'],
    ['ja-JP', 'メッシュ', '言語'],
    ['de-DE', 'Mesh', 'Sprache'],
    ['pt-BR', 'Malha', 'Idioma'],
    ['fr-FR', 'Maillage', 'Langue'],
    ['ko-KR', '메시', '언어'],
    ['it-IT', 'Mesh', 'Lingua'],
    ['pl-PL', 'Siatka', 'Język'],
    ['en-US', 'Mesh', 'Language'],
  ]) {
    await select(locale)
    check(lang() === locale && el('mesh').textContent.trim() === mesh, 'Mesh: ' + locale)
    check(el('studioLanguage').getAttribute('aria-label') === language, 'Language: ' + locale)
    check(el('search').placeholder.includes('Search') === (locale === 'en-US'), 'Search placeholder')
    check(el('studioLanguage').options[3].textContent === '简体中文', 'Language self-name')
    check(
      getComputedStyle(document.documentElement)
        .getPropertyValue('--preset-stats')
        .includes('Preset statistics') ===
        (locale === 'en-US'),
      'Detail heading',
    )
    check(el('search').value === query && values() === categories, 'Changed input or filter values')
    check(el('sceneCategory').options[0].label === el('category').options[0].label, 'Scene filters')
    check((await search('Prunus incisa')).includes('Prunus incisa'), 'Latin search')
    if (locale === 'ja-JP')
      check(el('trees').querySelector('.tree b').textContent === 'マメザクラ', 'Display name')
    check((await search('Longstalk Holly')).includes('Ilex pedunculosa'), 'Common name search')
    check((await search(query)).join() === names.join(), 'Changed results or order')
  }
  await select('ja-JP')
  window.dispatchEvent(new Event('languagechange'))
  check(lang() === 'ja-JP', 'Browser change replaced manual preference')
  for (const [id, label] of [
    ['sceneTab', '環境'],
    ['impTab', '詳細度'],
    ['shapeTab', '成長形態'],
    ['matTab', '樹皮'],
  ]) {
    el(id).click()
    await frame()
    check(el('panel').textContent.includes(label), 'Inspector tab: ' + id)
  }
  el('category').parentElement.click()
  const input = el('choicePopup').querySelector('input')
  input.value = 'Broadleaf'
  input.dispatchEvent(new Event('input'))
  await frame()
  check(el('choiceList').textContent.includes('広葉樹'), 'Picker search or translation')
  el('choicePopup').querySelector('button').click()
  await el('shaderWorkspace').onclick()
  await frame()
  check(el('sgName').getAttribute('aria-label') === 'グラフ名', 'Shader graph')
  check(el('sgApply').textContent.trim() === 'スタイルを適用', 'Shader action')
  check(el('sgLight').value === 'daylight', 'Shader lighting value')
  el('sgCancel').click()
  await frame()
  el('paintMesh').click()
  await frame()
  check(el('paintTool').textContent === 'ブラシ', 'Dynamic paint controls')
  check(el('paintHint').textContent.includes('ブラシ'), 'Compound paint hint')
  check(el('paintBlend').options[1].value === 'Multiply', 'Localized blend value')
  check(el('paintBlend').options[0].textContent === '通常', 'Blend vs surface normal')
  location.reload()
})
