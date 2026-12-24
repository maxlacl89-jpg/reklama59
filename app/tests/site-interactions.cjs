// Run from the repository root with node app/tests/site-interactions.cjs.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const app = path.resolve(__dirname, '..')
const bundle = require('esbuild').buildSync({
  absWorkingDir: app,
  stdin: { resolveDir: app, contents: "export * from './src/lib/company-history';export {moveInOrder} from './src/lib/item-order';export * from './src/lib/work-steps';export * from './src/lib/vacancies';export * from './src/data/crm-forms';export {applyCmsPatch} from './src/lib/site-cms';export * from './src/lib/site-fields'" },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  loader: { '.css': 'empty' }, tsconfig: 'tsconfig.app.json', define: { 'import.meta.env': '{}', 'window.innerHeight': '900' },
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const { workSteps, addWorkStep, setStepState, applyCmsPatch, pageFields, companyVacancies,
  careerVacancies, crmSetting, crmEmbed, parseCrmEmbed } = api.exports

const { addHistoryYear, changeHistoryState, companyHistory, historyOrder, moveInOrder } = api.exports

test('company history · the original IDs, year, description and styles stay together after a drag', () => {
  const title = 'site.content.company.history.5.text'
  const style = 'site.type.company.' + title
  let data = { [historyOrder]: '5,0,1,2,3,4', [title]: 'Шесть регионов', [style]: 'custom' }
  const original = companyHistory(data)
  assert.equal(original.visible[0].year, '2025')
  assert.equal(original.visible.at(-1).year, '2026')
  const insert = addHistoryYear(original, ' 2027 ', ' Новое событие ')
  data = applyCmsPatch(data, insert.patch)
  const list = companyHistory(data)
  const newEntry = list.current.at(-1)
  data[historyOrder] = moveInOrder(list.ids, list.ids.length - 1, 0).join(',')
  const saved = companyHistory(JSON.parse(JSON.stringify(data)))
  assert.deepEqual(saved.visible.slice(0, 2).map(e => [e.year, e.text]), [['2027', 'Новое событие'], ['2025', 'Шесть регионов']])
  assert.equal(data[style], 'custom')
  const matching = pageFields('company', data).filter(f => f.key.startsWith(newEntry.prefix))
  assert.deepEqual(matching.map(f => f.key), [newEntry.prefix + 'year', newEntry.prefix + 'text'])
  assert.ok(!pageFields('career', data).some(f => f.key.startsWith(newEntry.prefix)))
  delete data[historyOrder]
  assert.equal(companyHistory(data).visible.at(-1).id, newEntry.id)
})

test('company history · hidden and removed entries can be restored after reordering the other years', () => {
  const list = companyHistory({})
  assert.ok(addHistoryYear(list, '20xx', 'Описание').error)
  assert.ok(addHistoryYear(list, '2026', 'Повтор').error)
  let data = addHistoryYear(list, '2028', 'Описание 2028').patch
  const last = companyHistory(data).current.at(-1)
  const change = (id, action) => { data = applyCmsPatch(data, changeHistoryState(companyHistory(data), id, action)) }
  change(last.id, 'hide')
  assert.equal(companyHistory(data).visible.length, list.visible.length)
  assert.match(addHistoryYear(companyHistory(data), '2028', '').error, /скрытой/)
  assert.ok(pageFields('company', data).some(f => f.key === last.prefix + 'text' && f.label.includes('скрыто')))
  change('0', 'remove')
  change(last.id, 'remove')
  assert.ok(!pageFields('company', data).some(f => f.key.startsWith(last.prefix) || f.key.startsWith(list.entries[0].prefix)))
  const reduced = companyHistory(data)
  data[historyOrder] = moveInOrder(reduced.current.map(e => e.id), 0, 1, reduced.ids).join(',')
  change('0', 'restore')
  change(last.id, 'restore')
  assert.deepEqual(companyHistory(data).visible.slice(0, 3).map(e => e.id), ['0', '2', '1'])
  assert.equal(companyHistory(data).current.at(-1).hidden, true)
  change(last.id, 'show')
  assert.deepEqual(companyHistory(data).visible.at(-1), last)
  for (const id of companyHistory(data).ids) change(id, 'hide')
  assert.equal(companyHistory(data).visible.length, 0)
  assert.equal(companyHistory(data).current.length, list.current.length + 1)
})

for (const slug of ['prom', 'print', undefined]) {
  const section = slug ? 'direction-' + slug : 'company'
  test(section + ' · add, order, hide and restore preserve old fields and new text', () => {
    const list = workSteps({}, slug)
    assert.ok(list.ids.length > 1)
    const previous = list.steps[0]
    const before = { [list.order]: list.ids.slice().reverse().join(','), [previous.title]: 'Наш первый этап' }
    const patch = addWorkStep(workSteps(before, slug), 'Согласование', 'По образцу')
    assert.ok(patch)
    let draft = applyCmsPatch(before, patch)
    const added = workSteps(draft, slug).steps.at(-1)
    assert.equal(draft[added.title], 'Согласование')
    assert.equal(draft[added.text], 'По образцу')
    assert.equal(workSteps(draft, slug).ids[0], list.ids.at(-1))
    assert.ok(pageFields(section, draft).some(f => f.key === added.title))
    assert.ok(!pageFields('direction-gos', draft).some(f => f.key === added.title))
    if (!slug) assert.ok(pageFields(section, draft).some(f => f.key === added.photo && f.photo))
    draft[list.order] = [added.id, ...list.ids].join(',')
    for (const state of ['hide','remove','show']) {
      draft = applyCmsPatch(draft, setStepState(workSteps(draft, slug), added.id, state))
      const step = workSteps(draft, slug).steps[0]
      assert.equal(step.hidden, state === 'hide')
      assert.equal(step.removed, state === 'remove')
      assert.equal(pageFields(section, draft).some(f => f.key === added.title), state !== 'remove')
    }
    assert.equal(draft[previous.title], 'Наш первый этап')
    assert.equal(draft[added.text], 'По образцу')
    assert.equal(addWorkStep(list, '  ', 'text'), undefined)
  })
}

test('company shows all active HH postings including linked local cards once and uses direct links', () => {
  const jobs = Array.from({length: 8}, (_, index) => ({
    id: String(100 + index), title: 'Вакансия ' + index, text: 'Пермь ' + index, archived: index === 1,
  }))
  const local = [{ title: 'Старая подпись', text: 'Старый текст', applyUrl: 'https://perm.hh.ru/vacancy/100' },
    { title: 'Ручная вакансия', text: '', applyUrl: '' }]
  const data = { 'site.content.career.items.h102.hidden': '1', 'site.career.exclude.103': '1' }
  const visible = companyVacancies(data, local, jobs)
  assert.equal(visible.length, 5)
  assert.deepEqual(visible.map(i => i.hhId), careerVacancies(data, local, jobs).filter(v => v.visible && v.synced).map(v => v.hhId))
  for (const v of visible) assert.equal(v.href, 'https://perm.hh.ru/vacancy/' + v.hhId)
  assert.equal(visible.find(v => v.hhId === '100').text, 'Пермь 0')
  assert.deepEqual(companyVacancies(data, local, []), [])
  assert.equal(companyVacancies({ ...data, 'site.content.company.vacancies.0.title': 'Редакция' }, local, jobs)
    .find(v => v.hhId === '100').title, 'Редакция')
})

test('all eight CRM integrations still resolve the configured inline form', () => {
  for (const [scope, id] of Object.entries({prom:121, retail:127, gos:125, smb:207, transport:13, zastroy:209, razmesh:9, excursions:119})) {
    const form = crmSetting({}, scope).current
    assert.equal(form[0], id)
    assert.deepEqual(parseCrmEmbed(crmEmbed(form)).code, form)
  }
})
