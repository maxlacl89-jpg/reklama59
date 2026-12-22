import { useCallback } from 'react'
import { blockField } from './page-blocks'
import { orderedIds, orderedSlugs } from './item-order'
import { DEFAULT_CONTENT, DIRECTIONS, PROJECTS } from '@/data/content'
import { studioCopy, studioServices } from '@/data/studio'
import { directionSliders, originalCompanyPhotos, sliderCatalog, sliderItems } from './project-slider'
import { projectPreviewVideo, studioGallery } from './studio-gallery'
import { speakers, tourGallery, tourKey, tourPhoto, type Tour } from '@/data/excursions'
import { tourDefaults, tourList } from './tours'
import copy from '@/data/site-copy.json'
import { photoAt, textAt, useSiteSnapshot } from './site-cms'
import { articlePrefix, pressItems } from './press'
import { careerVacancies, companyVacancies, vacancyFields, vacancyPrefix, type HhJob } from './vacancies'
import { contactTopics, customTopicKey, originalTopicKeys, topicKey } from './contact-topics'
import type { CmsContent, CmsPhoto, SiteSnapshot } from './site-cms'

export interface Field {
  key: string
  section: string
  label: string
  value: string
  photo: boolean
  videoKey?: string
}

export const sections: Record<string, { name: string; path: string }> = {
  home: { name: 'Главная', path: '/' },
  shared: { name: 'Меню и подвал', path: '/' },
  form: { name: 'Форма заявки', path: '/contacts' },
  company: { name: 'Компания', path: '/company' },
  directions: { name: 'Направления', path: '/directions' },
  production: { name: 'Продукция', path: '/production' },
  projects: { name: 'Проекты', path: '/projects' },
  career: { name: 'Карьера', path: '/career' },
  articles: { name: 'Пресс-центр', path: '/articles' },
  contacts: { name: 'Контакты', path: '/contacts' },
  excursions: { name: 'Бизнес-экскурсии', path: '/excursions' },
  missing: { name: 'Страница 404', path: '/404' },
}
export const fields: Record<string, Field> = {}
const fieldLabels: Record<string, string> = {
  'site.shared.browserTitle': 'Заголовок вкладки браузера',
  'site.company.cover': 'Обложка страницы компании', 'site.production.cover': 'Обложка страницы продукции',
  'site.home.cityPhoto': 'Первый экран · городское пространство', 'site.home.stelePhoto': 'Первый экран · стела',
  'site.home.arenaPhoto': 'Первый экран · арена', 'site.home.housingPhoto': 'Первый экран · жилой комплекс',
  'site.content.home.title': 'Заголовок первого экрана',
  'site.content.home.subtitle': 'Описание компании',
  'site.content.home.heroImg1': 'Первый экран · главное фото',
  'site.content.home.heroImg2': 'Первый экран · фото ресторана',
  'site.content.home.heroImg3': 'Первый экран · фото фестиваля',
  'site.shared.logo': 'Логотип в шапке и меню', 'site.shared.emblem': 'Фирменный знак в подвале',
  'site.home.teamPhoto1': 'Команда · первое фото', 'site.home.teamPhoto2': 'Команда · второе фото', 'site.home.teamPhoto3': 'Команда · третье фото',
  'site.content.contacts.phone': 'Номер телефона', 'site.content.contacts.email': 'Электронная почта',
  'site.content.contacts.address': 'Адрес', 'site.content.contacts.hours': 'Часы работы',
  'hero.title': 'Заголовок каталога', 'hero.photo': 'Обложка каталога',
}
function add(key: string, value: string, section: string, label?: string) {
  const photo = /^\/(?:brand|projects)\/.*\.(?:png|jpe?g|webp)$/i.test(value)
  fields[key] = { key, section, value, photo, label: label || fieldLabels[key] || (photo ? 'Фото · ' + value.split('/').slice(-2).join('/') : value) }
}
for (const [key, value] of Object.entries(copy)) add(key, value, key.split('.')[1])
add('site.contacts.photo', '/brand/company-workshop.png', 'contacts', 'Фото рядом с контактами')
export function contentKey(path: string) {
  return 'site.content.' + path.replace(/^projects\.items\.(\d+)\./, (_, index) => 'projects.' + (PROJECTS[Number(index)]?.slug ?? index) + '.')
}
function collect(value: unknown, path: string) {
  if (typeof value === 'string') {
    const key = contentKey(path)
    const group = path.split('.')[0]
    const section = group === 'brand' ? 'shared' : group === 'projects' ? 'project-' + key.split('.')[3] : group
    add(key, value, section)
  } else if (value && typeof value === 'object') {
    for (const [name, child] of Object.entries(value)) collect(child, path ? path + '.' + name : name)
  }
}
collect(DEFAULT_CONTENT, '')
for (const key of Object.keys(fields)) {
  if (/^site\.content\.home\.(featured\.|heroImage$|badge$|bigword$|kicker$)/.test(key) ||
    /^site\.content\.(form\.|excursions\.(points\.|image$))/.test(key) || /\.(newTitle|newText|newDate|newTag|historyDefault|notePlaceholder)$/.test(key)) delete fields[key]
}
// The original May case already has published cover, gallery and metric keys.
const mayGallery = [
  '/projects/blogers/1.jpg', '/projects/blogers/2.jpg',
  '/projects/permperiod/1.jpg', '/projects/permperiod/2.jpg',
]

type Fact = [value: string, label: string]
const projectFacts: Record<string, [Fact, Fact]> = {
  may9: [['12 м', 'Длина стены'], ['48 ч', 'Время монтажа']],
  sibur: [['1', 'Световая стела на площадке СИБУР'], ['2', 'Этапа работы — изготовление и монтаж']],
  ohara: [['4', 'Элемента оформления — фасад, логотип, витрина и навигация'], ['1', 'Стандарт для всей сети']],
  permperiod: [['2', 'Вида транспорта — городской и служебный'], ['3', 'Этапа — печать, оклейка и контроль качества']],
  krasnaya: [['13', 'Букв в названии «Красная машина»'], ['1', 'Крышная установка над ледовой ареной']],
  monetka: [['3', 'Отдела — «Хлеб», «Колбасы» и «Торты»'], ['2', 'Аудитории стендов — покупатели и персонал']],
  blogers: [['20 000', 'Гостей вмещает площадка'], ['5 дней', 'Сборка и монтаж']],
  maxidom: [['2', 'Вида указателей — потолочные и номера отделов'], ['2', 'Зоны оформления — кассы и сервис']],
  orteka: [['3', 'Элемента фасада — буквы, фирменный декор и графика'], ['2', 'Зоны оформления — вывеска и витрина']],
  aviateh: [['1', 'Стела у входа в кампус'], ['3', 'Вида оформления внутри — навигация по корпусам, стенды и указатели кабинетов']],
  goodlife: [['3', 'Элемента навигации — указатели, неон и таблички'], ['2', 'Зоны — холлы и кабинеты']],
  harats: [['4', 'Вида оформления — короба, экраны, навигация и декор'], ['1', 'Интерьер паба']],
  domschastya: [['10', 'Букв в названии «Дом счастья»'], ['1', 'Световая установка на крыше торгового центра']],
  uralhim: [['3', 'Формата — стенды безопасности, стенды-книги и доски'], ['1', 'Предприятие — «Уралхим»']],
}

export function projectCase(project: typeof PROJECTS[number]) {
  const { slug } = project
  const prefix = `site.project.${slug}.`
  const images = slug === 'may9' ? mayGallery : project.images
  const keys = slug === 'may9' ? ['length', 'time'] : ['fact1', 'fact2']
  return {
    coverKey: `site.content.projects.${slug}.cover`,
    images,
    // Preserve existing photo keys and keep the same order in the editor and on the site.
    galleryOrder: images.map((_, i) => images[0] === project.cover ? (i + 1) % images.length : i),
    galleryPrefix: prefix + 'images.',
    galleryOrderKey: prefix + 'images.order',
    factPrefix: prefix + 'facts.',
    factOrderKey: prefix + 'factOrder',
    facts: (projectFacts[slug] ?? []).map(([value, label], i) => ({
      key: prefix + keys[i], value, label,
    })),
  }
}

// A clip is independent of the still image so removing it restores the original.
export const mediaVideoKey = (photoKey: string) => photoKey + '.video'

// The page and the media picker share exactly the same order and removal rules.
export function projectGallery(data: ReturnType<typeof projectCase>, content: CmsContent) {
  const { images, galleryPrefix, galleryOrder } = data
  const extra = [...new Set(Object.keys(content)
    .filter(key => key.startsWith(galleryPrefix) && /^\d+(?:\.video)?$/.test(key.slice(galleryPrefix.length)))
    .map(key => parseInt(key.slice(galleryPrefix.length), 10)))]
    .filter(index => index >= images.length)
    .sort((a, b) => a - b)
  const available = [...galleryOrder, ...extra].filter(index => {
    const key = galleryPrefix + index
    const photo = photoAt(content, key)
    return content[key] !== '' && (index < images.length || photo?.object || photo?.projectPhoto || photoAt(content, mediaVideoKey(key)))
  })
  // Sort by stable IDs only. Ignore stale/duplicate entries and append newly added blocks.
  const remaining = new Set(available)
  const indices: number[] = []
  for (const id of textAt(content, data.galleryOrderKey, '').split(',')) {
    if (/^\d+$/.test(id) && remaining.delete(Number(id))) indices.push(Number(id))
  }
  indices.push(...remaining)
  // Removed image IDs stay reserved, as other placements can still reference them.
  return { indices, nextIndex: extra.length ? extra[extra.length - 1] + 1 : images.length }
}

export function photoProject(key?: string) {
  const match = key && /^(?:site\.content\.projects\.([\w-]+)\.cover|site\.project\.([\w-]+)\.images\.\d+)$/.exec(key)
  return match ? PROJECTS.find(p => p.slug === (match[1] || match[2])) : undefined
}

// Resolve only catalog photo fields. Reject direct and indirect self-references.
// If a gallery image is removed, follow its project's cover instead.
export function resolveProjectPhoto(content: CmsContent, destination: string, key: string) {
  const visited = new Set([destination])
  while (!visited.has(key)) {
    visited.add(key)
    const project = photoProject(key)
    if (!project) return
    const photo = photoAt(content, key)
    if (photo?.projectPhoto) {
      key = photo.projectPhoto
    } else if (content[key] === '' || !(photo?.object || fields[key]?.value)) {
      key = projectCase(project).coverKey
    } else return key
  }
}

for (const p of PROJECTS) {
  const section = 'project-' + p.slug
  sections[section] = { name: 'Проект · ' + p.title, path: '/projects/' + p.slug }
  const { coverKey, images, galleryPrefix, facts } = projectCase(p)
  add(coverKey, p.slug === 'may9' ? '/projects/may9/2.jpg' : p.cover, section, 'Обложка проекта · фото или видео')
  fields[coverKey].videoKey = mediaVideoKey(coverKey)
  images.forEach((value, i) => {
    const key = galleryPrefix + i
    fields[key] = { key, section, label: 'Галерея · фото или видео ' + (i + 1), value, photo: true, videoKey: mediaVideoKey(key) }
  })
  p.tags.forEach((value, i) => add(`site.project.${p.slug}.tags.${i}`, value, section))
  facts.forEach(({ key, value, label }, i) => {
    add(key, value, section, 'Показатель ' + (i + 1))
    add(key + 'Note', label, section, 'Подпись к показателю ' + (i + 1))
  })
}

// The original fields have published keys (including length/time on May 9).
// Keep their visibility separate from the text so clearing an input never deletes a block.
export function projectFactList(data: ReturnType<typeof projectCase>, content: CmsContent) {
  const { facts, factPrefix } = data
  const defaults = facts.map(fact => fact.key).filter(key => content[key + '.hidden'] !== '1')
  const added = Object.keys(content)
    .filter(key => key.startsWith(factPrefix) && /^\d+$/.test(key.slice(factPrefix.length)))
    .map(key => Number(key.slice(factPrefix.length)))
    .sort((a, b) => a - b)
  const next = (added.at(-1) ?? facts.length) + 1
  const keys = [...defaults, ...added.map(id => factPrefix + id)]
  return { keys: orderedIds(content, data.factOrderKey, keys), nextKey: factPrefix + next }
}

export function editorField(key: string): Field | undefined {
  if (fields[key]) return fields[key]
  const extra = blockField.exec(key)
  if (extra) {
    const photo = extra[1] === 'first' || extra[1] === 'second'
    const label = photo ? 'Фото или видео блока' : extra[1] === 'title' ? 'Заголовок блока' : 'Текст блока'
    return { key, label, section: '', value: '', photo, videoKey: photo ? mediaVideoKey(key) : undefined }
  }
  if (slideFields.has(key)) return slideFields.get(key)
  if (key.startsWith('site.tour.')) {
    const tour = tourDefaults(key.split('.')[2])
    return tour && tourFields(tour).find(field => field.key === key)
  }
  if (key.startsWith(vacancyPrefix)) {
    const name = key.split('.').at(-1) as keyof typeof vacancyFields
    if (Object.hasOwn(vacancyFields, name)) return { key, section: 'career', photo: false, label: vacancyFields[name], value: '' }
  }
  if (customTopicKey.test(key)) return { key, section: 'contacts', photo: false, label: 'Название услуги', value: '' }
  if (key.startsWith(articlePrefix)) {
    const name = key.split('.').at(-1)!
    const labels: Record<string, string> = { title: 'Заголовок статьи', text: 'Текст статьи', date: 'Дата публикации', cover: 'Обложка статьи', photo: 'Фото в статье' }
    if (labels[name]) return { key, section: 'articles', photo: name === 'photo' || name === 'cover', label: labels[name], value: '' }
  }
  const block = /^site\.home\.finalText\.(\d+)$/.exec(key)
  if (block) return { key, section: 'home', photo: false, label: 'Текстовый блок ' + block[1], value: '' }
  const fact = /^site\.project\.([\w-]+)\.facts\.(\d+)(Note)?$/.exec(key)
  if (fact && sections['project-' + fact[1]]) {
    const label = (fact[3] ? 'Подпись к показателю ' : 'Показатель ') + fact[2]
    return { key, section: 'project-' + fact[1], photo: false, label, value: '' }
  }
  const image = /^site\.project\.([\w-]+)\.images\.(\d+)$/.exec(key)
  if (image && sections['project-' + image[1]]) {
    return { key, section: 'project-' + image[1], photo: true, label: 'Галерея · фото или видео', value: '', videoKey: mediaVideoKey(key) }
  }
}

add('site.home.detailPhoto', '/projects/goodlife/2.jpg', 'home', 'Первый экран · интерьер')
export const heroCards = [
  { slug: 'may9', key: 'home.heroImg1', alt: 'victoryAlt' },
  { slug: 'permperiod', key: 'site.home.cityPhoto', alt: 'cityAlt' },
  { slug: 'ohara', key: 'home.heroImg2', alt: 'restaurantAlt' },
  { slug: 'blogers', key: 'home.heroImg3', alt: 'festivalAlt' },
  { slug: 'sibur', key: 'site.home.stelePhoto', alt: 'steleAlt' },
  { slug: 'krasnaya', key: 'site.home.arenaPhoto', alt: 'arenaAlt' },
  { slug: 'domschastya', key: 'site.home.housingPhoto', alt: 'housingAlt' },
  { slug: 'goodlife', key: 'site.home.detailPhoto', alt: 'detailAlt' },
].map(card => ({ ...card, projectIndex: PROJECTS.findIndex(p => p.slug === card.slug) }))

export const heroPhotoKey = (card: typeof heroCards[number]) => card.key.startsWith('home.') ? contentKey(card.key) : card.key
for (const card of heroCards) {
  const key = heroPhotoKey(card)
  fields[key].videoKey = mediaVideoKey(key)
}

// Only standalone photos can gain a link. Cards, sliders, branding and lightboxes
// already have a destination or action which must not be overridden.
export function projectLinkMode(key: string) {
  if (blockField.test(key)) return 'optional'
  if (key.startsWith('site.home.direction.') || heroCards.some(card => heroPhotoKey(card) === key)) return 'linked'
  if (/^site\.(home\.teamPhoto\d+|company\.(workshopPhoto|processPhoto\d+)|contacts\.photo|content\.production\.(riImage|metalImage))$/.test(key) ||
    /^site\.content\.articles\.items\.[\w-]+\.blocks\.[\w-]+\.photo$/.test(key) ||
    /^site\.project\.[\w-]+\.images\.\d+$/.test(key)) return 'optional'
  return 'image'
}

// Use the same media selection for the editor, thumbnails and published page.
// An explicit local still suppresses both an inherited clip and built-in motion.
export function placementVideo(content: CmsContent, photoKey: string, videoKey = mediaVideoKey(photoKey)): CmsPhoto | undefined {
  const clip = photoAt(content, videoKey)
  if (!clip && !photoAt(content, photoKey)) {
    const slide = slideFields.get(photoKey)
    if (slide?.photo) return projectPreviewVideo(content, photoProject(slide.source))
    if (photoKey.endsWith('.images.0')) {
      const project = photoProject(photoKey)
      if (project?.motion) return { motion: project.motion, alt: project.title, x: 50, y: 50 }
    }
    if (photoKey.startsWith('site.studio.gallery.')) {
      return studioGallery(content).find(work => work.key + 'photo' === photoKey)?.video
    }
  }
  // Old linked placements sometimes kept a previous animation over the new image.
  if (!clip || projectLinkMode(photoKey) !== 'linked') return clip
  const source = photoAt(content, photoKey)?.projectPhoto
  if (clip.linkedPhoto) return clip.linkedPhoto === source ? clip : undefined
  const project = photoProject(source)
  if (clip.motion && project && (project.motion !== clip.motion || source !== projectCase(project).coverKey)) return
  return clip
}

export function heroPlacement(card: typeof heroCards[number], content: CmsContent) {
  const photoKey = heroPhotoKey(card)
  const selected = photoProject(photoAt(content, photoKey)?.projectPhoto)
  const project = selected ?? PROJECTS[card.projectIndex]
  const hoverKey = 'site.home.hover.' + card.slug + (project.slug === card.slug ? '' : '.' + project.slug)
  return { photoKey, project, hoverKey }
}

export const homeDirectionPhoto = (slug: string) => 'site.home.direction.' + slug + '.photo'

const homeOrder = ['prom', 'gos', 'retail', 'zastroy', 'smb', 'design', 'transport', 'print', 'razmesh', 'suveniry']
export const homeDirections = [...DIRECTIONS].sort((a, b) => {
  const rank = (slug: string) => homeOrder.includes(slug) ? homeOrder.indexOf(slug) : homeOrder.length
  return rank(a.slug) - rank(b.slug)
})

export const homeDirectionOrder = 'site.home.directionOrder'
export const heroOrder = 'site.home.heroOrder'
export const orderedHero = (content: CmsContent) => orderedSlugs(content, heroOrder, heroCards)
export const orderedDirections = (content: CmsContent) => orderedSlugs(content, homeDirectionOrder, homeDirections)

export function pageFields(section: string, draft: CmsContent, path?: string, hhJobs?: HhJob[], urls: SiteSnapshot['urls'] = {}) {
  const groups = new Set([section, 'shared', 'form'])
  if (section.startsWith('studio-')) groups.add('direction-design')
  if (section.startsWith('tour-')) groups.add('excursions')
  const list = Object.values(fields).filter(f => groups.has(f.section) ||
    (section === 'directions' && f.key.startsWith('card.')))
  const service = studioServices.find(item => section === 'studio-' + item.slug)
  const direction = directionSliders.get(section)
  if (service || direction || section === 'company') {
    sliderItems(service ?? direction ?? 'company', draft).forEach(({ prefix, titleKey, photoKey }, i) => {
      const keys = service
        ? [titleKey, prefix + 'format', prefix + 'description', prefix + 'link', photoKey]
        : direction ? [titleKey, prefix + 'client', prefix + 'description', photoKey] : [titleKey, photoKey]
      for (const key of keys) {
        const f = slideFields.get(key)!
        const source = f.photo ? fieldValue({ content: draft, urls }, key)
          : f.source ? fieldValue({ content: draft, urls }, f.source, f.value) : f.value
        list.push({ ...f, label: (service ? 'Пример работы ' : 'Слайд ') + (i + 1) + ' · ' + f.label,
          value: f.photo ? source.split('#cms=')[0] : source })
      }
    })
    if (service) return list
  }
  if (section === 'direction-design') {
    studioGallery(draft).forEach(({ key, source }, i) => {
      const label = 'Галерея · работа ' + (i + 1)
      const title = source ? fieldValue({ content: draft, urls }, source.titleKey) : ''
      const photo = source ? fieldValue({ content: draft, urls }, source.photoKey).split('#cms=')[0] : ''
      list.push(
        { key: key + 'title', section, value: title, label: label + ' · название', photo: false },
        { key: key + 'photo', section, value: photo, label: label + ' · фото или видео', photo: true, videoKey: key + 'video' },
      )
    })
  }
  if (section === 'excursions' || section.startsWith('tour-')) {
    for (const tour of tourList(draft)) {
      if (section === 'excursions') {
        list.push(...tourFields(tour).filter(field => /\.(title|cover|summary)$/.test(field.key)))
      } else if (section === 'tour-' + tour.slug) {
        list.push(...tourFields(tour))
      }
    }
    return list
  }
  if (section === 'career') {
    const visible = list.filter(field => !field.key.startsWith(vacancyPrefix))
    careerVacancies(draft, undefined, hhJobs).forEach((card, index) => {
      for (const [name, label] of Object.entries(vacancyFields)) {
        const field = editorField(card.key + name)!
        const title = card.title.trim() || 'Вакансия ' + (index + 1)
        const value = card.defaults[name as keyof typeof vacancyFields]
        visible.push({ ...field, value, label: label + ' · ' + title + (card.archived ? ' (архив hh.ru)' : card.hidden ? ' (скрыта)' : '') })
      }
    })
    return visible
  }
  if (section === 'company') {
    const visible = list.filter(field => !field.key.startsWith('site.content.company.vacancies.'))
    companyVacancies(draft, undefined, hhJobs).forEach((card, index) => {
      for (const path of [card.titlePath, card.textPath]) {
        const field = editorField(contentKey(path))
        if (field) visible.push({ ...field, value: path.endsWith('.title') ? card.title : card.text,
          label: 'Вакансия ' + (index + 1) + (path.endsWith('.title') ? ' · Название' : ' · Описание') })
      }
    })
    return visible
  }
  if (section === 'contacts') {
    const visible = list.filter(f => !originalTopicKeys.has(f.key))
    const services = contactTopics(draft).map((id, index) => {
      const field = editorField(topicKey(id))!
      const name = textAt(draft, field.key, field.value).trim()
      return { ...field, label: 'Услуга ' + (index + 1) + (name ? ' · ' + name : '') }
    })
    visible.splice(visible.findIndex(f => f.key === 'site.contacts.interest') + 1, 0, ...services)
    return visible
  }
  if (section === 'articles') {
    const visible = list.filter(f => !f.key.startsWith(articlePrefix))
    const slug = path?.split('/')[2]
    pressItems(draft).forEach((item, index) => {
      if (slug && item.slug !== slug) return
      const label = 'Статья ' + (index + 1) + ' · '
      const addField = (key: string, value: string, name: string, photo = false) =>
        visible.push({ section, key, value, label: label + name, photo })
      addField(item.key + 'title', item.title, 'Заголовок')
      addField(item.key + 'date', item.date, 'Дата публикации')
      addField(item.key + 'cover', item.cover, 'Обложка', true)
      if (!slug) return
      addField(item.key + 'text', item.text, 'Вступление')
      item.blocks.forEach((block, i) => {
        addField(block.key + 'text', block.text, 'Текст ' + (i + 1))
        if (block.side !== 'text') addField(block.key + 'photo', block.photo, 'Фото ' + (i + 1), true)
      })
    })
    return visible
  }
  if (section === 'home') {
    // Hover labels follow their project until the editor supplies a separate caption.
    orderedHero(draft).forEach((card, i) => {
      const { project, hoverKey, photoKey } = heroPlacement(card, draft)
      const idx = list.findIndex(item => item.key === photoKey)
      const name = textAt(draft, 'site.content.projects.' + project.slug + '.title', project.title)
      const clip = placementVideo(draft, photoKey)
      const type = clip?.motion ? 'анимация' : clip ? 'видео' : 'фото'
      if (idx >= 0) list[idx] = { ...list[idx], label: 'Первый экран · ' + type + ' ' + (i + 1) + ' · ' + name }
      for (const prop of ['title', 'client'] as const) {
        const key = hoverKey + '.' + prop
        const value = textAt(draft, `site.content.projects.${project.slug}.${prop}`, project[prop])
        const label = `Первый экран · фото ${i + 1} · ${prop === 'title' ? 'подпись' : 'заказчик'}`
        list.push({ key, value, section, label, photo: false })
      }
    })
    for (const d of orderedDirections(draft)) {
      const key = homeDirectionPhoto(d.slug)
      const name = textAt(draft, 'card.' + d.slug + '.title', d.menu)
      const value = fieldValue({ content: draft, urls }, 'card.' + d.slug + '.photo').split('#cms=')[0]
      const videoKey = mediaVideoKey(key)
      const clip = placementVideo(draft, key, videoKey)
      const marker = clip?.motion ? ' · анимация' : clip ? ' · видео' : ''
      list.push({ key, section, label: 'Направления · ' + name + marker, value, photo: true, videoKey })
    }
    sliderItems('home', draft).forEach(({ photoKey, titleKey, project }, i) => {
      const field = slideFields.get(photoKey)!
      const name = textAt(draft, titleKey, project.title)
      const value = fieldValue({ content: draft, urls }, photoKey).split('#cms=')[0]
      list.push({ ...field, value, label: 'Выбранные проекты · ' + (i + 1) + ' · ' + name })
    })
    for (const key of Object.keys(draft)) {
      if (!key.startsWith('site.home.finalText.')) continue
      const field = editorField(key)
      if (field) list.push(field)
    }
  }
  const project = PROJECTS.find(p => 'project-' + p.slug === section)
  if (!project) return list

  const data = projectCase(project)
  const builtIn = new Set(data.facts.flatMap(({ key }) => [key, key + 'Note']))
  const result = list.filter(f => !builtIn.has(f.key) && !f.key.startsWith(data.galleryPrefix)
    && !f.key.startsWith('site.content.projects.' + project.slug + '.images.'))
  projectGallery(data, draft).indices.forEach((index, i) => {
    const field = editorField(data.galleryPrefix + index)!
    const clip = photoAt(draft, field.videoKey!)
    const kind = clip?.motion ? 'анимация' : clip ? 'видео' : 'фото или видео'
    result.push({ ...field, label: 'Галерея · ' + (i + 1) + ' · ' + kind })
  })
  projectFactList(data, draft).keys.forEach((key, index) => {
    const value = editorField(key)
    const note = editorField(key + 'Note')
    if (value && note) {
      result.push({ ...value, label: 'Показатель ' + (index + 1) },
        { ...note, label: 'Подпись к показателю ' + (index + 1) })
    }
  })
  return result
}

for (const [name, value] of Object.entries({
  heroLine: 'Из мастерской',
  heroEnd: 'на улицы города',
  workshopPhoto: '/brand/company-workshop.png',
  processHeading: 'От макета до монтажа',
  processPhoto0: '/projects/uralhim/1.jpg',
  processPhoto1: '/projects/krasnaya/2.jpg',
  processPhoto2: '/projects/permperiod/1.jpg',
  regions: '10+', regionsLabel: 'регионов',
  years: '16', yearsLabel: 'лет в рекламе',
  projects: '80 000+', projectsLabel: 'реализованных проектов',
})) add('site.company.' + name, value, 'company')

add('site.home.detailAlt', 'Навигация ЖК «Good Life»', 'home', 'Описание фотографии интерьера')
for (const [id, speaker] of Object.entries(speakers)) {
  const prefix = 'site.speaker.' + id + '.'
  add(prefix + 'name', speaker.name, 'excursions', 'ФИО · ' + speaker.name)
  add(prefix + 'role', speaker.role, 'excursions', 'Должность · ' + speaker.name)
  add(prefix + 'company', 'Реклама59', 'excursions', 'Компания · ' + speaker.name)
  add(prefix + 'photo', tourPhoto(id), 'excursions', 'Портрет · ' + speaker.name)
}
tourGallery.forEach((photo, i) => add('site.excursions.gallery.' + i, tourPhoto(photo), 'excursions', 'Общая галерея · ' + (i + 1)))
function tourFields(tour: Tour): Field[] {
  const section = 'tour-' + tour.slug
  const prefix = tourKey(tour.slug)
  const field = (name: string, value: string, label: string, photo = false) =>
    ({ key: prefix + name, section, value, label, photo })
  const title = tour.title || 'Без названия'
  return [
    field('title', tour.title, 'Название · ' + title),
    field('summary', tour.summary, 'Анонс · ' + title),
    field('cover', tourPhoto(tour.cover), 'Обложка · ' + title, true),
    field('description', tour.description, 'Описание экскурсии'),
    ...tour.steps.map((step, i) => field('step.' + i, step, 'Программа · ' + (i + 1))),
    ...tour.gallery.map((photo, i) => field('gallery.' + i, tourPhoto(photo), 'Галерея экскурсии · ' + (i + 1), true)),
  ]
}

export function editorSections(draft: CmsContent) {
  const current = { ...sections }
  for (const tour of tourList(draft)) {
    current['tour-' + tour.slug] = {
      name: 'Экскурсия · ' + (tour.title || 'Без названия') + (tour.visible ? '' : ' (скрыта)'),
      path: '/excursions/' + tour.slug,
    }
  }
  return current
}

for (const d of DIRECTIONS) {
  const section = 'direction-' + d.slug
  sections[section] = { name: 'Направление · ' + d.menu, path: '/directions/' + d.slug }
  for (const [name, value] of Object.entries({ title: d.menu, summary: d.short, photo: d.image, link: '/directions/' + d.slug })) {
    add(`card.${d.slug}.${name}`, value, section, ({ title: 'Название в каталоге и меню', summary: 'Описание карточки', photo: 'Обложка направления', link: 'Ссылка карточки' })[name])
  }
  add(`site.direction.${d.slug}.title`, d.title, section, 'Заголовок страницы')
  add(`site.direction.${d.slug}.text`, d.text, section, 'Описание услуги')
  d.points.forEach((value, i) => add(`site.direction.${d.slug}.points.${i}`, value, section))
}
// The page editor only lists slides in the current selection, in display order.
const slideFields = new Map<string, Field & { source?: string }>()
for (const { project, photoKey, videoKey } of sliderCatalog('home')) {
  const source = projectCase(project).coverKey
  slideFields.set(photoKey, { key: photoKey, section: 'home', label: 'Выбранные проекты · ' + project.title,
    photo: true, source, value: project.cover, videoKey })
}
// Start with the project's published data. Customizing one direction leaves
// the original project and all other sliders untouched.
for (const [section, direction] of directionSliders) {
  for (const { project, prefix, titleKey, photoKey, videoKey } of sliderCatalog(direction)) {
    const source = 'site.content.projects.' + project.slug + '.'
    for (const [key, property, label] of [
      [titleKey, 'title', 'название'],
      [prefix + 'client', 'client', 'заказчик'],
      [prefix + 'description', 'text', 'описание'],
      [photoKey, 'cover', 'фото или видео'],
    ]) {
      const original = fields[source + property]
      slideFields.set(key, { key, section, label, value: original.value, photo: original.photo,
        videoKey: key === photoKey ? videoKey : undefined, source: original.key })
    }
  }
}
for (const { project, titleKey, photoKey, videoKey } of sliderCatalog('company')) {
  const source = 'site.content.projects.' + project.slug + '.'
  // Keep the four original captions and photos, including the custom SIBUR cover.
  const originalTitle = fields[titleKey]?.value
  const originalPhoto = fields[photoKey]?.value ?? originalCompanyPhotos.get(project.slug)
  slideFields.set(titleKey, {
    key: titleKey, section: 'company', label: 'название', photo: false,
    value: originalTitle ?? project.title, source: source + 'title',
  })
  slideFields.set(photoKey, {
    key: photoKey, section: 'company', label: 'фото или видео', photo: true, videoKey,
    value: originalPhoto ?? fields[source + 'cover'].value, source: source + 'cover',
  })
  // The settings panel lists the selected fields above, in the current slide order.
  delete fields[titleKey]
  delete fields[photoKey]
}
for (const [key, value] of Object.entries(studioCopy)) add('site.studio.' + key, value, 'direction-design')
for (const service of studioServices) {
  const section = 'studio-' + service.slug
  sections[section] = { name: 'Студия · ' + fields[service.titleKey].value, path: service.path }
  for (const key of ['what', 'why', 'when'] as const) {
    add(service.prefix + key, service[key], section, studioCopy[key])
  }
  service.examples.forEach(({ image, caption }, i) => {
    add(service.prefix + 'image' + i, '/brand/studio/' + image + '.jpg', section, 'Иллюстрация · ' + caption)
    add(service.prefix + 'caption' + i, caption, section, 'Подпись к иллюстрации ' + (i + 1))
  })
  for (const { project, prefix, example, videoKey } of sliderCatalog(service)) {
    const source = 'site.content.projects.' + project.slug + '.'
    function slideField(prop: string, label: string, value: string, inherit?: string) {
      const key = prefix + prop
      slideFields.set(key, { key, section, label, value, photo: prop === 'photo',
        videoKey: prop === 'photo' ? videoKey : undefined, source: inherit && source + inherit })
    }
    slideField('title', 'название', project.title, 'title')
    slideField('format', 'тип работы', example?.format ?? project.category, example ? undefined : 'category')
    slideField('description', 'описание', example?.description ?? project.text, example ? undefined : 'text')
    slideField('link', 'ссылка на проект', '/projects/' + project.slug)
    slideField('photo', 'фото или видео', fields[source + 'cover'].value, 'cover')
  }
}
for (const [key, value] of Object.entries({
  'hero.title': 'Направления', 'hero.summary': 'Проектируем, производим и монтируем рекламу. Оформляем предприятия, магазины и городские пространства, брендируем транспорт и размещаем рекламу.',
  'hero.action': 'Обсудить проект', 'hero.link': '/contacts', 'hero.photo': '/projects/krasnaya/1.jpg', 'catalog.title': 'Что мы делаем',
})) add(key, value, 'directions')
for (const [name, value] of Object.entries({
  heading: DEFAULT_CONTENT.form.heading, note: DEFAULT_CONTENT.form.note, name: 'Ваше имя', phone: 'Телефон',
  submit: 'Перезвоните мне', namePlaceholder: 'Как к вам обращаться?', phonePlaceholder: '+7 (___) ___-__-__',
  phoneError: 'Проверьте номер. Например, +7 (912) 345-67-89',
})) add('form.' + name, value, 'form')

export function isSlidePhoto(key: string) {
  return !!slideFields.get(key)?.photo
}

export function fieldValue(snapshot: SiteSnapshot, key: string, fallback?: string): string {
  const value = snapshot.content[key]
  if (typeof value === 'string') return value
  if (value?.projectPhoto) {
    const source = resolveProjectPhoto(snapshot.content, key, value.projectPhoto)
    if (source) {
      const src = fieldValue(snapshot, source).split('#cms=')[0]
      if (src) return src + '#cms=' + encodeURIComponent(key)
    }
  }
  const slide = slideFields.get(key)
  const field = slide ?? (key.startsWith('site.tour.') ? editorField(key) : fields[key])
  const source = slide?.source
  if (source && fallback === undefined) {
    // Preserve each slider's original artwork until the project cover is edited.
    const original = fieldValue(snapshot, source, slide.value)
    if (!value && !snapshot.annotate) return original
    fallback = slide.photo ? original.split('#cms=')[0] : original
  }
  fallback ??= field?.value ?? (copy as Record<string, string>)[key] ?? ''
  if (!value) return snapshot.annotate && field?.photo ? fallback + '#cms=' + encodeURIComponent(key) : fallback
  // Keep the field identity when several placements use the same source photo.
  const original = value.originalPhoto && photoProject(value.originalPhoto) && fields[value.originalPhoto]?.value
  const src = (value.object && snapshot.urls[value.object]) || original || fallback
  return src ? src + '#cms=' + encodeURIComponent(key) : ''
}

export function useSiteValue() {
  const snapshot = useSiteSnapshot()
  return useCallback((key: string, fallback?: string) => fieldValue(snapshot, key, fallback), [snapshot])
}
