// Run from the repository root with node app/tests/printing.cjs.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { createElement: h } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const bundle = require('esbuild').buildSync({
  absWorkingDir: path.resolve(__dirname, '..'),
  stdin: {
    resolveDir: path.resolve(__dirname, '../src'),
    contents: ['data/printing', 'lib/site-fields', 'lib/print-materials', 'lib/print-catalog', 'lib/item-order', 'components/site/CookieNotice', 'components/site/Privacy']
      .map(module => "export * from './" + module + "'").join('\n'),
  },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  loader: { '.css': 'empty' }, tsconfig: 'tsconfig.app.json', define: { 'import.meta.env': '{}' },
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const { printTypes, printTitleKey, printPath, materialIds, materialOrder, materialPrefix,
  newPrintSlug, printStateKey, printCardKey, printOrderKey, printCatalog, printSamplesKey,
  editorSections, moveInOrder, planMaterialBatch, applyMaterialPatch, materialDestinations, placementChanges, currentChoices, materialDeletedKey, materialInventory, selectedMaterials, selectionChanges, materialLibrary, libraryPrefix, visibilityKey,
  fields, sections, pageFields, fieldValue, matchesMaterial, CookieNotice, PrivacyPage, privacyUrl } = api.exports

test('each print type has a route, an editor section and selectable photos', () => {
  const photos = new Set()
  assert.equal(new Set(printTypes.map(page => page.slug)).size, 4)
  printTypes.forEach(({ slug }, i) => {
    assert.ok(fields[printTitleKey(i)].value)
    const section = 'print-' + slug
    assert.equal(sections[section].path, printPath + '/' + slug)
    const list = pageFields(section, {})
    assert.ok(list.some(field => field.key === printTitleKey(i)))
    assert.ok(materialIds({}, slug).length >= 3)
    for (const { id, key: prefix } of selectedMaterials({}, slug)) {
      assert.equal(prefix, libraryPrefix + id + '.')
      assert.equal(fields[materialPrefix(slug) + id + '.photo'].value, fields[prefix + 'photo'].value)
      const photo = list.find(field => field.key === prefix + 'photo')
      assert.ok(photo.photo && fs.existsSync(path.join(__dirname, '../public', photo.value)))
      photos.add(photo.value)
      assert.ok(fields[prefix + 'title'].value && fields[prefix + 'text'].value)
    }
  })
  assert.equal(photos.size, 12)
})
test('new material and order survive a publish, hidden cards stay editable and other catalogs do not change', () => {
  const id = 'media-bcab12345678'
  const prefix = materialPrefix('uv')
  const photo = prefix + id + '.photo'
  const content = JSON.parse(JSON.stringify({
    [photo]: {object: 'sample.webp', x: 50, y: 50, alt: ''},
    [prefix + id + '.title']: 'Проба',
    [prefix + 'wood.hidden']: '1',
    [materialOrder('uv')]: id + ',metal,wood,unknown,' + id,
  }))
  const ids = materialIds(content, 'uv')
  assert.deepEqual(ids.slice(0, 2), [id, 'metal'])
  assert.equal(ids.length, materialIds({}, 'uv').length)
  assert.ok(!ids.includes('wood'))
  assert.ok(materialIds(content, 'uv', true).includes('wood'))
  assert.ok(pageFields('print-uv', content).some(f => f.key === photo && f.photo))
  assert.equal(fieldValue({content, urls: {'sample.webp':'/test.webp'}}, photo).split('#')[0], '/test.webp')
  assert.deepEqual(materialIds(content, 'wide'), materialIds({}, 'wide'))
  delete content[photo]
  assert.ok(!materialIds(content, 'uv').includes(id))
})
test('existing print pages keep field IDs, restore into their saved position and filter all entry points', () => {
  const title = printTitleKey(2)
  const data = {
    [printOrderKey]: '2,0,1,3',
    [title]: 'Фотопечать',
    [printStateKey('wide')]: 'hidden',
    [printStateKey('uv')]: 'deleted',
  }
  assert.deepEqual(printCatalog(data).map(p => p.slug), ['interior', 'windows'])
  assert.deepEqual(printCatalog(data, 'editor').map(p => p.slug), ['interior', 'wide', 'windows'])
  assert.equal(editorSections(data)['print-uv'], undefined)
  assert.ok(!pageFields('direction-print', data).some(f => f.key === printTitleKey(0)))
  assert.ok(editorSections(data)['print-wide'].name.endsWith('(скрыт)'))
  assert.match(editorSections(data)['print-interior'].name, /Фотопечать/)
  const ids = mode => printCatalog(data, mode).map(p => p.id)
  data[printOrderKey] = moveInOrder(ids('editor'), 2, 0, ids('all')).join(',')
  delete data[printStateKey('uv')]
  assert.deepEqual(ids('public'), ['3', '0', '2'])
  assert.equal(fieldValue({content: data, urls: {}}, printTitleKey(ids('public')[2])), 'Фотопечать')
})
test('new print page keeps a stable URL, prepared samples, custom material and cover through delete and restore', () => {
  const slug = newPrintSlug({}, 'Сублимационная печать')
  const prefix = materialPrefix(slug)
  const title = printTitleKey(slug)
  const cover = printCardKey(slug) + 'photo'
  const state = printStateKey(slug)
  const id = 'media-bcab12345678'
  const data = {
    [title]: 'Сублимационная печать',
    [cover]: {object: 'photo.webp', x: 50, y: 50, alt: ''},
    [printSamplesKey(slug)]: 'flag,canvas,flag,bad',
    [prefix + id + '.photo']: {object: 'photo.webp', x: 50, y: 50, alt: ''},
    [prefix + 'flag.title']: 'Флаг',
    [materialOrder(slug)]: id + ',canvas,flag',
    [printOrderKey]: slug + ',2,2,invalid',
  }
  const section = 'print-' + slug
  const path = printPath + '/' + slug
  assert.equal(printCatalog(data)[0].slug, slug)
  assert.equal(printCatalog(data).length, 5)
  assert.equal(editorSections(data)[section].path, path)
  assert.ok(pageFields('direction-print', data).some(f => f.key === cover && f.photo))
  assert.ok(pageFields(section, data).some(f => f.key === prefix + id + '.photo' && f.photo))
  const snapshot = {content: data, urls: {'photo.webp': '/photo.webp'}}
  assert.equal(fieldValue(snapshot, cover).split('#')[0], '/photo.webp')
  assert.equal(fieldValue(snapshot, prefix + 'canvas.photo'), '/brand/print/canvas.jpg')
  assert.equal(fieldValue(snapshot, 'site.print.' + slug + '.what'), 'Что это')
  assert.notEqual(newPrintSlug(data, data[title]), slug)
  data[title] = 'Печать на ткани'
  data[state] = 'deleted'
  assert.equal(editorSections(data)[section], undefined)
  assert.ok(!printCatalog(data, 'editor').some(p => p.slug === slug))
  assert.equal(printCatalog(data, 'all')[0].slug, slug)
  data[state] = 'hidden'
  assert.ok(!printCatalog(data).some(p => p.slug === slug))
  assert.equal(editorSections(data)[section].path, path)
  delete data[state]
  assert.equal(printCatalog(data)[0].slug, slug)
  assert.deepEqual(materialIds(data, slug), [id, 'canvas', 'flag'])
  assert.equal(fieldValue(snapshot, prefix + 'flag.title'), 'Флаг')
})
test('empty catalogs and pages without any initial samples are supported', () => {
  const data = Object.fromEntries(printTypes.map(p => [printStateKey(p.slug), 'deleted']))
  assert.equal(printCatalog(data).length, 0)
  assert.equal(printCatalog(data, 'editor').length, 0)
  const slug = newPrintSlug(data, 'Печать')
  data[printSamplesKey(slug)] = 'none'
  assert.deepEqual(materialIds(data, slug), [])
  assert.equal(printCatalog(data).length, 1)
  assert.deepEqual(printCatalog(data)[0].slug, slug)
  assert.equal(fieldValue({content:data, urls:{}}, printCardKey(slug) + 'photo'), '/brand/tours/printer.jpg')
})
test('catalog changes are scoped to a print type and preserve the hidden positions during drag', () => {
  const data = {}
  const previous = materialIds(data, 'uv')
  const other = materialIds(data, 'wide')
  const all = materialLibrary(data).map(item => item.id)
  assert.equal(new Set(all).size, 12)
  const extra = all.find(id => !previous.includes(id))
  const next = [previous[2], extra, previous[0]]
  Object.assign(data, selectionChanges('uv', previous, next))
  data[visibilityKey('uv', extra)] = '1'
  assert.deepEqual(materialIds(data, 'uv'), [previous[2], previous[0]])
  assert.deepEqual(materialIds(data, 'uv', true), next)
  data[materialOrder('uv')] = moveInOrder(next, 1, 0).join(',')
  const saved = JSON.parse(JSON.stringify(data))
  assert.deepEqual(materialIds(saved, 'uv', true), [extra, previous[2], previous[0]])
  assert.deepEqual(materialIds(saved, 'wide'), other)
  const photos = pageFields('print-uv', saved).filter(f => f.photo && f.key.includes('.material.'))
  assert.deepEqual(photos.map(f => f.key), [extra, previous[2], previous[0]].map(id => libraryPrefix + id + '.photo'))
  Object.assign(saved, selectionChanges('uv', next, []))
  assert.deepEqual(materialIds(saved, 'uv', true), [])
  assert.equal(materialLibrary(saved).length, 12)
  Object.assign(saved, selectionChanges('uv', [], [extra]))
  assert.deepEqual(materialIds(saved, 'uv'), [extra])
})

test('old and new uploads can be reused on a new page and survive removal from the original page', () => {
  const slug = newPrintSlug({}, 'Печать на металле')
  const old = 'media-bcab12345678'
  const fresh = 'media-123456789abc'
  const oldKey = materialPrefix('uv') + old + '.'
  const newKey = libraryPrefix + fresh + '.'
  const data = {
    [oldKey + 'photo']: {object: 'old.jpg', alt: '', x: 65, y: 48},
    [oldKey + 'title']: 'Первый',
    [newKey + 'photo']: {object: 'new.jpg', alt: '', x: 50, y: 50},
    [newKey + 'title']: 'Второй',
    [printSamplesKey(slug)]: [fresh, old, 'bad', old].join(','),
  }
  assert.equal(materialLibrary(data).length, 14)
  assert.ok(materialIds(data, 'uv').includes(old))
  assert.deepEqual(materialIds(data, slug), [fresh, old])
  Object.assign(data, selectionChanges('uv', materialIds(data, 'uv', true), [fresh]))
  data[visibilityKey('uv', fresh)] = '1'
  data[newKey + 'title'] = 'Обновлённый'
  const saved = JSON.parse(JSON.stringify(data))
  assert.deepEqual(materialIds(saved, 'uv'), [])
  assert.deepEqual(materialIds(saved, slug), [fresh, old])
  assert.deepEqual(selectedMaterials(saved, slug).map(m => m.key), [newKey, oldKey])
  const list = pageFields('print-' + slug, saved)
  assert.ok(list.some(f => f.key === oldKey + 'photo' && f.photo && f.section === 'print-' + slug))
  assert.ok(list.some(f => f.key === newKey + 'photo' && f.label.includes('Обновлённый')))
  assert.equal(fieldValue({content: saved, urls: {'new.jpg':'/test.jpg'}}, newKey + 'photo').split('#')[0], '/test.jpg')
  assert.equal(saved[oldKey + 'photo'].x, 65)
})

test('older local edits keep their source even after deselection and reselection', () => {
  const key = materialPrefix('uv') + 'wood.'
  const data = { [key + 'title']: 'Мой шпон', [libraryPrefix + 'wood.title']: 'Дерево' }
  Object.assign(data, selectionChanges('uv', materialIds(data, 'uv'), []))
  Object.assign(data, selectionChanges('uv', [], ['wood']))
  Object.assign(data, selectionChanges('windows', materialIds(data, 'windows'), ['wood']))
  assert.deepEqual(selectedMaterials(data, 'uv'), [{id: 'wood', key, local: true}])
  assert.deepEqual(selectedMaterials(data, 'windows'), [{id: 'wood', key: libraryPrefix + 'wood.', local: false}])
})

test('catalog lists actual placements including local variants, hidden cards, inactive types and blocks', () => {
  const slug = newPrintSlug({}, 'Пробный вид')
  const data = {
    [printSamplesKey(slug)]: 'vinyl',
    [printTitleKey(slug)]: 'Пробный вид',
    [printStateKey('wide')]: 'hidden',
    [printStateKey('windows')]: 'deleted',
    ['site.print.' + slug + '.blockOrder.hidden']: 'materials',
    [visibilityKey('uv', 'vinyl')]: '1',
    [materialPrefix('uv') + 'vinyl.title']: 'Свой материал',
    [printOrderKey]: [slug, '1', '3', '2', '0'].join(','),
  }
  const uses = () => materialInventory(data).find(item => item.id === 'vinyl').uses
  assert.deepEqual(uses().map(item => [item.slug, item.status, item.local]), [
    [slug, 'block-hidden', false], ['wide', 'page-hidden', false], ['windows', 'page-deleted', false],
    ['interior', 'visible', false], ['uv', 'hidden', true],
  ])
  assert.equal(fieldValue({content:data, urls:{}}, uses()[0].titleKey), 'Пробный вид')
  Object.assign(data, selectionChanges('interior', materialIds(data, 'interior', true), ['paper']))
  assert.ok(!uses().some(use => use.slug === 'interior'))
})

test('global trash excludes presets from pickers, visitors and editor but keeps bindings for recovery', () => {
  const data = {
    [visibilityKey('uv', 'banner')]: '1',
    [materialOrder('wide')]: 'paper,banner,flag',
    [libraryPrefix + 'banner.title']: 'Баннер',
    [materialPrefix('interior') + 'banner.photo']: {object:'local.webp', alt:'', x:41, y:62},
  }
  const before = materialInventory(data).find(item => item.id === 'banner')
  const trash = JSON.parse(JSON.stringify({ ...data, [materialDeletedKey('banner')]: '1' }))
  assert.equal(materialLibrary(trash).length, 11)
  assert.deepEqual(materialInventory(trash).find(item => item.id === 'banner'), { ...before, deleted: true })
  for (const {slug} of printTypes) {
    assert.ok(!materialLibrary(trash, slug).some(m => m.id === 'banner'))
    assert.ok(!materialIds(trash, slug).includes('banner'))
    assert.ok(!materialIds(trash, slug, true).includes('banner'))
    assert.ok(!pageFields('print-' + slug, trash).some(f => f.key.includes('.material.banner.')))
  }
  delete trash[materialDeletedKey('banner')]
  assert.deepEqual(materialInventory(trash), materialInventory(data))
  assert.ok(!materialIds(trash, 'uv').includes('banner'))
  assert.ok(materialIds(trash, 'uv', true).includes('banner'))
  assert.equal(materialIds(trash, 'wide')[1], 'banner')
  assert.equal(trash[materialPrefix('interior') + 'banner.photo'].object, 'local.webp')
})

test('standalone uploads can be edited before placement, shared across pages, removed and restored', () => {
  const id = 'media-bcab12345678'
  const prefix = libraryPrefix + id + '.'
  const data = {
    [prefix + 'photo']: {object: 'sample.jpg', x:50, y:50, alt:''},
    [prefix + 'title']: 'Новый',
    [prefix + 'text']: 'Описание',
  }
  const card = () => materialInventory(data).find(item => item.id === id)
  assert.deepEqual(card().uses, [])
  assert.equal(materialLibrary(data).length, 13)
  for (const slug of ['uv', 'wide']) {
    assert.ok(!materialIds(data, slug).includes(id))
    Object.assign(data, selectionChanges(slug, materialIds(data, slug), [id]))
  }
  data[prefix + 'photo'] = {object:'new.webp', x:50, y:50, alt:''}
  data[prefix + 'text'] = 'Новое описание'
  const snapshot = {content:data, urls:{'new.webp':'/new.webp'}}
  for (const slug of ['uv', 'wide']) {
    const key = selectedMaterials(data, slug)[0].key
    assert.equal(fieldValue(snapshot, key + 'text'), 'Новое описание')
    assert.equal(fieldValue(snapshot, key + 'photo').split('#')[0], '/new.webp')
  }
  data[materialDeletedKey(id)] = '1'
  assert.equal(materialLibrary(data).length, 12)
  assert.deepEqual(materialIds(data, 'uv'), [])
  assert.deepEqual(card().uses.map(use => use.slug), ['uv','wide'])
  delete data[materialDeletedKey(id)]
  assert.deepEqual(materialIds(data, 'uv'), [id])
  assert.deepEqual(materialIds(data, 'wide'), [id])
})

test('open pickers exclude trashed IDs, retain pending changes and include restored placements', () => {
  const data = { [materialDeletedKey('flag')]: '1' }
  const available = materialLibrary(data)
  assert.deepEqual(currentChoices(['flag','metal','wood'], ['flag','wood','paper'], ['wood','metal','vinyl'], available),
    ['wood','paper','vinyl'])
  assert.deepEqual(currentChoices([], ['wood','flag'], [], available), ['wood'])
})

test('catalog assignment updates all chosen types, keeping existing order, local edits and hidden samples', () => {
  const localKey = materialPrefix('uv') + 'banner.title'
  const content = {
    [localKey]: 'Свой баннер',
    [visibilityKey('uv', 'banner')]: '1',
    [visibilityKey('windows', 'vinyl')]: '1',
    [materialOrder('windows')]: 'vinyl,perforated,frosted',
    [materialOrder('wide')]: 'paper,flag,banner,canvas,vinyl,perforated',
  }
  const starts = materialDestinations(content, 'banner')
  assert.deepEqual(starts.map(p => [p.slug, p.selected, p.hidden, p.local]), [
    ['uv',true,true,true], ['wide',true,false,false], ['interior',true,false,false], ['windows',false,false,false],
  ])
  assert.deepEqual(placementChanges(content, 'banner', starts), {})
  const next = starts.map(p => ({...p, selected: p.slug !== 'wide'}))
  const changes = placementChanges(content, 'banner', next)
  assert.ok(!Object.keys(changes).some(key => /print\.(uv|interior)\./.test(key)))
  const data = JSON.parse(JSON.stringify({...content, ...changes}))
  assert.equal(data[localKey], 'Свой баннер')
  assert.ok(!materialIds(data, 'uv').includes('banner'))
  assert.deepEqual(materialIds(data, 'windows', true), ['vinyl','perforated','frosted','banner'])
  assert.deepEqual(materialIds(data, 'windows'), ['perforated','frosted','banner'])
  assert.deepEqual(materialIds(data, 'wide'), ['paper','flag','canvas','vinyl','perforated'])
  assert.deepEqual(materialInventory(data).find(m => m.id === 'banner').uses.map(p => p.slug), ['uv','interior','windows'])
  const toggle = materialDestinations(data, 'banner').map(p => ({...p, hidden: p.slug === 'windows'}))
  assert.deepEqual(placementChanges(data, 'banner', toggle), {
    [visibilityKey('uv', 'banner')]:undefined, [visibilityKey('windows', 'banner')]:'1',
  })
})

test('new uploads can be placed immediately on custom and hidden types, never on deleted ones', () => {
  const id = 'media-bcab12345678'
  const slug = newPrintSlug({}, 'Сублимация')
  const data = {
    [printSamplesKey(slug)]: 'none',
    [printTitleKey(slug)]: 'Сублимация',
    [printStateKey('wide')]: 'hidden',
    [printStateKey('windows')]: 'deleted',
    ['site.print.' + slug + '.blockOrder.hidden']: 'materials',
    [printOrderKey]: slug + ',1,0,2,3',
  }
  const rows = materialDestinations(data)
  assert.deepEqual(rows.map(p => p.slug), [slug, 'wide', 'uv', 'interior'])
  assert.ok(rows[0].blockHidden && rows[1].pageHidden)
  assert.ok(rows.every(p => !p.selected))
  const all = [...rows, {...rows[0],slug:'windows'}].map(p => ({...p,selected:true,hidden:p.slug==='uv'}))
  const changes = placementChanges(data, id, all)
  assert.ok(!Object.keys(changes).some(key => key.includes('.windows.')))
  const photoKey = libraryPrefix + id + '.photo'
  const saved = JSON.parse(JSON.stringify({...data, ...changes, [photoKey]:{object:'textile.jpg',x:50,y:50,alt:''}}))
  assert.deepEqual(materialIds(saved, slug), [id])
  assert.ok(!materialIds(saved, 'uv').includes(id))
  assert.equal(materialIds(saved, 'uv', true).at(-1), id)
  assert.deepEqual(materialInventory(saved).find(m => m.id === id).uses.map(p => p.status),
    ['block-hidden','page-hidden','hidden','visible'])
  const removed = JSON.parse(JSON.stringify({...saved, ...placementChanges(saved, id, rows)}))
  assert.deepEqual(materialInventory(removed).find(m => m.id === id).uses, [])
  assert.equal(removed[photoKey].object,'textile.jpg')
  assert.deepEqual(placementChanges({...saved, [materialDeletedKey(id)]:'1'}, id, rows), {})
})

test('bulk assignment keeps trashed positions and ignores deleted print types on detach', () => {
  const data = {
    [materialOrder('uv')]: 'metal,wood,acrylic',
    [materialDeletedKey('wood')]: '1',
    [printStateKey('wide')]: 'deleted',
  }
  const all = materialDestinations(data, 'flag').map(p => ({...p,selected:true}))
  const applied = {...data, ...placementChanges(data, 'flag', all)}
  delete applied[materialDeletedKey('wood')]
  assert.deepEqual(materialIds(applied, 'uv').slice(0,3), ['metal','wood','acrylic'])
  const clear = materialDestinations(applied, 'flag').map(p => ({...p, selected:false}))
  Object.assign(applied, placementChanges(applied, 'flag', clear))
  assert.deepEqual(materialInventory(applied).find(m => m.id === 'flag').uses.map(p => p.slug), ['wide'])
})

test('an open picker respects catalog detachments without dropping unsaved local edits', () => {
  assert.deepEqual(currentChoices(['flag','wood'], ['flag','vinyl'], ['wood','paper'], materialLibrary({})), ['vinyl','paper'])
})

test('multiple additions share one order and keep earlier hidden positions, old uploads and local overrides', () => {
  const id = 'media-bcab12345678'
  const original = {
    [materialPrefix('uv') + id + '.photo']: {object:'sample.webp',x:10,y:15,alt:''},
    [visibilityKey('windows','vinyl')]:'1',
    [materialOrder('windows')]:'vinyl,frosted,perforated',
    [materialPrefix('uv') + 'metal.title']:'Панель',
  }
  const plan = planMaterialBatch(original, ['metal','acrylic',id,'metal','vinyl','bad'], 'add', ['windows','uv'])
  assert.equal(plan.added, 3)
  assert.equal(plan.removed, 0)
  assert.equal(plan.rows.find(p=>p.slug==='windows').concealed, 1)
  assert.equal(plan.rows.find(p=>p.slug==='uv').local, true)
  const saved = applyMaterialPatch(original, plan.changes)
  assert.deepEqual(materialIds(saved,'windows',true), ['vinyl','frosted','perforated','acrylic','metal',id])
  assert.deepEqual(materialIds(saved,'windows'), ['frosted','perforated','acrylic','metal',id])
  assert.deepEqual(materialIds(saved,'uv'), materialIds(original,'uv'))
  assert.deepEqual(materialIds(saved,'wide'), materialIds(original,'wide'))
  assert.deepEqual(planMaterialBatch(saved,['acrylic','metal',id],'add',['windows']).changes,{})
  const undo = Object.fromEntries(Object.keys(plan.changes).map(k=>[k,original[k]]))
  assert.deepEqual(applyMaterialPatch(saved,undo),original)
})

test('bulk visibility only affects existing placements and leaves order untouched', () => {
  const data = {[visibilityKey('uv','wood')]:'1', [materialOrder('uv')]:'wood,metal,acrylic'}
  const ids = ['wood','metal','canvas']
  const hide = planMaterialBatch(data, ids, 'hide', ['uv','wide'])
  assert.equal(hide.hidden,2)
  assert.deepEqual(hide.changes,{[visibilityKey('uv','metal')]:'1',[visibilityKey('wide','canvas')]:'1'})
  const saved = applyMaterialPatch(data, hide.changes)
  assert.deepEqual(materialIds(saved,'uv',true),materialIds(data,'uv',true))
  assert.ok(!materialIds(saved,'uv').includes('metal'))
  const show = planMaterialBatch(saved, ids, 'show',['uv'])
  assert.equal(show.shown,2)
  const result = applyMaterialPatch(saved, show.changes)
  assert.deepEqual(materialIds(result,'uv').slice(0,3),['wood','metal','acrylic'])
  assert.ok(!materialIds(result,'wide').includes('canvas'))
  assert.ok(!materialIds(result,'uv',true).includes('canvas'))
})

test('replace handles custom and hidden pages, preserves trashed items and ignores empty or unknown targets', () => {
  const slug = 'p-new'
  const data = {
    [printSamplesKey(slug)]:'none',
    [printStateKey('wide')]:'deleted',
    [printStateKey('uv')]:'hidden',
    [materialDeletedKey('wood')]:'1',
    [materialOrder('uv')]:'acrylic,wood,metal,vinyl',
    [visibilityKey('windows','vinyl')]:'1',
  }
  const ids = ['wood','vinyl','metal','acrylic']
  assert.deepEqual(planMaterialBatch(data, ids, 'replace', []).changes,{})
  assert.deepEqual(planMaterialBatch(data, ids, 'replace', ['wide','bad']).changes,{})
  const plan = planMaterialBatch(data, ids, 'replace', [slug, 'windows'])
  assert.equal(plan.added,5)
  assert.equal(plan.removed,4)
  assert.ok(!Object.keys(plan.changes).some(k=>k.includes('.wide.')))
  const result = applyMaterialPatch(data, plan.changes)
  assert.deepEqual(materialIds(result,slug),['acrylic','metal','vinyl'])
  assert.deepEqual(materialIds(result,'windows',true),['frosted','perforated','vinyl','acrylic','metal'])
  assert.ok(!materialIds(result,'windows').includes('vinyl'))
  assert.ok(!materialIds(result,'interior').includes('vinyl'))
  delete result[materialDeletedKey('wood')]
  assert.equal(materialIds(result,'uv')[0],'wood')
})

test('remove only detaches from targeted pages and does not remove any catalog source', () => {
  const before = {[visibilityKey('uv','vinyl')]:'1'}
  const op = planMaterialBatch(before, ['banner','vinyl','flag'], 'remove', ['uv','wide'])
  assert.equal(op.removed,5)
  const saved = applyMaterialPatch(before, op.changes)
  assert.equal(materialLibrary(saved).length,12)
  assert.deepEqual(materialIds(saved,'wide'),['paper','canvas','perforated'])
  assert.deepEqual(materialIds(saved,'interior'),materialIds(before,'interior'))
  assert.ok(!(visibilityKey('uv','vinyl') in saved))
})

test('oversized selection fails before writing any part of the batch', () => {
  const uploads = Array.from({length:210},(_,i)=>'media-'+String(i).padStart(12,'0'))
  const data = Object.fromEntries(uploads.map(id => [libraryPrefix+id+'.photo',{object:'test.webp'}]))
  data[materialDeletedKey(uploads.pop())] = '1'
  const plan = planMaterialBatch(data, uploads, 'add', ['windows','uv'])
  assert.ok(plan.overflow)
  assert.deepEqual(plan.changes,{})
})

test('material search covers descriptions and accepts е instead of ё', () => {
  assert.ok(matchesMaterial(' ПЛЕНКА  блик ', 'Плёнка', 'Матовая, без бликов'))
  assert.ok(matchesMaterial('таблички', 'Пластик', 'Печать табличек'))
  assert.ok(!matchesMaterial('баннер', 'Холст', 'На подрамнике'))
})
test('cookie notice links to policy and handles saved and unavailable storage', () => {
  try {
    global.window = { localStorage: { getItem: () => { throw Error('unavailable') } } }
    const html = renderToStaticMarkup(h(CookieNotice))
    assert.ok(html.includes('href="' + privacyUrl + '"'))
    assert.match(html, />Принимаю<\/button>/)
    global.window.localStorage.getItem = () => 'yes'
    assert.equal(renderToStaticMarkup(h(CookieNotice)), '')
  } finally { delete global.window }
})

test('policy reader and standalone page share the local, editable policy', () => {
  assert.equal(privacyUrl, '/privacy')
  assert.equal(sections.privacy.path, privacyUrl)
  const pages = [false, true].map(compact => renderToStaticMarkup(h(PrivacyPage, { compact })))
  const editable = new Set(pageFields('privacy', {}).map(field => field.key))
  for (const html of pages) {
    assert.equal((html.match(/<section /g) || []).length, 12)
    assert.equal((html.match(/<dd>/g) || []).length, 4)
    assert.doesNotMatch(html, /href="https?:/)
    for (let i = 1; i <= 12; i++) {
      assert.ok(html.includes('href="/privacy#privacy-' + i + '"'))
      assert.ok(html.includes('id="privacy-' + i + '"'))
      assert.ok(editable.has('site.privacy.' + i + '.title'))
    }
  }
  assert.ok(editable.has('site.privacy.6.value.3'))
  assert.ok(editable.has('site.privacy.12.text.2'))
})
