// Run from the repository root with node app/tests/project-previews.cjs.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { createElement: h } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { MemoryRouter } = require('react-router')

const bundle = require('esbuild').buildSync({
  absWorkingDir: path.resolve(__dirname, '..'),
  stdin: {
    resolveDir: path.resolve(__dirname, '../src'),
    contents: [
      'data/content', 'data/studio', 'lib/site-cms', 'lib/site-fields', 'lib/project-slider',
      'lib/project-placements', 'lib/project-media', 'lib/studio-gallery', 'lib/tours', 'lib/project-catalog', 'lib/item-order',
      'components/site/InlineField', 'components/site/ProjectCarousel', 'components/site/StudioGalleryEditor',
      'components/site/ProjectSliderEditor', 'components/site/ProjectTags', 'lib/project-tags', 'lib/gallery-rows',
    ].map(module => "export * from './" + module + "'").join('\n'),
  },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  loader: { '.css': 'empty' }, tsconfig: 'tsconfig.app.json', define: { 'import.meta.env': '{}', 'window.innerHeight': '900' },
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const {
  PROJECTS, InlineEditing, PublishedSite, ProjectCarousel, ProjectSliderEditor, StudioGalleryEditor, studioServices,
  directionSliders, sliderItems, sliderOrderKey, sliderHeights, sliderHeightStyle, studioGallery, studioWorkKey, studioOrderKey,
  fieldValue, placementVideo, projectCase, projectGallery, pageFields, galleryCover, tourList,
  heroPhotoKey, orderedHero, homeDirections, homeDirectionPhoto, projectClips,
} = api.exports

const frame = { x: 50, y: 50, alt: '' }
const { ProjectTags, projectTags, addProjectTag, setProjectTagRemoved, editorField, galleryLayout, DIRECTIONS } = api.exports
const { galleryRows, gallerySpacing, setGalleryMode, setGalleryRow } = api.exports

test('gallery gaps are independent per project, survive layout changes and can be reset separately', () => {
  const data = projectCase(PROJECTS.find(p => p.slug === 'sibur'))
  const prefix = data.galleryPrefix
  const { row, column } = gallerySpacing({}, prefix)
  assert.equal(row.value, undefined)
  assert.equal(column.value, undefined)
  const items = projectGallery(data, {}).indices.map(id => ({ key: prefix + id, portrait: true }))
  const saved = applyCmsPatch({}, { [row.key]: '0', [column.key]: '32' })
  const changed = published(applyCmsPatch(saved, setGalleryMode(galleryRows(saved, prefix, items), 'two')))
  assert.equal(gallerySpacing(changed, prefix).row.value, 0)
  assert.equal(gallerySpacing(changed, prefix).column.value, 32)
  assert.deepEqual(gallerySpacing(changed, 'site.project.other.images.'), gallerySpacing({}, 'site.project.other.images.'))
  assert.deepEqual(projectGallery(data, changed), projectGallery(data, {}))
  const reset = applyCmsPatch(changed, { [column.key]: undefined })
  assert.equal(gallerySpacing(reset, prefix).row.value, 0)
  assert.equal(gallerySpacing(reset, prefix).column.value, undefined)
  assert.equal(galleryRows(reset, prefix, items).preset, 'two')
})

test('gallery gaps reject invalid CMS content and bound excessive pixel values', () => {
  const prefix = 'site.project.p-123456789abc.images.'
  const { row, column } = gallerySpacing({}, prefix)
  for (const raw of ['', ' ', '-2', '1rem', 'NaN', '0; color:red', frame]) {
    assert.equal(gallerySpacing({ [column.key]: raw }, prefix).column.value, undefined)
  }
  const large = gallerySpacing({ [row.key]: '9999', [column.key]: '9999' }, prefix)
  assert.equal(large.row.value, row.max)
  assert.equal(large.column.value, column.max)
})

test('gallery presets only affect the current project, leave an odd last item full and reset to automatic', () => {
  const project = PROJECTS.find(p => p.slug === 'sibur')
  const data = projectCase(project)
  const items = projectGallery(data, {}).indices.map(id => ({key:data.galleryPrefix + id, portrait:true}))
  let content = { 'site.project.other.images.layout': 'one' }
  const read = () => galleryRows(content, data.galleryPrefix, items)
  const choose = choice => { content = JSON.parse(JSON.stringify(applyCmsPatch(content, setGalleryMode(read(), choice)))) }
  const layout = () => read().rows.map(row => row.layout)
  assert.deepEqual(layout(), ['portrait','single'])
  choose('one')
  assert.deepEqual(layout(), ['full','full','full'])
  choose('two')
  assert.deepEqual(layout(), ['paired','full'])
  assert.deepEqual(projectGallery(data, content), projectGallery(data, {}))
  content = applyCmsPatch(content, setGalleryRow(read(), 1, 'two'))
  assert.deepEqual(layout(), ['full','paired'])
  choose('auto')
  assert.deepEqual(layout(), ['portrait','single'])
  assert.deepEqual(content, { 'site.project.other.images.layout': 'one' })
})

test('changing the first landscape row does not shift later automatic pairs', () => {
  const prefix = 'site.project.test.images.'
  const items = Array.from({length:6}, (_, i) => ({key:prefix + i, portrait:false}))
  let content = {}
  const read = () => galleryRows(content, prefix, items)
  content = applyCmsPatch(content, setGalleryRow(read(), 0, 'one'))
  assert.deepEqual(read().rows.map(row => row.layout), ['full','half','wide','half'])
  content = applyCmsPatch(content, setGalleryRow(read(), 0, 'two'))
  assert.deepEqual(read().rows.map(row => row.layout), ['paired','full','wide','half'])
})

test('mixed gallery rows follow media IDs when changing the order, adding video or removing a photo', () => {
  const prefix = 'site.project.p-123456789abc.images.'
  const items = [3,0,9,7].map((id,i)=>({key:prefix + id, portrait:i%2===0}))
  let content = {[prefix+'9.video']:video}
  const read = () => galleryRows(content, prefix, items)
  const change = (i,mode) => { content = applyCmsPatch(content, setGalleryRow(read(), i, mode)) }
  change(0,'two')
  change(1,'two')
  assert.deepEqual(read().rows.map(row=>row.size),[2,2])
  change(0,'one')
  assert.deepEqual(read().rows.map(row=>row.layout),['full','full','paired'])
  items.reverse()
  assert.deepEqual(read().rows.map(row=>row.layout),['paired','full','full'])
  items.shift()
  assert.deepEqual(read().rows.map(row=>row.layout),['full','full','full'])
  change(1,'two')
  assert.deepEqual(read().rows.map(row=>row.layout),['full','paired'])
  assert.equal(content[prefix+'9.video'],video)
})

test('direction headings are independent even with a published shared title', () => {
  const content = { 'site.directions.offer': 'Старый общий текст', 'site.direction.prom.offer': 'Для завода' }
  const titles = DIRECTIONS.filter(d => d.guide).map(({slug}) => {
    const key = 'site.direction.' + slug + (slug === 'print' ? '.types' : '.offer')
    const fields = pageFields('direction-' + slug, content)
    assert.ok(fields.some(item => item.key === key))
    assert.equal(fields.filter(f => /\.step\.\d+\.title$/.test(f.key)).length, 5)
    const title = fieldValue({content, urls:{}}, key)
    assert.ok(title && title !== content['site.directions.offer'])
    assert.equal(title === 'Для завода', slug === 'prom')
    return title
  })
  assert.equal(new Set(titles).size, 9)
})

test('mixed project galleries pair consecutive portraits without reordering or cropping them', () => {
  assert.deepEqual(galleryLayout([]), [])
  assert.deepEqual(galleryLayout([false, false, false, false, false]), ['wide','half','half','wide','wide'])
  assert.deepEqual(galleryLayout([true, true, true, false, true]), ['portrait','portrait','single','wide','single'])
  assert.deepEqual(galleryLayout([false, true, true, false, false, false]), ['wide','portrait','portrait','wide','half','half'])
})

for (const slug of ['aviateh', 'p-123456789abc']) {
  test(slug + ' · project work tags can be added, moved, removed down to zero, and restored', () => {
    let content = {
      'site.project.aviateh.tags.1': 'УБРАТЬ',
      'site.project.aviateh.tagOrder': '2,0,1',
      'site.project.p-123456789abc.kind': 'case',
    }
    const project = projectBySlug(content, slug)
    const list = () => projectTags(project, content)
    function update(patch) { content = JSON.parse(JSON.stringify(applyCmsPatch(content, patch))) }
    const view = active => renderToStaticMarkup(h(PublishedSite.Provider, { value: {content, urls:{}} },
      h(InlineEditing.Provider, { value: {active, busy:false} }, h(ProjectTags, {project}))))
    assert.doesNotMatch(view(false), /УБРАТЬ/)
    if (slug === 'aviateh') {
      assert.deepEqual(list().items.filter(t=>!t.removed).map(t=>t.id), ['2','0'])
      update(setProjectTagRemoved(list().items.find(t=>t.marked), false))
      assert.match(view(false), /Стелла/)
    }
    assert.ok(addProjectTag(list(), '  ').error)
    update(addProjectTag(list(), '  Печать на стекле ').patch)
    assert.ok(addProjectTag(list(), 'печать на стекле').error)
    const tag = list().items.at(-1)
    assert.equal(editorField(tag.key).section, 'project-' + slug)
    update({ [list().order]: moveInOrder(list().allIds, list().allIds.length-1, 0).join(',') })
    assert.equal(list().items[0].key, tag.key)
    assert.match(view(false), /Печать на стекле/)
    assert.ok(pageFields('project-' + slug,content).some(f=>f.key===tag.key))
    for (const item of list().items) update(setProjectTagRemoved(item, true))
    assert.equal(view(false), '')
    assert.match(view(true), /Добавить вид работ/)
    assert.ok(!pageFields('project-' + slug,content).some(f=>f.key.startsWith(list().prefix)))
    update(setProjectTagRemoved(tag, false))
    assert.match(view(false), /Печать на стекле/)
  })
}
const photo = { ...frame, projectPhoto: 'site.project.bereg.images.0' }
const video = { ...frame, object: 'sample.mp4' }
const urls = { 'sample.mp4': '/sample.mp4' }
const published = data => JSON.parse(JSON.stringify(data))
const src = (content, key, fallback) => fieldValue({ content, urls }, key, fallback).split('#')[0]

function render(content, active, element) {
  return renderToStaticMarkup(h(MemoryRouter, null,
    h(PublishedSite.Provider, { value: { content, annotate: active, urls } },
      h(InlineEditing.Provider, { value: { active } }, element))))
}

const sliders = [
  ['home', 'home'], ['company', 'company'], ...directionSliders,
  ...studioServices.map(service => ['studio-' + service.slug, service]),
]

test('carousel heights are local to each page and device, survive reordering and reset independently', () => {
  const keys = new Set()
  for (const [section, slider] of sliders) {
    const items = sliderItems(slider, {})
    if (slider === 'home') assert.match(render({}, true, h(ProjectSliderEditor, { slider, items })), /project-slider-height/)
    const { desktop, mobile } = sliderHeights(slider, {})
    assert.equal(desktop.value, undefined)
    assert.equal(mobile.value, undefined)
    keys.add(desktop.key)
    keys.add(mobile.key)
    const order = sliderOrderKey(slider)
    const data = published({ [desktop.key]: '510', [mobile.key]: '336', [order]: 'orbita,sibur' })
    const slides = sliderItems(slider, data).map(item => ({ ...item, link: '/projects/' + item.project.slug }))
    const carousel = slider === 'home' ? null : h(ProjectCarousel, { slider, slides, label: section })
    for (const active of [true, false]) {
      const html = render(data, active, carousel ?? h('section', { style: sliderHeightStyle(sliderHeights(slider, data)) },
        active && h(ProjectSliderEditor, { slider, items: slides })))
      assert.match(html, /--carousel-height:510px/)
      assert.match(html, /--carousel-mobile-height:336px/)
      assert.equal(html.includes('id="project-slider-height"'), active)
    }
    const reset = applyCmsPatch(data, { [desktop.key]: undefined, [order]: 'sibur,orbita' })
    assert.equal(sliderHeights(slider, reset).desktop.value, undefined)
    assert.equal(sliderHeights(slider, reset).mobile.value, 336)
    if (carousel) assert.doesNotMatch(render(reset, false, carousel), /--carousel-height:/)
    else assert.equal(sliderHeightStyle(sliderHeights(slider, reset))['--carousel-height'], undefined)
  }
  assert.equal(keys.size, 34)
})

test('carousel height accepts only bounded pixel values and ignores malformed settings', () => {
  const { desktop, mobile } = sliderHeights('company', {})
  const read = value => sliderHeights('company', { [desktop.key]: value, [mobile.key]: value })
  for (const raw of ['', ' ', 'auto', '-10', '300px', '50%', '300; color:red', photo]) {
    assert.deepEqual(read(raw), sliderHeights('company', {}))
  }
  assert.equal(read('1').desktop.value, desktop.min)
  assert.equal(read('0').mobile.value, mobile.min)
  assert.equal(read('9999').desktop.value, desktop.max)
  assert.equal(read('9999').mobile.value, mobile.max)
})

for (const [section, slider] of sliders) {
  test(section + ' slider resolves the same media in the editor and public snapshot', () => {
    const order = sliderOrderKey(slider)
    const draft = { [order]: 'orbita,sibur' }
    const [item] = sliderItems(slider, draft)
    function check(expected) {
      const field = pageFields(section, draft).find(f => f.key === item.photoKey)
      assert.equal(field.videoKey, item.videoKey)
      assert.equal(src(draft, field.key, field.value), src(draft, item.photoKey))
      const clip = placementVideo(draft, item.photoKey, item.videoKey)
      assert.equal(clip?.motion ? 'data-variant="' + clip.motion + '"' : urls[clip?.object] || src(draft, item.photoKey), expected)
      for (const active of [true, false]) {
        const content = active ? draft : published(draft)
        const slides = sliderItems(slider, content).map(s => ({ ...s, link: '/projects/' + s.project.slug }))
        if (slider === 'home') {
          const first = slides[0]
          assert.deepEqual(placementVideo(content, first.photoKey, first.videoKey), clip)
          assert.equal(src(content, first.photoKey), src(draft, item.photoKey))
          if (active) {
            const editor = render(content, true, h(ProjectSliderEditor, { slider, items: slides }))
            assert.ok(editor.split('class="slider-thumb"')[1].split('</button>')[0].includes(expected))
          }
          continue
        }
        const html = render(content, active, h(ProjectCarousel, { slider, slides, label: section }))
        const preview = html.split('class="company-gallery"').at(-1)
        assert.ok(preview.includes(expected), section + ' visible media')
        if (active) assert.ok(html.split('class="slider-thumb"')[1].split('</button>')[0].includes(expected))
        else assert.ok(preview.includes('href="/projects/orbita"'))
        if (expected.includes('bereg')) assert.doesNotMatch(html, /data-variant=|<video/)
      }
    }
    check('data-variant="orbit"')
    draft['site.content.projects.orbita.cover.video'] = video
    check('/sample.mp4')
    draft[item.videoKey] = { ...frame, motion: 'pulse' }
    check('data-variant="pulse"')
    delete draft[item.videoKey]
    draft[item.photoKey] = photo
    check('/projects/bereg/2.jpg')
    draft[order] = 'bereg,sibur'
    const replacement = sliderItems(slider, published(draft))[0]
    assert.equal(replacement.project.slug, 'bereg')
    assert.equal(placementVideo(draft, replacement.photoKey, replacement.videoKey), undefined)
    assert.equal(src(draft, replacement.photoKey), '/projects/bereg/1.jpg')
  })
}

const custom = 'p-12345abcde09'
const prefix = 'site.content.projects.' + custom + '.'
const dynamic = {
  ['site.project.' + custom + '.kind']: 'case',
  [prefix + 'title']: 'Пример студии',
  [prefix + 'category']: 'Навигация',
  [prefix + 'text']: 'Описание',
  [prefix + 'client']: 'Заказчик',
  [prefix + 'cover']: { ...frame, object: 'cover.webp' },
  [prefix + 'cover.video']: video,
  ['site.project.' + custom + '.images.0']: { ...frame, object: 'photo.webp' },
  ['site.project.' + custom + '.images.1']: { ...frame, object: 'poster.webp' },
  ['site.project.' + custom + '.images.1.video']: { ...frame, object: 'movie.webm' },
  ['site.project.' + custom + '.images.order']: '1,0',
  'site.projects.order': custom + ',sibur',
  [studioOrderKey]: 'project-' + custom + ',project-sibur',
}
const customUrls = { ...urls, 'cover.webp': '/cover.webp', 'photo.webp': '/photo.webp', 'poster.webp': '/poster.webp', 'movie.webm': '/movie.webm' }
const firstFrame = (content, key) => fieldValue({content, urls:customUrls}, key).split('#')[0]

test('a project created in the CMS keeps its stable route, gallery, cover and video sources after publication', () => {
  const { projectCatalog, projectPath, editorSections, contentKey, photoProject, availableGallery, editorField } = api.exports
  for (const data of [dynamic, published(dynamic)]) {
    const project = projectCatalog(data)[0]
    assert.equal(project.slug, custom)
    assert.equal(contentKey(projectPath(project) + '.title'), prefix + 'title')
    assert.equal(editorSections(data)['project-' + custom].path, '/projects/' + custom)
    const details = projectCase(project)
    assert.deepEqual(projectGallery(details, data), { indices: [1, 0], nextIndex: 2 })
    assert.equal(firstFrame(data, details.coverKey), '/cover.webp')
    assert.equal(galleryCover(data, details.galleryPrefix + '1').object, 'movie.webm')
    assert.equal(galleryCover(data, details.galleryPrefix + '0').object, 'photo.webp')
    assert.equal(editorField(details.galleryPrefix + '2').videoKey, details.galleryPrefix + '2.video')
    assert.ok(pageFields('project-' + custom, data).some(f => f.key === details.coverKey && f.videoKey === details.coverKey + '.video'))
    assert.deepEqual(projectClips(data).filter(c => c.project?.slug === custom).map(c => c.video.object), ['sample.mp4', 'movie.webm'])
    assert.equal(availableGallery(data).studioTargets.at(-1).path, '/projects/' + custom)
    assert.equal(studioGallery(data)[0].video.object, 'sample.mp4')
    const destination = heroPhotoKey(orderedHero(data)[0])
    const selected = {...data, [destination]: {...frame, projectPhoto: details.galleryPrefix + '0'}}
    assert.equal(photoProject(selected[destination].projectPhoto, selected).slug, custom)
    assert.equal(firstFrame(selected, destination), '/photo.webp')
    assert.equal(api.exports.heroPlacement(orderedHero(data)[0], selected).project.slug, custom)
  }
  assert.equal(projectCatalog({})[0].slug, PROJECTS[0].slug)
  assert.ok(!projectCatalog({}).some(p => p.slug === custom))
})

test('all sliders offer custom projects and inherit their current text, image and video', () => {
  for (const [section, slider] of sliders) {
    const data = published({...dynamic, [sliderOrderKey(slider)]: custom + ',sibur'})
    const [item] = sliderItems(slider, data)
    assert.equal(item.project.slug, custom, section)
    assert.equal(fieldValue({content: data, urls:customUrls}, item.titleKey), 'Пример студии', section)
    assert.equal(firstFrame(data, item.photoKey), '/cover.webp', section)
    assert.equal(placementVideo(data, item.photoKey, item.videoKey).object, 'sample.mp4', section)
    assert.equal(pageFields(section, data, undefined, [], customUrls).find(f => f.key === item.photoKey).videoKey, item.videoKey)
    if (section.startsWith('studio-')) {
      assert.equal(firstFrame(data, item.prefix + 'link'), '/projects/' + custom)
      assert.equal(firstFrame(data, item.prefix + 'format'), 'Навигация')
      assert.equal(firstFrame(data, item.prefix + 'description'), 'Описание')
    }
    const overridden = { ...data, [item.photoKey]: photo }
    assert.equal(placementVideo(overridden, item.photoKey, item.videoKey), undefined)
    assert.equal(firstFrame(overridden, item.photoKey), '/projects/bereg/2.jpg')
    assert.equal(firstFrame(overridden, prefix + 'cover'), '/cover.webp')
  }
})

test('hiding, trash and restoring preserve files and membership in existing selections', () => {
  const { projectCatalog, projectStateKey, updatedSliderOrder, updatedStudioOrder, availableGallery, editorSections } = api.exports
  for (const state of ['hidden', 'deleted']) {
    const data = published({ ...dynamic, [projectStateKey(custom)]: state, [projectStateKey('may9')]: state })
    assert.ok(!projectCatalog(data).some(p => p.slug === custom || p.slug === 'may9'))
    assert.equal(projectCatalog(data, true)[0].slug, custom)
    assert.equal(!!editorSections(data)['project-' + custom], state === 'hidden')
    data['site.company.slider.' + custom + '.video'] = { ...frame, object: 'alternate.mp4' }
    assert.equal(projectClips(data).some(clip => clip.project?.slug === custom ||
      ['movie.webm', 'alternate.mp4'].includes(clip.video.object)), false)
    assert.equal(availableGallery(data).studioSources.some(s => s.project?.slug === custom), false)
    assert.equal(studioGallery(data).length, 1)
    data[studioOrderKey] = updatedStudioOrder(data, studioGallery(data), ['project-sibur', 'project-ritm'])
    for (const [,slider] of sliders) {
      const key = sliderOrderKey(slider)
      data[key] = 'sibur,' + custom + ',may9,ritm'
      assert.deepEqual(sliderItems(slider, data).map(item => item.project.slug), ['sibur', 'ritm'])
      data[key] = updatedSliderOrder(slider, data, ['ritm','sibur'])
      assert.equal(data[key], 'ritm,' + custom + ',may9,sibur')
    }
    delete data[projectStateKey(custom)]
    const restored = published(data)
    assert.equal(projectCatalog(restored)[0].slug, custom)
    assert.equal(studioGallery(restored)[0].video.object, 'sample.mp4')
    assert.equal(firstFrame(restored, prefix + 'cover'), '/cover.webp')
    assert.equal(sliderItems('home', restored)[1].project.slug, custom)
  }
})

test('Forma, coffee and architecture artwork are selectable as independent project covers and gallery images', () => {
  const { resolveProjectPhoto, photoProject, studioTargets } = api.exports
  const destination = 'site.company.workshopPhoto'
  for (const [slug, cover, detail] of [['forma', 'poster', 'prints'], ['coffee', 'identity', 'mug'], ['architecture', 'wayfinding', 'sign']]) {
    const project = PROJECTS.find(entry => entry.slug === slug)
    assert.ok(project?.concept)
    assert.ok(studioTargets.some(target => target.path === '/projects/' + slug))
    const data = projectCase(project)
    const keys = [data.coverKey, ...projectGallery(data, {}).indices.map(i => data.galleryPrefix + i)]
    assert.equal(keys.length, 2)
    keys.forEach((key, index) => {
      const expected = '/brand/studio/' + [cover, detail][index] + '.jpg'
      assert.ok(require('node:fs').existsSync(path.join(__dirname, '../public', expected)))
      assert.equal(photoProject(key), project)
      assert.equal(resolveProjectPhoto({}, destination, key), key)
      const draft = { [destination]: { ...frame, projectPhoto: key } }
      assert.equal(src(draft, destination), expected)
      assert.equal(src(published(draft), destination), expected)
    })
  }
})

test('every project cover follows edits unless a slide has its own media', () => {
  for (const [section, slider] of sliders) {
    for (const project of PROJECTS) {
      const key = projectCase(project).coverKey
      const data = { [sliderOrderKey(slider)]: project.slug, [key]: { ...frame, object: 'still.jpg' } }
      const [item] = sliderItems(slider, data)
      const snapshot = { content: data, urls: { 'still.jpg': '/still.jpg' } }
      assert.equal(fieldValue(snapshot, item.photoKey).split('#')[0], '/still.jpg', section + project.slug)
      assert.equal(placementVideo(data, item.photoKey, item.videoKey), undefined)
      data[key + '.video'] = video
      assert.equal(placementVideo(data, item.photoKey, item.videoKey).object, video.object)
      data[item.photoKey] = photo
      assert.equal(placementVideo(data, item.photoKey, item.videoKey), undefined)
    }
  }
})

test('studio overrides stay with the selected source, including legacy cards', () => {
  const root = studioWorkKey('project-orbita')
  const draft = {
    [studioOrderKey]: 'project-orbita', [root + 'video']: video, [root + 'title']: 'Custom',
    [root + 'basePath']: '/projects/orbita', [root + 'path']: '/projects/bereg',
  }
  for (const data of [draft, published(draft)]) {
    const works = studioGallery(data)
    const html = render(data, true, h(StudioGalleryEditor, { works }))
    assert.ok(html.includes('/projects/bereg/1.jpg'))
    assert.doesNotMatch(html, /sample.mp4|Custom|data-variant=/)
    assert.equal(works[0].path, '/projects/bereg')
    assert.ok(!projectClips(data).some(clip => clip.video.object === video.object))
  }
  draft[root + 'path'] = '/projects/pulse'
  const [work] = studioGallery(draft)
  assert.equal(placementVideo(draft, work.key + 'photo', work.key + 'video').motion, 'pulse')
  draft[root + 'path'] = '/projects/orbita'
  assert.equal(studioGallery(published(draft))[0].video.object, video.object)
})

test('all project galleries, covers, and excursion gallery fields resolve the selected photo', () => {
  for (const project of PROJECTS) {
    const data = projectCase(project)
    for (const index of projectGallery(data, {}).indices) {
      const key = data.galleryPrefix + index
      const still = key === photo.projectPhoto ? { ...frame, projectPhoto: 'site.content.projects.sibur.cover' } : photo
      const draft = { [key]: still }
      assert.equal(placementVideo(draft, key), undefined)
      assert.equal(src(published(draft), key), src(draft, still.projectPhoto))
      draft[data.coverKey] = galleryCover(draft, key)
      assert.equal(src(published(draft), data.coverKey), src(draft, key))
    }
  }
  for (const section of ['excursions', ...tourList({}).map(tour => 'tour-' + tour.slug)]) {
    const gallery = pageFields(section, {}).filter(f => /\.gallery\.\d+$/.test(f.key))
    assert.ok(gallery.length)
    for (const f of gallery) assert.equal(src(published({ [f.key]: photo }), f.key), '/projects/bereg/2.jpg')
  }
})

test('old home motion cannot obscure a replacement photo', () => {
  const keys = [...orderedHero({}).map(heroPhotoKey), ...homeDirections.map(d => homeDirectionPhoto(d.slug))]
  for (const key of keys) {
    const draft = { [key]: photo, [key + '.video']: { ...frame, motion: 'orbit' } }
    assert.equal(placementVideo(published(draft), key), undefined)
    assert.ok(!projectClips(draft).some(clip => clip.key === key + '.video'))
  }
})

const {
  projectSliders, allSliders, planPlacements, applyCmsPatch, projectDirections, directionChoice, matchesDirection,
  projectBySlug, projectDirectionsKey, projectStateKey, moveInOrder,
} = api.exports

test('bulk editor targets exactly the 17 supported project sliders including all four studio services', () => {
  const groups = projectSliders(dynamic)
  const selectors = allSliders(groups)
  assert.equal(selectors.length, 17)
  assert.deepEqual(new Set(selectors.map(s => s.key)), new Set(sliders.map(([, s]) => sliderOrderKey(s))))
  const edits = Object.fromEntries(selectors.map(s => [s.key, true]))
  const plan = planPlacements(dynamic, ['coffee', custom, custom, 'unknown'], edits)
  const result = published(applyCmsPatch(dynamic, plan.changes))
  assert.deepEqual(plan.projects.map(p => p.slug), [custom, 'coffee'])
  for (const [, slider] of sliders) {
    const expected = [...new Set([...sliderItems(slider, dynamic).map(i => i.project.slug), custom, 'coffee'])]
    assert.deepEqual(sliderItems(slider, result).map(i => i.project.slug), expected)
  }
  assert.equal(result[studioOrderKey], dynamic[studioOrderKey])
  assert.deepEqual(planPlacements(result, [custom, 'coffee'], edits).changes, {})
})

test('partial membership stays unchanged unless explicitly edited, with one write per slider', () => {
  const key = sliderOrderKey('company')
  const ids = ['may9', 'ohara', custom]
  const draft = { ...dynamic, [key]: 'sibur,may9,permperiod,ohara' }
  const plan = planPlacements(draft, ids, {})
  assert.equal(plan.counts.get(key), 2)
  assert.deepEqual(plan.changes, {})
  assert.deepEqual(planPlacements(draft, ids, { [key]: true }).changes, { [key]: draft[key] + ',' + custom })
  assert.deepEqual(planPlacements(draft, ids, { [key]: false }).changes, { [key]: 'sibur,permperiod' })
  const emptied = applyCmsPatch(draft, planPlacements(draft, draft[key].split(','), { [key]: false }).changes)
  assert.equal(emptied[key], '')
  assert.deepEqual(sliderItems('company', published(emptied)), [])
})

test('catalog assignments are independent of slides, captions, covers and other directions', () => {
  const draft = { ...dynamic, 'card.print.title': 'Печать на заказ', 'site.direction.print.blockOrder.hidden': 'projects' }
  const print = projectSliders(draft).directions.find(s => s.slug === 'print')
  assert.equal(print.name, 'Печать на заказ')
  assert.equal(print.hidden, true)
  const membership = (data, slug) => projectDirections(data, projectBySlug(data, slug))
  assert.ok(matchesDirection(membership(draft, custom), 'none'))
  assert.deepEqual(membership(draft, 'forma'), ['design'])
  assert.deepEqual(new Set(membership(draft, 'ohara')), new Set(['retail', 'transport']))
  const ids = [custom, 'ohara']
  const result = planPlacements(draft, ids, {
    [directionChoice('print')]: true, [directionChoice('retail')]: false, [print.key]: true,
  })
  assert.equal(result.added, 4)
  assert.equal(result.removed, 1)
  const data = published(applyCmsPatch(draft, result.changes))
  assert.ok(matchesDirection(membership(data, custom), 'print'))
  assert.deepEqual(new Set(membership(data, 'ohara')), new Set(['transport', 'print']))
  assert.equal(data[prefix + 'category'], dynamic[prefix + 'category'])
  assert.deepEqual(data[prefix + 'cover.video'], video)
  assert.equal(projectSliders(data).directions.find(s => s.slug === 'print').hidden, true)
  const noSlides = applyCmsPatch(data, planPlacements(data, ids, { [print.key]: false }).changes)
  assert.deepEqual(membership(data, custom), ['print'])
  const cleared = applyCmsPatch(data, planPlacements(data, ids, { [directionChoice('print')]: false }).changes)
  assert.equal(cleared[projectDirectionsKey(custom)], '')
  assert.equal(cleared[print.key], data[print.key])
  assert.deepEqual(membership(cleared, custom), [])
  assert.deepEqual(moveInOrder(['one','three'], 0, 1, ['one','two','three']), ['three','two','one'])
})

test('hidden and deleted projects keep positions and per-slide overrides across bulk edits and undo', () => {
  const key = sliderOrderKey('company')
  const draft = { ...dynamic, [key]: 'sibur,may9,ohara', [projectStateKey('may9')]: 'hidden',
    [projectStateKey('ohara')]: 'deleted', [projectStateKey(custom)]: 'hidden', 'site.company.cover': photo }
  const edit = planPlacements(draft, ['ohara', custom, 'krasnaya'], { [key]: true, [directionChoice('prom')]: true })
  const after = applyCmsPatch(draft, edit.changes)
  assert.equal(after[key], 'sibur,may9,ohara,' + custom + ',krasnaya')
  assert.deepEqual(sliderItems('company', after).map(i => i.project.slug), ['sibur', 'krasnaya'])
  assert.deepEqual(after['site.company.cover'], photo)
  assert.ok(!Object.hasOwn(edit.changes, projectDirectionsKey('ohara')))
  const restored = applyCmsPatch(after, { [projectStateKey(custom)]: undefined })
  assert.deepEqual(sliderItems('company', restored).map(i => i.project.slug), ['sibur', custom, 'krasnaya'])
  const undo = Object.fromEntries(Object.keys(edit.changes).map(k => [k, draft[k]]))
  assert.deepEqual(applyCmsPatch(after, undo), draft)
})

test('a full slider blocks the entire assignment including catalog edits', () => {
  const draft = { [sliderOrderKey('home')]: 'x'.repeat(3998) }
  const plan = planPlacements(draft, ['ohara'], { [sliderOrderKey('home')]: true, [directionChoice('print')]: true })
  assert.equal(plan.overflow.length, 1)
  assert.deepEqual(plan.changes, {})
})

test('undo restores the clean draft identity only when unrelated work is unchanged', () => {
  const saved = { ...dynamic, 'site.home.featured': 'sibur,may9' }
  const dirty = applyCmsPatch(saved, { 'site.home.featured': '', [projectDirectionsKey(custom)]: 'print' }, saved)
  const undo = { 'site.home.featured': 'sibur,may9', [projectDirectionsKey(custom)]: undefined }
  assert.notEqual(dirty, saved)
  assert.equal(applyCmsPatch(dirty, undo, saved), saved)
  const other = { ...dirty, [prefix + 'title']: 'Новый текст' }
  const restored = applyCmsPatch(other, undo, saved)
  assert.notEqual(restored, saved)
  assert.deepEqual(restored, { ...saved, [prefix + 'title']: 'Новый текст' })
})
