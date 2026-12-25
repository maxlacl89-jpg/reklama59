const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { createElement: h } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const bundle = require('esbuild').buildSync({
  absWorkingDir: path.resolve(__dirname, '..'),
  stdin: {
    resolveDir: path.resolve(__dirname, '../src'),
    contents: [
      "export { ConsentField, PrivacyPage } from './components/site/Privacy'",
      "export { PublishedSite, applyCmsPatch } from './lib/site-cms'",
      "export { pageFields } from './lib/site-fields'",
      "export * from './lib/privacy'",
    ].join('\n'),
  },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  loader: { '.css': 'empty' }, tsconfig: 'tsconfig.app.json', define: { 'import.meta.env': '{}' },
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const { ConsentField, PublishedSite, PrivacyPage, applyCmsPatch, pageFields,
  addPrivacySection, privacyCopy, privacyDocument, privacyOrder, setPrivacyRemoved } = api.exports

function renderPolicy(content, compact = false) {
  return renderToStaticMarkup(h(PublishedSite.Provider, { value: { content, urls: {} } }, h(PrivacyPage, { compact })))
}

test('default document keeps all original text and numbering in both views', () => {
  const sections = require('../src/data/privacy.json')
  for (const compact of [true, false]) {
    const text = renderPolicy({}, compact).replace(/<[^>]*>/g, '').replaceAll('&quot;', '"').replaceAll('&amp;', '&')
    for (const section of sections) {
      for (const value of [section.title, ...section.paragraphs, ...section.rows.flatMap(row => [row.label, row.value])]) {
        assert.ok(text.includes(value), value.slice(0, 60))
      }
    }
  }
})

test('adding, moving, deleting and restoring sections keeps their text, settings and stable anchors together', () => {
  const doc = privacyDocument({})
  const { id, patch } = addPrivacySection(doc, '13. Новый раздел', 'Абзац первый\r\n\r\nВторая часть')
  const prefix = 'site.privacy.' + id + '.'
  const content = JSON.parse(JSON.stringify({
    ...patch, [privacyOrder]: [id, '2', '1', '2', 'unknown'].join(','), [prefix + 'text.1']: 'Абзац второй',
    'site.privacy.2.title': '2. Изменённый заголовок', 'site.privacy.2.text.0': '2.1. Текст',
    'site.privacy.6.value.3': 'Данные из таблицы',
  }))
  const removed = applyCmsPatch(content, setPrivacyRemoved(privacyDocument(content), '2', true))
  const restored = applyCmsPatch(removed, setPrivacyRemoved(privacyDocument(removed), '2', false))
  assert.deepEqual(restored, content)
  const keys = pageFields('privacy', removed).map(f => f.key)
  assert.deepEqual(keys.slice(1, 4), [prefix + 'title', prefix + 'text.0', prefix + 'text.1'])
  assert.ok(!keys.includes('site.privacy.2.title'))
  for (const compact of [true, false]) {
    const html = renderPolicy(restored, compact)
    assert.ok(html.includes('href="/privacy#privacy-' + id + '">1. Новый раздел</a>'))
    assert.match(html, /Абзац первый<\/p><p[^>]*>Абзац второй/)
    assert.match(html, /2\. Изменённый заголовок<\/a>/)
    assert.ok(html.includes('Данные из таблицы'))
    assert.match(renderPolicy(removed, compact), /2\. Общие положения<\/a>/)
    assert.doesNotMatch(renderPolicy(removed, compact), /Изменённый заголовок|id="privacy-2"/)
    const deleted = applyCmsPatch(content, setPrivacyRemoved(privacyDocument(content), id, true))
    assert.doesNotMatch(renderPolicy(deleted, compact), /Новый раздел|Абзац второй/)
    assert.match(renderPolicy(deleted, compact).replace(/<[^>]*>/g, ''), /1\.1\. Текст/)
  }
})

test('legacy styled words follow the text after the number moves outside the field', () => {
  const key = 'site.privacy.1.title'
  const style = 'site.type.' + key
  const raw = { [key]: '1. Права', [style]: JSON.stringify({ runs: [[3, 8, { weight: 700 }]] }) }
  const copy = privacyCopy(raw)
  assert.equal(raw[key], '1. Права')
  assert.equal(copy[key], 'Права')
  assert.deepEqual(JSON.parse(copy[style]).runs, [[0, 5, { weight: 700 }]])
  assert.equal(privacyCopy(copy), copy)
})

test('empty sections and oversized fields are rejected, long text can be split into paragraphs', () => {
  const doc = privacyDocument({})
  assert.ok(addPrivacySection(doc, '  ', 'Контент').error)
  assert.ok(addPrivacySection(doc, 'Название', '\n').error)
  assert.ok(addPrivacySection(doc, 'Название', 'я'.repeat(4001)).error)
  assert.ok(addPrivacySection(doc, 'Название', 'я'.repeat(4000) + '\n\nТекст').patch)
})

test('pasted clauses follow their section without changing dates or numbers in the text', () => {
  const { id, patch } = addPrivacySection(privacyDocument({}), '5. Порядок', 'Введение\n5.1. С 01.02.2026\n5.2. См. документ 17.')
  const text = renderPolicy({ ...patch, [privacyOrder]: id }).replace(/<[^>]*>/g, '')
  assert.ok(text.includes('1. ПорядокВведение1.1. С 01.02.20261.2. См. документ 17.'))
})

test('each consent has its own labelled checkbox and a separate policy link', () => {
  const view = renderToStaticMarkup(h('form', null,
    h(ConsentField, { className: 'callback-consent', 'aria-describedby': 'error' }, 'Звонок'),
    h(ConsentField, { className: 'concept-agree', disabled: true }, 'Заявка')))
  const ids = [...view.matchAll(/<input [^>]*id="([^"]+)"/g)].map(match => match[1])
  assert.equal(new Set(ids).size, 2)
  assert.ok(view.includes('<label for="' + ids[0] + '">Звонок</label>'))
  assert.ok(view.includes('<label for="' + ids[1] + '">Заявка</label>'))
  assert.equal((view.match(/<\/label><a [^>]*href="\/privacy"[^>]*aria-haspopup="dialog"/g) || []).length, 2)
  assert.equal((view.match(/type="checkbox"/g) || []).length, 2)
  assert.equal((view.match(/required=""/g) || []).length, 2)
  assert.match(view, /aria-describedby="error"/)
  assert.match(view, /disabled=""/)
  assert.doesNotMatch(view, /checked=|target="_blank"/)
})

test('the link keeps its internal destination when the caption changes in the CMS', () => {
  const value = { content: { 'site.shared.privacy': 'Как мы обрабатываем данные' }, urls: {} }
  const view = renderToStaticMarkup(h(PublishedSite.Provider, { value }, h(ConsentField, null, 'Согласие')))
  assert.match(view, /href="\/privacy"[^>]*>Как мы обрабатываем данные<\/a>/)
})
