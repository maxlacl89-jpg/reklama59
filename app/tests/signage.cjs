// Run from the repository root with node app/tests/signage.cjs.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const app = path.resolve(__dirname, '..')
const bundle = require('esbuild').buildSync({
  absWorkingDir: app,
  stdin: { resolveDir: app, contents: "export * from './src/lib/signage';export * from './src/data/advertising';export {applyCmsPatch} from './src/lib/site-cms';export * from './src/lib/site-fields'" },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  loader: { '.css': 'empty' }, tsconfig: 'tsconfig.app.json', define: { 'import.meta.env': '{}', 'window.innerHeight': '900' },
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const { signage, signBatch, priceLabel, transferGroup, constructionKey, catalogOrder, pageFields, fieldValue, applyCmsPatch } = api.exports
const product = 'c-000000000001'
const key = 'site.advertising.' + product + '.'
const group = 'g-000000000002'
const data = {
  [catalogOrder]: product + ',stele,sign',
  ['site.advertising.' + group]: 'Интерьеры',
  [key+'created']: '1', [key+'title']: 'Буквы', [key+'groups']: group + ',facade',
  [key+'photo']: { object: 'sample.jpg', x: 50, y: 50, alt: '' }, [key+'price']: '500', [key+'from']: '1', [key+'unit']: 'шт.',
}
test('existing item keys, pictures and order stay compatible', () => {
  const prior = signage({ [catalogOrder]: 'stele,sign', 'site.advertising.stele.title': 'Пример' })
  assert.equal(prior.groups.length, 3)
  assert.equal(prior.items.length, 9)
  assert.equal(prior.items[0].title, 'Пример')
  assert.equal(constructionKey(prior.items[0], 'photo'), 'site.content.production.riImage')
  assert.equal(priceLabel(prior.items[0]), 'Цена по запросу')
  assert.ok(prior.items.every(i => i.visible && fs.existsSync(path.join(app, 'public', i.photo))))
})
test('new product with media and custom price survives draft round trip', () => {
  const content = JSON.parse(JSON.stringify(data))
  const item = signage(content).items[0]
  assert.equal(item.slug, product)
  assert.equal(priceLabel(item), 'от 500 ₽ / шт.')
  assert.equal(fieldValue({ content, urls: { 'sample.jpg': 'signed' } }, key+'photo').split('#')[0], 'signed')
  assert.ok(pageFields('advertising', content).some(f => f.key === key+'photo' && f.photo))
  assert.ok(pageFields('metal', content).some(f => f.key === 'site.production.metal.round.photo'))
})
test('category visibility, transfers and deleting the only category safely', () => {
  const hidden = { ...data, 'site.advertising.facade.hidden':'1' }
  assert.ok(signage(hidden).items[0].visible)
  assert.ok(!signage({ ...hidden, ['site.advertising.' + group + '.hidden']: '1' }).items[0].visible)
  assert.throws(() => transferGroup(signage(hidden), group, group))
  const moved = applyCmsPatch(hidden, transferGroup(signage(hidden), group, 'facade'))
  assert.deepEqual(signage(moved).items[0].groups, ['facade'])
  assert.ok(!signage(moved).items[0].visible)
})
test('bulk changes, trash, restore and re-show keep photo and order', () => {
  let state = data
  const batch = (op, target) => { state = applyCmsPatch(state, signBatch(signage(state).items.slice(0,2), op, target)) }
  batch('assign', 'city')
  batch('append', 'facade')
  assert.ok(signage(state).items.slice(0,2).every(i => i.groups.length === 2))
  batch('hide')
  assert.equal(signage(state).items.filter(i => i.visible).length, 8)
  batch('delete')
  assert.ok(!pageFields('advertising', state).some(f => f.key.startsWith(key)))
  batch('restore')
  assert.equal(signage(state).items.filter(i => i.visible).length, 8)
  batch('show')
  assert.equal(signage(state).items.filter(i => i.visible).length, 10)
  assert.equal(state[key+'photo'], data[key+'photo'])
  assert.equal(signage(state).items[0].slug, product)
})

const { signLines, signOrderText, signSummary } = api.exports

test('construction order contains all selected quantities and excludes hidden items and stale identifiers', () => {
  const values = { [product]: 2, sign: 3, missing: 7, art: 0, forms: -1, light: 1.5, banner: '5', pylon: 100000 }
  const lines = signLines(signage(data).items, values)
  assert.equal(signOrderText(lines), 'Рекламные конструкции\nБуквы — 2 шт.\nВывески — 3 шт.')
  assert.deepEqual(signSummary(lines), { label: 'Без позиций по запросу', value: 'от 1\u00a0000 ₽' })
  for (const flag of ['hidden', 'deleted']) {
    const changed = signage({ ...data, [key+flag]: '1' })
    assert.deepEqual(signLines(changed.items, values).map(l => l.id), ['sign'])
  }
  assert.equal(signLines(signage({'site.advertising.facade.hidden':'1'}).items, { sign: 5 }).length, 0)
})

test('custom units permit fractional measures, keep whole sets, and use current prices', () => {
  const values = { [product]: 2.5, sign: 2 }
  const items = signage({ ...data, [key+'unit']:'м²', [key+'from']:'0',
    'site.advertising.sign.price':'120.25', 'site.advertising.sign.unit':'комплект' }).items
  const lines = signLines(items, values)
  assert.match(signOrderText(lines), /Буквы — 2,5 м²\nВывески — 2 комплект/)
  assert.equal(signSummary(lines).value, '1\u00a0490,5 ₽')
  assert.equal(signLines(items, { [product]: 1.0001, sign: 0.5 }).length, 0)
})

test('all default constructions fit in one callback without pretending the price is zero', () => {
  const items = signage({}).items
  const lines = signLines(items, Object.fromEntries(items.map(i => [i.slug, 99999])))
  assert.equal(lines.length, items.length)
  assert.equal(signSummary(lines).value, 'По запросу')
  assert.ok(signOrderText(lines).length <= 600)
  const long = lines.map(l => ({ ...l, item: { ...l.item, title: l.item.title.repeat(10) } }))
  assert.ok(signOrderText(long).length > 600)
  for (const line of long) assert.ok(signOrderText(long).includes(line.item.title))
})
