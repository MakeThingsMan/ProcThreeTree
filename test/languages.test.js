import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { culture, languages, t } from '../editor/locales/index.js'

const read = (locale) =>
  JSON.parse(readFileSync(new URL(`../editor/locales/${locale}.json`, import.meta.url)))
const english = read('en-US')
const tokens = (s) => (s.match(/\{\d+\}/g) ?? []).sort()

test('language packs cover every key and preserve interpolation tokens', () => {
  for (const locale of languages) {
    const pack = read(locale)
    assert.deepEqual(new Set(Object.keys(pack)), new Set(Object.keys(english)))
    for (const [key, value] of Object.entries(pack)) {
      assert.ok(value.trim(), locale + ':' + key)
      assert.deepEqual(tokens(value), tokens(english[key]), locale + ':' + key)
    }
  }
})

test('language negotiation accepts browser preferences, country and locale overrides', () => {
  assert.equal(culture(['nl-NL', 'es-MX', 'ja']), 'es-ES')
  for (const locale of languages) {
    const [language, country] = locale.split('-')
    assert.equal(culture(locale), locale)
    assert.equal(culture(language), locale)
    assert.equal(culture('nl', country), country === 'IN' ? 'hi-IN' : locale)
  }
  assert.equal(culture(['tl-PH', 'en-US']), 'fil-PH')
  assert.equal(culture('hi-IN', 'bn-IN'), 'bn-IN')
  assert.equal(culture('bn-BD'), 'bn-IN')
  assert.equal(culture('en', 'BD'), 'bn-IN')
  assert.equal(culture('pt-PT'), 'pt-BR')
  assert.equal(culture('zh-Hans-SG'), 'zh-CN')
  assert.equal(culture('de_AT'), 'de-DE')
  assert.equal(culture('es', 'JP'), 'ja-JP')
  assert.equal(culture('ja', 'en-US'), 'en-US')
  assert.equal(culture('zh', 'de-ch'), 'de-DE')
  assert.equal(culture('nl', 'bad'), 'en-US')
  assert.equal(t('ui.save', [], 'DE'), 'Speichern')
  assert.equal(t('ui.save', [], 'unknown'), 'Save')
  assert.equal(t('ui.missing_key_for_test'), 'ui.missing_key_for_test')
  assert.equal(t('message.0_of_1', [2, 7], 'ja-JP'), '7 件中 2 件')
  assert.ok(t('message.delete_0_and_detach_it_from_1_items', ['Save $&', 4], 'CN').includes('Save $&'))
})
