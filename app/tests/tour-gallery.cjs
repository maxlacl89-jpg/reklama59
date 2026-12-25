const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const bundle = require('esbuild').buildSync({
  absWorkingDir: path.resolve(__dirname, '..'),
  stdin: {
    resolveDir: path.resolve(__dirname, '../src'),
    contents: [
      "export { tourGalleryData, tourSelectionOrder, tourMediaGroups, removeTourMedia, editorField, fieldValue, pageFields } from './lib/site-fields'",
      "export { tourList, tourKeysToRemove } from './lib/tours'",
      "export { applyCmsPatch } from './lib/site-cms'",
    ].join('\n'),
  },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  tsconfig: 'tsconfig.app.json', define: { 'import.meta.env': '{}' },
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const { tourGalleryData, removeTourMedia, editorField, fieldValue, pageFields, tourList, tourKeysToRemove, applyCmsPatch } = api.exports
const { tourSelectionOrder, tourMediaGroups } = api.exports
const image = { object: 'still.webp', alt: 'Цех', x: 25, y: 55 }
const video = { ...image, object: 'clip.webm' }
const saved = data => JSON.parse(JSON.stringify(data))
const galleryFields = (section, data) => pageFields(section, data).filter(f => /\.gallery\.\d+$/.test(f.key))

const ids = data => tourGalleryData(data).items.map(item => item.id)
const orderKey = 'site.excursions.galleryOrder'
const sharedKey = 'site.tour.print.gallery.4'
const fixture = { [sharedKey]: image, [sharedKey + '.video']: video, [orderKey]: '1,print:4,2,0' }

test('sharing references the original clip and poster and preserves the mixed overview order', () => {
  const gallery = tourGalleryData(saved(fixture))
  assert.deepEqual(ids(fixture), ['1','print:4','2','0'])
  assert.equal(gallery.nextIndex, 3)
  assert.equal(gallery.items[1].key, sharedKey)
  assert.equal(galleryFields('excursions', fixture)[1].videoKey, sharedKey + '.video')
  const next = tourSelectionOrder(gallery, new Set(['print:4','production:2']))
  assert.equal(next, '1,print:4,2,0,production:2')
  const added = saved({ ...fixture, [orderKey]: next })
  assert.deepEqual(ids(added), next.split(','))
  assert.equal(Object.keys(added).length, Object.keys(fixture).length)
  const removed = applyCmsPatch(added, removeTourMedia(tourGalleryData(added), 1))
  assert.deepEqual(ids(removed), ['print:4','2','0','production:2'])
  const clear = tourSelectionOrder(tourGalleryData(removed), new Set())
  assert.equal(clear, '2,0')
  assert.deepEqual(removed[sharedKey + '.video'], video)
  assert.equal(tourGalleryData({ ...removed, [orderKey]: clear }, tourList(removed)[1]).indices.includes(4), true)
})

test('hiding, restoring, sorting and removing sources does not disturb overview uploads', () => {
  for (const [part, value] of [['hidden','1'], ['blockOrder.hidden','gallery'], ['blockOrder.removed','gallery'], ['title','']]) {
    const key = 'site.tour.print.' + part
    const hidden = { ...fixture, [key]: value }
    assert.deepEqual(ids(hidden), ['1','2','0'])
    assert.deepEqual(tourGalleryData(hidden).allIds, ['1','print:4','2','0'])
    assert.deepEqual(ids(applyCmsPatch(hidden, { [key]: undefined })), ids(fixture))
  }
  const reordered = { ...fixture, 'site.tour.print.galleryOrder': '4,0,1,2' }
  assert.equal(tourMediaGroups(reordered).find(t => t.slug === 'print').items[0].id, 'print:4')
  assert.deepEqual(ids(reordered), ids(fixture))
  const removed = applyCmsPatch(fixture, removeTourMedia(tourGalleryData(fixture, tourList(fixture)[1]), 4))
  assert.deepEqual(ids(removed), ['1','2','0'])
  assert.deepEqual(ids({ ...fixture, 'site.excursions.order': 'design' }), ['1','2','0'])
})

test('identical images, videos and project selections appear once and refresh after a replacement', () => {
  const data = {
    ...fixture,
    'site.tour.production.gallery.4.video': video,
    'site.tour.print.gallery.5': { ...image, object: undefined, projectPhoto: 'site.project.goodlife.images.0' },
    'site.tour.production.gallery.5': { ...image, object: undefined, projectPhoto: 'site.project.goodlife.images.0' },
    [orderKey]: 'print:4,0,1,2,production:0,production:4,print:5,production:5,print:5,bad:3,print:404',
  }
  assert.deepEqual(ids(data), ['print:4','0','1','2','print:5'])
  const changed = applyCmsPatch(data, { [sharedKey + '.video']: undefined })
  assert.deepEqual(ids(changed), ['print:4','0','1','2','production:4','print:5'])
  assert.equal(tourGalleryData(changed).items[0].key, sharedKey)
})

test('custom excursions and original full-key sorting work with an otherwise empty overview', () => {
  const data = {
    'site.excursions.order': 'tour-test',
    'site.tour.tour-test.title': 'Дополнительная программа',
    'site.tour.tour-test.gallery.3': image,
    [orderKey]: 'site.excursions.gallery.2,site.excursions.gallery.1',
  }
  const selection = tourSelectionOrder(tourGalleryData(data), new Set(['tour-test:3']))
  assert.equal(selection, '2,1,0,tour-test:3')
  let changed = { ...data, [orderKey]: selection }
  for (const i of [1,2,0]) changed = applyCmsPatch(changed, removeTourMedia(tourGalleryData(changed), i))
  assert.deepEqual(ids(changed), ['tour-test:3'])
  assert.deepEqual(ids({ ...changed, [orderKey]: '' }), [])
})

test('existing galleries preserve full-key order, default photos and uploaded replacements', () => {
  for (const tour of [undefined, ...tourList({})]) {
    const { galleryPrefix: prefix, galleryOrderKey: order } = tourGalleryData({}, tour)
    const content = { [order]: [2, 1, 2, 90].map(i => prefix + i).join(','), [prefix + 1]: image }
    const snapshot = { content, urls: { 'still.webp': '/uploaded.webp' } }
    assert.deepEqual(tourGalleryData(content, tour).indices, [2, 1, 0])
    assert.match(fieldValue(snapshot, prefix + 2), /^\//)
    assert.equal(fieldValue(snapshot, prefix + 1).split('#')[0], '/uploaded.webp')
    assert.equal(editorField(prefix + 3).videoKey, prefix + '3.video')
    const section = tour ? 'tour-' + tour.slug : 'excursions'
    assert.deepEqual(galleryFields(section, content).map(f => f.key), [2, 1, 0].map(i => prefix + i))
  }
})

test('mixed uploads, project media, reordering and deletion are scoped to one gallery', () => {
  const [tour, other] = tourList({})
  const { galleryPrefix: prefix, galleryOrderKey: order } = tourGalleryData({}, tour)
  const data = saved({
    [prefix + 3]: image, [prefix + '3.video']: video,
    [prefix + 4]: { ...image, object: undefined, projectPhoto: 'site.project.goodlife.images.0' },
    [prefix + '5.video']: video, [order]: '4,3,0,2,1,4,99',
    'site.excursions.gallery.3': image, 'site.excursions.gallery.3.video': video,
    'site.excursions.galleryOrder': '3,1,2,0',
  })
  const gallery = tourGalleryData(data, tour)
  assert.deepEqual(gallery.indices, [4, 3, 0, 2, 1, 5])
  const changed = saved(applyCmsPatch(data, removeTourMedia(gallery, 3)))
  assert.equal(changed[prefix + '3.video'], undefined)
  assert.equal(changed[prefix + 3], '')
  assert.deepEqual(tourGalleryData(changed, tour).indices, [4, 0, 2, 1, 5])
  assert.deepEqual(tourGalleryData(changed, other).indices, [0, 1, 2])
  assert.deepEqual(tourGalleryData(changed).indices, [3, 1, 2, 0])
  assert.deepEqual(changed['site.excursions.gallery.3.video'], video)
  assert.deepEqual(galleryFields('tour-' + tour.slug, changed).map(f => f.key), [4, 0, 2, 1, 5].map(i => prefix + i))
})

test('empty galleries stay empty after publication and accept new media, including on custom tours', () => {
  const slug = 'tour-custom'
  const initial = { 'site.excursions.order': slug, 'site.tour.tour-custom.title': 'Новая' }
  const [custom] = tourList(initial)
  for (const tour of [undefined, custom]) {
    const { galleryPrefix: prefix } = tourGalleryData(initial, tour)
    let data = { ...initial, [prefix + 3]: image, [prefix + '3.video']: video }
    for (const i of [1, 3, 0, 2]) data = saved(applyCmsPatch(data, removeTourMedia(tourGalleryData(data, tour), i)))
    assert.deepEqual(tourGalleryData(data, tour).indices, [])
    assert.equal(tourGalleryData(data, tour).nextIndex, 4)
    const section = tour ? 'tour-' + slug : 'excursions'
    assert.deepEqual(galleryFields(section, data), [])
    data[prefix + 4] = image
    data[prefix + '4.video'] = video
    assert.deepEqual(tourGalleryData(saved(data), tour).indices, [4])
    assert.equal(galleryFields(section, data)[0].videoKey, prefix + '4.video')
    assert.equal(tourKeysToRemove(data, slug).includes(prefix + '4.video'), !!tour)
  }
})
