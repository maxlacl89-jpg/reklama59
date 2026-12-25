// Run from the repository root with node app/tests/catalog-cart.cjs.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const app = path.resolve(__dirname, '..')
const bundle = require('esbuild').buildSync({
  absWorkingDir: app,
  stdin: { resolveDir: app, contents: "export * from './src/lib/catalog-cart';export {catalog,lineId} from './src/lib/metal';export {signage} from './src/lib/signage';export {orderLimit} from './src/lib/callback'" },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  loader: { '.css': 'empty' }, tsconfig: 'tsconfig.app.json', define: { 'import.meta.env': '{}', 'window.innerHeight': '900' },
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const { cartKey, readBasket, basketLines, basketMessage, basketSummary, setQuantity, afterOrder, catalog, lineId, signage, orderLimit } = api.exports
const basket = { metal: { 'round.4x150': 0.125, 'round.5x150': 2 }, advertising: { sign: 3 } }

test('import both legacy lists once, including empty checkout and malformed local data', () => {
  const values = {
    'reklama59.metal.v1': JSON.stringify(basket.metal),
    'reklama59.advertising.v1': JSON.stringify({ ...basket.advertising, bad: -1, invalid: '4' }),
  }
  const read = () => readBasket({ getItem: key => values[key] ?? null })
  assert.deepEqual(read(), basket)
  values[cartKey] = JSON.stringify(setQuantity(read(), 'advertising', 'sign', 5))
  assert.equal(read().advertising.sign, 5)
  values[cartKey] = JSON.stringify(afterOrder(read(), basketLines({}, read())))
  assert.deepEqual(read(), { metal: {}, advertising: {} })
  delete values[cartKey]
  values['reklama59.metal.v1'] = '{bad'
  assert.deepEqual(read(), { metal: {}, advertising: basket.advertising })
})

test('one request includes each size, steel, unit and quantity, with current prices', () => {
  const lines = basketLines({}, basket)
  assert.equal(lines.length, 3)
  assert.equal(basketMessage(lines), [
    'Металлопрокат', 'Круг нержавеющий · 4×150 мм · AISI 304 — 0,125 т',
    'Круг нержавеющий · 5×150 мм · AISI 304 — 2 т', '', 'Рекламные конструкции', 'Вывески — 3 шт.',
  ].join('\n'))
  assert.deepEqual(basketSummary(lines), { label: 'Без позиций по запросу', value: '200\u00a0812,5 ₽' })
  const changed = basketLines({ 'site.advertising.sign.price': '110.25', 'site.advertising.sign.from': '1' }, basket)
  assert.deepEqual(basketSummary(changed), { label: 'Предварительно', value: 'от 201\u00a0143,25 ₽' })
})

test('hidden products, sizes and catalogs are not part of the order', () => {
  for (const content of [
    { 'site.metal.blockOrder.removed': 'metal' }, { 'site.production.blockOrder.hidden': 'metal' },
    { 'site.production.metal.round.hidden': '1' },
  ]) {
    const lines = basketLines(content, basket)
    assert.equal(basketMessage(lines), 'Рекламные конструкции\nВывески — 3 шт.')
    assert.equal(basketSummary(lines).value, 'По запросу')
  }
  const lines = basketLines({ 'site.advertising.blockOrder.hidden': 'catalog', 'site.production.metal.round.4x150.deleted': '1' }, basket)
  assert.deepEqual(lines.map(l => l.id), ['round.5x150'])
  assert.doesNotMatch(basketMessage(lines), /Рекламные конструкции/)
})

test('edits target a single size and successful checkout keeps concurrent additions', () => {
  const edited = setQuantity(setQuantity(basket, 'metal', 'round.5x150'), 'advertising', 'sign', 4)
  assert.deepEqual(edited.metal, { 'round.4x150': 0.125 })
  const sent = basketLines({}, edited)
  const later = setQuantity(setQuantity(edited, 'advertising', 'sign', 5), 'metal', 'patro.base', 3)
  assert.deepEqual(afterOrder(later, sent), { metal: { 'patro.base': 3 }, advertising: { sign: 1 } })
  assert.deepEqual(afterOrder(edited, sent), { metal: {}, advertising: {} })
})

test('all standard products in both catalogs fit one order with room for a full comment', () => {
  const metal = Object.fromEntries(catalog({}).flatMap(i => i.options.map(o => [lineId(i, o), 99999])))
  const advertising = Object.fromEntries(signage({}).items.map(i => [i.slug, 99999]))
  const lines = basketLines({}, { metal, advertising })
  const message = basketMessage(lines)
  assert.equal(lines.length, 44)
  assert.equal(message.match(/— 99999/g).length, lines.length)
  assert.ok(message.length > 600 && message.length + 601 <= orderLimit)
})
