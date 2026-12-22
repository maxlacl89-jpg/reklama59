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
      'lib/project-media', 'lib/studio-gallery', 'lib/tours',
      'components/site/InlineField', 'components/site/ProjectCarousel', 'components/site/StudioGalleryEditor',
      'components/site/ProjectSliderEditor',
    ].map(module => "export * from './" + module + "'").join('\n'),
  },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  loader: { '.css': 'empty' }, tsconfig: 'tsconfig.app.json', define: { 'import.meta.env': '{}', 'window.innerHeight': '900' },
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const {
  PROJECTS, InlineEditing, PublishedSite, ProjectCarousel, ProjectSliderEditor, StudioGalleryEditor, studioServices,
  directionSliders, sliderItems, sliderOrderKey, studioGallery, studioWorkKey, studioOrderKey,
  fieldValue, placementVideo, projectCase, projectGallery, pageFields, galleryCover, tourList,
  heroPhotoKey, orderedHero, homeDirections, homeDirectionPhoto, projectClips,
} = api.exports

const frame = { x: 50, y: 50, alt: '' }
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
