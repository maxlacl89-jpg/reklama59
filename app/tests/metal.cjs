// Run from the repository root with node app/tests/metal.cjs.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const app = path.resolve(__dirname, '..')
const bundle = require('esbuild').buildSync({
  absWorkingDir: app,
  stdin: { resolveDir: app, contents: "export * from './src/lib/metal';export * from './src/lib/metal-batch';export {applyCmsPatch} from './src/lib/site-cms';export * from './src/lib/site-fields'" },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  loader: { '.css': 'empty' }, tsconfig: 'tsconfig.app.json', define: { 'import.meta.env': '{}', 'window.innerHeight': '900' },
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const { catalog, fields, matchOptions, lineId, linesOf, total, orderText, metalOrder, validQuantity } = api.exports
const items = catalog({})
test('prototype · 4 groups, 12 photos and all 35 variants with independent ids', () => {
  assert.deepEqual([0,1,2,3].map(id => items.filter(i => i.group === id).length), [3,3,3,3])
  const ids = items.flatMap(i => i.options.map(o => lineId(i, o)))
  assert.equal(new Set(ids).size, 35)
  assert.equal(ids.length, 35)
  for (const i of items) {
    const photo = fields['site.production.metal.' + i.slug + '.photo']
    assert.ok(photo.photo && fs.existsSync(path.join(app, 'public', photo.value)))
  }
})
test('variant-aware search and availability', () => {
  const rod = items[0]
  assert.equal(matchOptions(rod, '4 х 150', true).length, 0)
  assert.equal(matchOptions(rod, 'AISI 321 5.5x200', true)[0].price, 96900)
  assert.equal(matchOptions(rod, '304 5,5×200', false).length, 0)
  assert.equal(matchOptions(rod, '234567', false).length, 4)
})
test('CMS edits survive order changes and filtering, hidden items excluded from orders', () => {
  const c = { [metalOrder]: 'strip,round', 'site.production.metal.round.4x150.stock': 'ready',
    'site.production.metal.round.4x150.price': '1111', 'site.production.metal.square.hidden': '1' }
  const edited = catalog(c)
  assert.equal(edited[0].slug,'strip')
  assert.equal(catalog({'site.production.metal.round.4x150.size': '4×300'})[0].options[0].size, '4×300')
  assert.equal(edited.length,11)
  assert.equal(catalog(c,true).length,12)
  assert.equal(matchOptions(edited[1], '4x150', true)[0].price,1111)
  assert.equal(edited[1].options[1].price,94500)
  assert.equal(linesOf(edited, { 'square.150': 1 }).length,0)
})
test('quote groups sizes, handles fractional tons, rejects broken or obsolete local data', () => {
  const lines = linesOf(items, { 'round.4x150': 0.125, 'round.5x150': 3, 'patro.base': 2, 'square.150': -1, obsolete: 1 })
  assert.equal(lines.length, 3)
  assert.equal(total(lines), 94500 * 3.125 + 5090 * 2)
  assert.match(orderText(lines), /Круг нержавеющий · 4×150 мм · AISI 304 — 0,125 т/)
  assert.match(orderText(lines), /Круг нержавеющий · 5×150 мм · AISI 304 — 3 т/)
  assert.match(orderText(lines), /Patro .*2/)
  for (const n of [0, -1, '4', Infinity, 4.1234, 100000]) assert.equal(validQuantity(n, 'т'), false)
  assert.equal(validQuantity(1.5, ''), false)
  const full = linesOf(items, Object.fromEntries(items.flatMap(i => i.options.map(o => [lineId(i,o),1]))))
  assert.ok(orderText(full).length <= 600, 'all 35 standard quantities must fit callback')
})

const { metalGroups, groupKey, groupOrder, newId, removeGroup, saveMetal, pageFields, editorField } = api.exports
test('custom items and sizes survive JSON drafts, category order, edits and publication', () => {
  const id = newId('g'), slug = newId('m'), code = newId('s')
  const row = { slug, group:id, title:'Уголок', description:'', dimension:'Размер, мм', unit:'кг', options:[
    { code, size:'75×75', price:89.93, stock:'ready', steel:'Ст3' },
    { code:newId('s'), size:'100×100', price:127, stock:'wait' },
  ] }
  const key = 'site.production.metal.' + slug + '.'
  const data = JSON.parse(JSON.stringify({
    [groupKey(id)+'title']:'Уголки', [groupOrder]:id+',2,1,3,0',
    ...saveMetal(undefined, row, false), [key+'photo']:{object:'example.jpg', alt:'',x:50,y:50},
  }))
  assert.equal(metalGroups(data)[0].title,'Уголки')
  const current = catalog(data).find(item => item.slug === slug)
  assert.equal(current.options[0].price,89.93)
  assert.equal(current.options[1].stock,'wait')
  assert.equal(current.options[0].steel,'Ст3')
  assert.ok(editorField(key+'photo').photo)
  assert.ok(pageFields('metal', data).some(f => f.key === key+'title'))
  assert.ok(!pageFields('production', data).some(f => f.key.startsWith(key)))
  const next = { ...current, options:[{...current.options[1],price:128,stock:'order'},{...current.options[0],hidden:true}] }
  const updated = { ...data,...saveMetal(current,next,false) }
  const pub = catalog(updated).find(i => i.slug === slug)
  assert.deepEqual(pub.options.map(o => [o.size,o.price,o.stock]),[['100×100',128,'order']])
  assert.equal(catalog(updated,true).find(i => i.slug === slug).options[1].code,code)
  const gone = { ...updated,[key+'deleted']:'1' }
  assert.ok(!pageFields('metal',gone).some(f => f.key.startsWith(key)))
  assert.equal(catalog(gone,true).length,12)
  assert.equal(linesOf(catalog(gone),{[slug+'.'+code]:1}).length,0)
})
test('removing a category requires a real target for visible and hidden products', () => {
  const data = { 'site.production.metal.strip.hidden':'1', [groupKey('0')+'hidden']:'1' }
  assert.equal(catalog(data).length,9)
  assert.equal(catalog(data,true).length,12)
  for(const id of [undefined, '0', 'missing']) assert.throws(() => removeGroup(data,'0',id))
  const moved = { ...data,...removeGroup(data,'0','2') }
  assert.equal(metalGroups(moved,true).length,3)
  assert.equal(catalog(moved,true).filter(i => i.group === 2).length,6)
  assert.equal(catalog(moved).length,11)
  assert.equal(catalog(moved).find(i => i.slug === 'round').options[0].price,94500)
  assert.ok(!catalog(moved).some(i => i.slug === 'strip'))
  assert.ok(!pageFields('metal',moved).some(f => f.key.endsWith('metalProducts.0')))
})
test('add and remove sizes on original products without renaming or losing neighboring SKUs', () => {
  const original = items[0], custom = {code:newId('s'),size:'9×30',price:99,stock:'order'}
  const data = saveMetal(original,{...original,options:[custom,...original.options.slice(1)]},false)
  const result = catalog(data)[0]
  assert.deepEqual(result.options.map(o => o.size),['9×30','5×150','5,5×150','5,5×200'])
  assert.equal(linesOf([result],{'round.4x150':1}).length,0)
  assert.equal(result.options[1].price,94500)
  const after = saveMetal(result,{...result,options:result.options.slice(1)},false)
  assert.equal(catalog({...data,...after})[0].options.length,3)
  for (const options of [[],[{...custom,price:-2}],[{...custom,hidden:true}],[custom,{...custom,size:'9 х 30'}]]) {
    assert.throws(() => saveMetal(original,{...original,options},false))
  }
})

const { planMetalBatch, initialBatch, selectResults, applyCmsPatch } = api.exports
const batch = (data, edit, ids = ['round', 'strip']) => planMetalBatch(data, ids, { ...initialBatch, ...edit })
const rodKey = 'site.production.metal.round.'
test('batch selection across result pages is additive, reversible and stable', () => {
  const chosen = selectResults(['round'], ['strip','round'], true)
  assert.deepEqual(chosen, ['round','strip'])
  assert.deepEqual(selectResults(chosen, ['round'], false), ['strip'])
  assert.deepEqual(selectResults(chosen, [], true), chosen)
})
test('batch applies once to all sizes, can be undone and preserves unselected content', () => {
  const data = { [rodKey+'4x150.hidden']:'1', [rodKey+'5x150.price']:'100.15', other:'unchanged' }
  const plan = batch(data, { mode:'up', amount:'10,5', stock:'ready', group:'2', visibility:'hide' })
  assert.equal(plan.error, '')
  assert.equal(plan.changed, 2)
  assert.equal(plan.variants, items.filter(i => ['round','strip'].includes(i.slug)).flatMap(i => i.options).length)
  const updated = applyCmsPatch(data, plan.patch)
  assert.equal(catalog(updated).length,10)
  const rod = catalog(updated,true).find(i => i.slug === 'round')
  assert.equal(rod.group,2)
  assert.equal(rod.options[0].price,104422.5)
  assert.equal(rod.options[1].price,110.67)
  assert.ok(rod.options.every(o => o.stock === 'ready'))
  assert.deepEqual(catalog(updated), catalog(data).filter(i => !['round','strip'].includes(i.slug)))
  assert.deepEqual(applyCmsPatch(updated, plan.undo), data)
  const shown = applyCmsPatch(updated,batch(updated,{ visibility:'show',group:'0' }).patch)
  assert.equal(catalog(shown).length,12)
  assert.equal(catalog(shown)[0].group,0)
  assert.equal(catalog(shown)[0].options.length,3)
  assert.equal(catalog(shown)[0].options[0].price,110.67)
})
test('batch excludes hidden sizes on demand and calculates kopecks without float drift', () => {
  const data = { [rodKey+'4x150.hidden']:'1', [rodKey+'5x150.price']:'0.05' }
  for(const [mode, amount, price] of [['up','10','0.06'],['down','40','0.03'],['set','12,99','12.99'],['subtract','0.04','0.01'],['add','0.11','0.16']]) {
    const plan = batch(data, { mode, amount, includeHidden:false, stock:'ready' }, ['round'])
    assert.equal(plan.error,'')
    assert.equal(plan.patch[rodKey+'5x150.price'],price)
    assert.ok(!Object.keys(plan.patch).some(k => k.startsWith(rodKey+'4x150.')))
  }
})
test('invalid batch cannot change even a single field, unchanged values produce no patch', () => {
  for(const edit of [{mode:'down',amount:'100'}, {mode:'subtract',amount:'94500'}, {mode:'up',amount:'0.091'}, {mode:'set',amount:'-1'}, {mode:'set',amount:'0'}, {group:'missing'}, {stock:'bad'}]) {
    const plan = batch({}, { visibility:'hide', ...edit })
    assert.ok(plan.error)
    assert.deepEqual(plan.patch,{})
    assert.equal(plan.changed,0)
  }
  assert.ok(batch({},{visibility:'hide'},['round','missing']).error)
  assert.deepEqual(batch({},{visibility:'show'}).patch,{})
  const hidden = { [groupKey('0')+'hidden']:'1', [rodKey+'hidden']:'1' }
  const shown = applyCmsPatch(hidden,batch(hidden,{visibility:'show'}).patch)
  assert.equal(catalog(shown).length,9)
  assert.equal(shown[groupKey('0')+'hidden'],'1')
})

test('a bulk restore never enables a product with every size hidden', () => {
  const hidden = { [rodKey+'hidden']:'1' }
  for(const size of items[0].options) hidden[rodKey+size.code+'.hidden'] = '1'
  const result = batch(hidden, {visibility:'show', group:'1'})
  assert.match(result.error, /скрыты все размеры/)
  assert.deepEqual(result.patch,{})
  assert.equal(batch(hidden, {stock:'ready'}).error,'')
})
