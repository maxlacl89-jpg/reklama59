const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const bundle = require('esbuild').buildSync({
  absWorkingDir: path.resolve(__dirname, '..'),
  stdin: {
    resolveDir: path.resolve(__dirname, '../src'),
    contents: [
      "export * from './lib/tours'",
      "export { moveInOrder } from './lib/item-order'",
      "export { pageFields, fieldValue, editorField } from './lib/site-fields'",
      "export { applyCmsPatch } from './lib/site-cms'",
    ].join('\n'),
  },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  tsconfig: 'tsconfig.app.json', define: { 'import.meta.env': '{}' },
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const { speakerCatalog, speakerOverview, speakerAssignments, removeSpeaker, overviewKey, speakerOrder,
  visibleSpeakers, speakerVisibilityPatch, speakerHidden, moveInOrder,
  speakerPrefix, tourList, pageFields, editorField, fieldValue, applyCmsPatch } = api.exports

const id = 'sp-0123456789ab'
const prefix = speakerPrefix(id)
const common = Object.fromEntries(tourList({}).map(t => [t.key + 'speakers', 'technician']))
const assignments = (c, slug) => tourList(c).find(t => t.slug === slug).speakers

test('one host across five programmes is shown once, distinct from the full catalog', () => {
  const content = { ...common, [speakerOrder]: 'designer,technician,manager' }
  assert.equal(speakerCatalog(content).ids.length, 4)
  assert.deepEqual(speakerOverview(content).ids, ['technician'])
  assert.equal(speakerOverview(content).visible.length, 5)
  content['site.tour.print.speakers'] = 'designer,designer,unknown'
  assert.deepEqual(speakerOverview(content).ids, ['designer', 'technician'])
  for (const [k,v] of [['hidden', '1'], ['blockOrder.hidden', 'speakers'], ['blockOrder.removed', 'speakers'], ['title', '']]) {
    assert.deepEqual(speakerOverview({ ...content, ['site.tour.print.' + k]: v }).ids, ['technician'])
  }
})

test('a manual selection, including an explicit empty one, does not alter any programme', () => {
  for (const selection of ['manager,designer', '']) {
    const data = { ...common, [overviewKey]: selection }
    assert.equal(speakerOverview(data).automatic, false)
    assert.equal(speakerOverview(data).ids.join(','), selection)
    assert.deepEqual(tourList(data), tourList(common))
    assert.deepEqual(speakerOverview(applyCmsPatch(data, { [overviewKey]: undefined })).ids, ['technician'])
  }
})

test('hiding the only host affects every programme and both overview modes without changing assignments', () => {
  for (const data of [common, { ...common, [overviewKey]: 'technician' }]) {
    const hidden = JSON.parse(JSON.stringify(applyCmsPatch(data, speakerVisibilityPatch('technician', true))))
    assert.ok(speakerHidden(hidden, 'technician'))
    assert.ok(speakerCatalog(hidden).ids.includes('technician'))
    assert.deepEqual(speakerOverview(hidden), speakerOverview(data))
    assert.deepEqual(visibleSpeakers(hidden, speakerOverview(hidden).ids), [])
    for (const tour of tourList(hidden)) {
      assert.deepEqual(tour.speakers, ['technician'])
      assert.deepEqual(visibleSpeakers(hidden, tour.speakers), [])
    }
    const restored = applyCmsPatch(hidden, speakerVisibilityPatch('technician', false))
    assert.deepEqual(restored, data)
    assert.deepEqual(visibleSpeakers(restored, speakerOverview(restored).ids), ['technician'])
  }
})

test('a hidden custom host keeps their position and portrait while other hosts are reordered', () => {
  const order = ['designer', id, 'technician']
  const data = { ...common, ...speakerAssignments(common, id, new Set(['print']), true),
    [prefix + 'photo']: { object: 'avatar.webp', alt: '', x: 45, y: 30 },
    [overviewKey]: order.join(','), 'site.tour.print.speakers': order.join(',') }
  const hidden = applyCmsPatch(data, speakerVisibilityPatch(id, true))
  const reorder = ids => moveInOrder(visibleSpeakers(hidden, ids), 1, 0, ids).join(',')
  const edited = { ...hidden, [speakerOrder]: reorder(speakerOverview(hidden).ids),
    'site.tour.print.speakers': reorder(assignments(hidden, 'print')) }
  assert.deepEqual(visibleSpeakers(edited, speakerOverview(edited).ids), ['technician', 'designer'])
  assert.deepEqual(visibleSpeakers(edited, assignments(edited, 'print')), ['technician', 'designer'])
  const restored = applyCmsPatch(edited, speakerVisibilityPatch(id, false))
  assert.deepEqual(visibleSpeakers(restored, speakerOverview(restored).ids), order.slice().reverse())
  assert.deepEqual(visibleSpeakers(restored, assignments(restored, 'print')), order.slice().reverse())
  assert.deepEqual(restored[prefix + 'photo'], data[prefix + 'photo'])
})

test('a new profile and uploaded portrait survive publication and programme changes', () => {
  const draft = { ...common, ...speakerAssignments(common, id, new Set(['print','design']), true),
    [prefix + 'name']: 'Тестовый спикер', [prefix + 'photo']: { object: 'avatar.webp', alt: '', x: 45, y: 30 } }
  const data = JSON.parse(JSON.stringify(draft))
  assert.equal(speakerOverview(data).automatic, true)
  assert.deepEqual(speakerOverview(data).ids, ['technician', id])
  assert.deepEqual(assignments(data, 'print'), ['technician', id])
  assert.deepEqual(assignments(data, 'design'), ['technician', id])
  assert.deepEqual(assignments(data, 'production'), ['technician'])
  assert.equal(editorField(prefix + 'photo').photo, true)
  for (const section of ['excursions','tour-print']) {
    const fields = pageFields(section, data).filter(f => f.key.startsWith(prefix))
    assert.equal(fields.length, 4)
    assert.ok(fields.every(f => f.label.includes('Тестовый спикер')))
  }
  assert.equal(fieldValue({ content: data, urls: { 'avatar.webp': '/pic.webp' } }, prefix + 'photo').split('#')[0], '/pic.webp')
  const next = applyCmsPatch(data, speakerAssignments(data, id, new Set(['signs']), false))
  assert.deepEqual(assignments(next, 'print'), ['technician'])
  assert.deepEqual(assignments(next, 'signs'), ['technician', id])
  assert.deepEqual(speakerOverview(next).ids, ['technician'])
  assert.equal(speakerOverview(next).automatic, false)
})

test('removing and restoring built-in and custom profiles does not resurrect assignments', () => {
  let content = { ...speakerAssignments({}, id, new Set(['print']), true), [prefix + 'name']: 'Гость', [overviewKey]: 'manager,' + id }
  for (const speaker of [id, 'manager']) {
    content = applyCmsPatch(content, removeSpeaker(content, speaker, true))
    assert.ok(!speakerCatalog(content).ids.includes(speaker))
    assert.ok(!pageFields('excursions', content).some(f => f.key.startsWith(speakerPrefix(speaker))))
    content = applyCmsPatch(content, removeSpeaker(content, speaker, false))
    assert.ok(speakerCatalog(content).ids.includes(speaker))
    assert.ok(!speakerOverview(content).ids.includes(speaker))
    assert.ok(tourList(content).every(t => !t.speakers.includes(speaker)))
  }
  assert.equal(content[prefix + 'name'], 'Гость')
})
