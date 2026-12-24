const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const source = path.resolve(__dirname, '../src/lib/back-navigation.ts')
const bundle = require('esbuild').buildSync({entryPoints:[source], write:false, bundle:true, format:'cjs'})
const mod = {exports:{}}
new Function('module','exports',bundle.outputFiles[0].text)(mod, mod.exports)
const {visit,backTarget} = mod.exports
const page = (key,pathname,search='',hash='') => ({key,pathname,search,hash})
test('on direct entry every detail has a local parent even without browser history', () => {
  for(const [path,to] of [
    ['/directions/design/', '/directions'],
    ['/directions/design/identity','/directions/design#studio-works'],
    ['/directions/print/uv','/directions/print#print-types'],
    ['/directions/industry','/directions'],
    ['/production/advertising','/production'],
    ['/production','/'],['/company','/'],['/projects','/'],['/contacts','/'],['/career','/'],
    ['/projects/foo','/projects?direction=print'],['/articles/a','/articles?category=news'],
    ['/excursions/one','/excursions'],['/unknown/path','/'],
  ]) assert.deepEqual(backTarget(visit([], page('one',path,'?direction=print&category=news'), 'POP')), {to,delta:0})
})
test('studio uses the actual origin, skips in-page entries and drops forward history on POP', () => {
  const home = page('1','/')
  const studio = page('2','/directions/design')
  let stack = visit([home],studio,'PUSH')
  stack = visit(stack,page('3',studio.pathname,'','#studio-works'),'PUSH')
  assert.deepEqual(backTarget(stack),{to:'/',delta:-2})
  stack = visit(stack,page('4','/projects/example'),'PUSH')
  assert.deepEqual(backTarget(stack),{to:'/directions/design#studio-works',delta:-1})
  assert.deepEqual(visit(stack,home,'POP'),[home])
  assert.deepEqual(visit(stack,studio,'POP'),[home,studio])
  assert.deepEqual(backTarget(visit(stack,page('other','/company'),'POP')),{to:'/',delta:0})
})
test('replacing a filter preserves a real back target without adding a dead step', () => {
  const source = page('2','/projects','?direction=design')
  const history = visit([page('1','/projects')],source,'REPLACE')
  assert.equal(visit(history,source,'REPLACE'),history)
  assert.deepEqual(backTarget(visit(history,page('3','/projects/list'),'PUSH')),{to:'/projects?direction=design',delta:-1})
})
