import { useCallback } from 'react'
import { allProjects, customSlug, projectBySlug, projectPrefix, projectState } from './project-catalog'
import { blockField, blockVisible } from './page-blocks'
import { orderedIds, orderedSlugs } from './item-order'
import { catalog, customGroupField, customMetalField, metalGroups } from './metal'
import { metalKey, metals } from '@/data/metal'
import { customSignField, customSignGroup, signage, signFields } from './signage'
import { constructionKey, constructionTypes } from '@/data/advertising'
import { DEFAULT_CONTENT, DIRECTIONS, PROJECTS } from '@/data/content'
import { printCardKey, printPath, printTitleKey, printTypes, samples, type PrintType } from '@/data/printing'
import { customPrintSlug, printCatalog, printDefinition, printTemplate, sampleIds } from './print-catalog'
import { customMaterialField, materialPrefix, selectedMaterials } from './print-materials'
import { studioCopy, studioServices } from '@/data/studio'
import { directionSliders, originalCompanyPhotos, sliderCatalog, sliderItems } from './project-slider'
import { projectPreviewVideo, studioGallery } from './studio-gallery'
import { speakers, tourGallery, tourKey, tourPhoto, type Tour } from '@/data/excursions'
import { customSpeakerField, speakerCatalog, speakerPrefix, tourDefaults, tourList } from './tours'
import copy from '@/data/site-copy.json'
import { extraPrivacyField, privacyCopy, privacyDefaults, privacyDocument } from './privacy'
import { photoAt, textAt, useSiteSnapshot } from './site-cms'
import { articlePrefix, pressItems } from './press'
import { workSteps, extraStepField } from './work-steps'
import { projectTags } from './project-tags'
import { companyHistory, extraHistoryField, historyPrefix } from './company-history'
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
  privacy: { name: 'Политика конфиденциальности', path: '/privacy' },
  form: { name: 'Форма заявки', path: '/contacts' },
  company: { name: 'Компания', path: '/company' },
  directions: { name: 'Направления', path: '/directions' },
  production: { name: 'Продукция', path: '/production' },
  metal: { name: 'Продукция · Металлопрокат', path: '/production/metal' },
  advertising: { name: 'Продукция · Рекламные конструкции', path: '/production/advertising' },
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
  'site.company.workshopPhoto': 'Превью раздела «Компания» в меню',
  'site.company.cover': 'Обложка страницы компании', 'site.production.cover': 'Обложка рекламных конструкций в продукции',
  'site.content.production.metalImage': 'Обложка металлопроката',
  'site.content.production.riTitle': 'Название каталога для экранных дикторов',
  'site.home.cityPhoto': 'Первый экран · городское пространство', 'site.home.stelePhoto': 'Первый экран · стела',
  'site.home.arenaPhoto': 'Первый экран · арена', 'site.home.housingPhoto': 'Первый экран · жилой комплекс',
  'site.content.home.title': 'Заголовок первого экрана',
  'site.content.home.subtitle': 'Описание компании',
  'site.content.home.heroImg1': 'Первый экран · главное фото',
  'site.content.home.heroImg2': 'Первый экран · фото ресторана',
  'site.content.home.heroImg3': 'Первый экран · фото фестиваля',
  'site.shared.logo': 'Логотип в шапке, меню и подвале',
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
add('site.privacy.heading', 'Политика конфиденциальности и обработки персональных данных', 'privacy', 'Заголовок документа')
privacyDefaults.forEach(({ id, title, paragraphs, rows }) => {
  const key = 'site.privacy.' + id
  add(key + '.title', title, 'privacy')
  paragraphs.forEach(({ text }, i) => add(key + '.text.' + i, text, 'privacy', title + ' · абзац ' + (i + 1)))
  rows.forEach(({ label, value }, i) => {
    add(key + '.label.' + i, label, 'privacy')
    add(key + '.value.' + i, value, 'privacy', title + ' · ' + label)
  })
})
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
// Keep existing published copy and the stele photo when moving this section to its own page.
for (const key of ['site.production.action', 'site.production.offerHeading', 'site.content.production.riTitle', 'site.content.production.riText']) {
  fields[key].section = 'advertising'
}
for (const item of constructionTypes) {
  add(constructionKey(item, 'title'), item.title, 'advertising', item.title + ' · название')
  add(constructionKey(item, 'text'), item.text, 'advertising', item.title + ' · описание')
  add(constructionKey(item, 'photo'), item.photo, 'advertising', item.title + ' · фото')
}
for (const item of metals) {
  const key = metalKey(item.slug)
  add(key + 'photo', '/brand/metal/' + item.slug + '.jpg', 'production', item.title + ' · фото')
  add(key + 'title', item.title, 'production', item.title + ' · название')
  add(key + 'description', item.description, 'production', item.title + ' · описание')
}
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
  return indexedGallery(data, content)
}

// Each excursion and the overview have their own media fields and saved order.
// Existing galleries used full field keys for sorting, newer ones use short IDs.
function localTourGallery(content: CmsContent, tour?: Tour) {
  const prefix = tour ? tourKey(tour.slug) : 'site.excursions.'
  const images = tour?.gallery ?? tourGallery
  const data = { images, galleryPrefix: prefix + 'gallery.', galleryOrderKey: prefix + 'galleryOrder',
    galleryOrder: images.map((_, i) => i) }
  return { ...data, ...indexedGallery(data, content) }
}

// Local items keep numeric IDs. A shared item points to the original slot, not
// its current position or a temporary signed URL. Only the overview can link.
export function tourMediaGroups(content: CmsContent) {
  return tourList(content).map(tour => {
    const gallery = localTourGallery(content, tour)
    const visible = tour.visible && blockVisible(content, tour.key + 'blockOrder', 'gallery')
    return {
      slug: tour.slug, title: tour.title || 'Без названия', visible,
      items: gallery.indices.map(index => ({
        id: tour.slug + ':' + index, key: gallery.galleryPrefix + index,
      })),
    }
  })
}

function mediaIdentity(content: CmsContent, key: string) {
  const clip = photoAt(content, mediaVideoKey(key))
  if (clip?.object || clip?.motion) return 'video:' + (clip.object || clip.motion)
  const projectPhoto = photoAt(content, key)?.projectPhoto
  const source = (projectPhoto && resolveProjectPhoto(content, key, projectPhoto)) || key
  const photo = photoAt(content, source)
  return photo?.object || editorField(photo?.originalPhoto || source)?.value || key
}

export function tourGalleryData(content: CmsContent, tour?: Tour) {
  const gallery = localTourGallery(content, tour)
  const { galleryPrefix, galleryOrderKey, indices } = gallery
  const local = indices.map(String)
  const shared = new Map<string, { key: string; title: string; visible: boolean }>()
  const order = textAt(content, galleryOrderKey, '')
  if (!tour && order.includes(':')) {
    const selected = new Set(order.split(','))
    for (const group of tourMediaGroups(content)) {
      for (const { id, key } of group.items) {
        if (selected.has(id)) shared.set(id, { key, title: group.title, visible: group.visible })
      }
    }
  }
  const allIds = shared.size ? orderedIds(content, galleryOrderKey, [...local, ...shared.keys()]) : local
  // Keep the original overview uploads and reserve slots for hidden and duplicate sources.
  const seen = new Set(shared.size ? local.map(id => mediaIdentity(content, galleryPrefix + id)) : [])
  const items = allIds.flatMap(id => {
    const source = shared.get(id)
    const key = source?.key ?? galleryPrefix + id
    if (source) {
      if (!source.visible) return []
      const identity = mediaIdentity(content, key)
      if (seen.has(identity)) return []
      seen.add(identity)
    }
    return [{ id, key, source }]
  })
  return { ...gallery, allIds, items, shared }
}

export function tourSelectionOrder(gallery: ReturnType<typeof tourGalleryData>, selected: ReadonlySet<string>) {
  const order = gallery.allIds.filter(id => !gallery.shared.has(id) || selected.has(id))
  for (const id of selected) if (!gallery.shared.has(id)) order.push(id)
  return order.join(',')
}

function indexedGallery(data: {
  images: readonly string[]; galleryPrefix: string; galleryOrder: number[]; galleryOrderKey: string
}, content: CmsContent) {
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
  for (const token of textAt(content, data.galleryOrderKey, '').split(',')) {
    const id = token.startsWith(galleryPrefix) ? token.slice(galleryPrefix.length) : token
    if (/^\d+$/.test(id) && remaining.delete(Number(id))) indices.push(Number(id))
  }
  indices.push(...remaining)
  // Removed image IDs stay reserved, as other placements can still reference them.
  return { indices, nextIndex: extra.length ? extra[extra.length - 1] + 1 : images.length }
}

export function removeTourMedia(gallery: ReturnType<typeof tourGalleryData>, index: number) {
  const key = gallery.galleryPrefix + index
  return {
    [key]: '',
    [mediaVideoKey(key)]: undefined,
    [gallery.galleryOrderKey]: gallery.allIds.filter(id => id !== String(index)).join(',') || undefined,
  }
}

const tourMediaKey = /^site\.(?:excursions|tour\.([\w-]+))\.gallery\.(\d+)$/

export function isTourMedia(key: string) {
  return tourMediaKey.test(key)
}

export function photoProject(key?: string, content: CmsContent = {}, includeInactive = false) {
  const match = key && /^(?:site\.content\.projects\.([\w-]+)\.cover|site\.project\.([\w-]+)\.images\.\d+)$/.exec(key)
  if (!match) return
  const slug = match[1] || match[2]
  if (includeInactive || projectState(content, slug) === 'visible') return projectBySlug(content, slug)
}

// Resolve only catalog photo fields. Reject direct and indirect self-references.
// If a gallery image is removed, follow its project's cover instead.
export function resolveProjectPhoto(content: CmsContent, destination: string, key: string) {
  const visited = new Set([destination])
  while (!visited.has(key)) {
    visited.add(key)
    const project = photoProject(key, content, true)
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
  p.tags.forEach((value, i) => add(`site.project.${p.slug}.tags.${i}`, value, section, 'Вид работ ' + (i + 1)))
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

const projectLabels: Record<string, string> = {
  title: 'Название проекта', category: 'Направление', client: 'Заказчик или студия',
  text: 'Описание проекта', cover: 'Обложка проекта · фото или видео',
}

export function editorField(key: string): Field | undefined {
  if (fields[key]) return fields[key]
  const media = tourMediaKey.exec(key)
  if (media) {
    const images = media[1] ? tourDefaults(media[1])?.gallery : tourGallery
    if (!images) return
    const image = images[Number(media[2])]
    return { key, section: media[1] ? 'tour-' + media[1] : 'excursions', label: 'Как это было · фото или видео',
      value: image ? tourPhoto(image) : '', photo: true, videoKey: mediaVideoKey(key) }
  }
  const speaker = customSpeakerField.exec(key)
  if (speaker) return { key, section: 'excursions', value: '', label: speakerLabels[speaker[1]], photo: speaker[1] === 'photo' }
  const privacy = extraPrivacyField.exec(key)
  if (privacy) return { key, section: 'privacy', label: privacy[2] === 'title' ? 'Название раздела' : 'Текст раздела', value: '', photo: false }
  const history = extraHistoryField.exec(key)
  if (history) return { key, section: 'company', label: history[1] === 'year' ? 'Год' : 'Описание события', value: '', photo: false }
  const step = extraStepField.exec(key)
  if (step) {
    const label = step[2] === 'photo' ? 'Фото этапа' : step[2] === 'title' ? 'Название этапа' : 'Описание этапа'
    return { key, section: step[1].replace('.', '-'), label, value: '', photo: step[2] === 'photo' }
  }
  if (customSignGroup.test(key)) return { key, section: 'advertising', label: 'Категория конструкций', value: '', photo: false }
  const sign = customSignField.exec(key)
  if (sign) {
    const label = sign[1] === 'photo' ? 'Фото конструкции' : sign[1] === 'title' ? 'Название конструкции' : 'Описание конструкции'
    return { key, section: 'advertising', label, value: '', photo: sign[1] === 'photo' }
  }
  if (customGroupField.test(key)) return { key, section: 'production', label: 'Категория металлопроката', value: '', photo: false }
  const metal = customMetalField.exec(key)
  if (metal) {
    const photo = metal[2] === 'photo'
    const label = photo ? 'Фото товара' : metal[2] === 'title' ? 'Название товара' : 'Описание товара'
    return { key, section: 'production', value: '', label, photo }
  }
  const material = customMaterialField.exec(key)
  if (material) {
    const photo = material[3] === 'photo'
    const label = photo ? 'Фото материала' : material[3] === 'title' ? 'Название материала' : 'Описание материала'
    return { key, section: 'print-' + material[1], value: '', photo, label }
  }
  const customCard = /^site\.direction\.print\.(?:points|service)\.(p-[\w-]+)(?:\.(?:text|photo))?$/.exec(key)
  if (customCard && customPrintSlug.test(customCard[1])) {
    const photo = key.endsWith('.photo')
    const label = photo ? 'Обложка' : key.endsWith('.text') ? 'Текст карточки' : 'Название вида печати'
    return { key, section: 'direction-print', value: photo ? '/brand/tours/printer.jpg' : '', label, photo }
  }
  if (key.startsWith('site.print.p-') && !key.includes('.blockOrder.')) {
    const slug = key.split('.')[2]
    if (customPrintSlug.test(slug)) return printPageFields(printTemplate(slug, sampleIds)).find(item => item.key === key)
  }
  const extra = blockField.exec(key)
  if (extra) {
    const photo = extra[1] === 'first' || extra[1] === 'second'
    const label = photo ? 'Фото или видео блока' : extra[1] === 'title' ? 'Заголовок блока' : 'Текст блока'
    return { key, label, section: '', value: '', photo, videoKey: photo ? mediaVideoKey(key) : undefined }
  }
  const slide = lookupSlideField(key)
  if (slide) return slide
  const project = /^site\.content\.projects\.([\w-]+)\.(title|category|client|text|cover)$/.exec(key)
  if (project && customSlug.test(project[1])) {
    const photo = project[2] === 'cover'
    return { key, label: projectLabels[project[2]], section: 'project-' + project[1],
      value: '', photo, videoKey: photo ? mediaVideoKey(key) : undefined }
  }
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
  const tag = /^site\.project\.([\w-]+)\.tags\.\d+$/.exec(key)
  if (tag && (sections['project-' + tag[1]] || customSlug.test(tag[1]))) {
    return { key, section: 'project-' + tag[1], photo: false, label: 'Вид работ', value: '' }
  }
  const fact = /^site\.project\.([\w-]+)\.facts\.(\d+)(Note)?$/.exec(key)
  if (fact && (sections['project-' + fact[1]] || customSlug.test(fact[1]))) {
    const label = (fact[3] ? 'Подпись к показателю ' : 'Показатель ') + fact[2]
    return { key, section: 'project-' + fact[1], photo: false, label, value: '' }
  }
  const image = /^site\.project\.([\w-]+)\.images\.(\d+)$/.exec(key)
  if (image && (sections['project-' + image[1]] || customSlug.test(image[1]))) {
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
  if (blockField.test(key) || /^site\.direction\.[\w-]+\.service\.[\w-]+\.photo$/.test(key)) return 'optional'
  if (key.startsWith('site.home.direction.') || heroCards.some(card => heroPhotoKey(card) === key)) return 'linked'
  if (/^site\.(home\.teamPhoto\d+|company\.(workshopPhoto|processPhoto\d+)|contacts\.photo|content\.production\.riImage)$/.test(key) ||
    /^site\.content\.articles\.items\.[\w-]+\.blocks\.[\w-]+\.photo$/.test(key) ||
    /^site\.project\.[\w-]+\.images\.\d+$/.test(key)) return 'optional'
  return 'image'
}

// Use the same media selection for the editor, thumbnails and published page.
// An explicit local still suppresses both an inherited clip and built-in motion.
export function placementVideo(content: CmsContent, photoKey: string, videoKey = mediaVideoKey(photoKey)): CmsPhoto | undefined {
  const clip = photoAt(content, videoKey)
  if (!clip && !photoAt(content, photoKey)) {
    const slide = lookupSlideField(photoKey)
    if (slide?.photo) return projectPreviewVideo(content, photoProject(slide.source, content))
    if (photoKey.endsWith('.images.0')) {
      const project = photoProject(photoKey, content, true)
      if (project?.motion) return { motion: project.motion, alt: project.title, x: 50, y: 50 }
    }
    if (photoKey.startsWith('site.studio.gallery.')) {
      return studioGallery(content).find(work => work.key + 'photo' === photoKey)?.video
    }
  }
  // Old linked placements sometimes kept a previous animation over the new image.
  if (!clip || projectLinkMode(photoKey) !== 'linked') return clip
  const source = photoAt(content, photoKey)?.projectPhoto
  const project = photoProject(source, content)
  if (source && !project) return
  if (clip.linkedPhoto) return clip.linkedPhoto === source ? clip : undefined
  if (clip.motion && project && (project.motion !== clip.motion || source !== projectCase(project).coverKey)) return
  return clip
}

export function heroPlacement(card: typeof heroCards[number], content: CmsContent) {
  const photoKey = heroPhotoKey(card)
  const selected = photoProject(photoAt(content, photoKey)?.projectPhoto, content, true)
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
  if (section === 'privacy') {
    const list = [fields['site.privacy.heading']]
    privacyDocument(privacyCopy(draft)).current.forEach(({ prefix, title, texts, rows }, index) => {
      const name = (index + 1) + '. ' + title
      function include(key: string, kind: string) {
        const field = editorField(key)
        if (field) list.push({ ...field, label: kind + ' · ' + name })
      }
      include(prefix + 'title', 'Заголовок')
      texts.forEach(({ key }, i) => include(key, 'Абзац ' + (i + 1)))
      rows.forEach((_, i) => {
        include(prefix + 'label.' + i, 'Строка ' + (i + 1) + ' · название')
        include(prefix + 'value.' + i, 'Строка ' + (i + 1) + ' · текст')
      })
    })
    return [...list, ...Object.values(fields).filter(f => f.section === 'shared' || f.section === 'form')]
  }
  const groups = new Set([section, 'shared', 'form'])
  if (section.startsWith('studio-')) groups.add('direction-design')
  if (section.startsWith('tour-')) groups.add('excursions')
  const stages = section === 'company' ? workSteps(draft)
    : section.startsWith('direction-') ? workSteps(draft, section.slice('direction-'.length)) : undefined
  const stageFields = new Set(stages?.steps.flatMap(s => [s.title, s.text, s.photo]))
  const list = Object.values(fields).filter(f => {
    if (stageFields.has(f.key)) return false
    if (section === 'advertising' && (signFields.has(f.key) || f.key === 'site.advertising.hero')) return false
    if (section === 'metal' && ['site.content.production.metalTitle', 'site.content.production.metalText'].includes(f.key)) return true
    if (section === 'production' && (f.key === 'site.content.production.metalText' || f.key.startsWith('site.production.metal.') || f.key.startsWith('site.content.production.metalProducts.'))) return false
    if (section === 'direction-print' && /^site\.direction\.print\.(points|service)\./.test(f.key)) return false
    if (section.startsWith('print-') && f.key.includes('.material.')) return false
    return groups.has(f.section) ||
      (section === 'directions' && f.key.startsWith('card.'))
  })
  stages?.steps.filter(s => !s.removed).forEach((step, index) => {
    for (const [key, name] of [[step.title, 'Заголовок'], [step.text, 'Описание'], [step.photo, 'Фото']]) {
      const field = key && editorField(key)
      if (field) list.push({ ...field, label: 'Этап ' + (index + 1) + (step.hidden ? ' (скрыт)' : '') + ' · ' + name })
    }
  })
  if (section === 'advertising') {
    const { groups, items } = signage(draft)
    for (const group of groups) {
      const field = editorField(group.key)
      if (field) list.push({ ...field, label: 'Категория · ' + group.title })
    }
    for (const item of items.filter(i => !i.deleted)) {
      for (const [part, label] of [['photo', 'Фото'], ['title', 'Название'], ['text', 'Описание']] as const) {
        const field = editorField(constructionKey(item, part))
        if (field) list.push({ ...field, label: item.title + ' · ' + label, value: field.photo ? item.photo : field.value })
      }
    }
  }
  if (section === 'metal') {
    for (const group of metalGroups(draft, true)) {
      const field = editorField(group.key)
      if (field) list.push({ ...field, label: 'Категория · ' + group.title })
    }
    for (const item of catalog(draft, true)) {
      for (const [prop, label] of [['photo', 'Фото'], ['title', 'Название'], ['description', 'Описание']]) {
        const field = editorField(metalKey(item.slug) + prop)
        if (field) list.push({ ...field, label: item.title + ' · ' + label })
      }
    }
  }
  if (section === 'direction-print') {
    for (const { id, hidden } of printCatalog(draft, 'editor')) {
      const title = printTitleKey(id)
      const name = textAt(draft, title, fields[title]?.value || 'Без названия') + (hidden ? ' (скрыт)' : '')
      const prefix = printCardKey(id)
      for (const [key, label] of [[title, 'Название'], [prefix + 'text', 'Описание'], [prefix + 'photo', 'Обложка']]) {
        const card = editorField(key)
        if (card) list.push({ ...card, label: label + ' · ' + name })
      }
    }
  }
  const print = section.startsWith('print-') && printDefinition(draft, section.slice(6))
  if (print) {
    const { slug } = print
    const id = customPrintSlug.test(slug) ? slug : printTypes.indexOf(print)
    const name = editorField(printTitleKey(id))
    if (name) list.unshift(name)
    if (customPrintSlug.test(slug)) list.push(...printPageFields({ ...print, materials: [] }))
    for (const { key } of selectedMaterials(draft, slug, true)) {
      const title = textAt(draft, key + 'title', editorField(key + 'title')?.value || 'Материал')
      for (const [suffix, label] of [['title', 'Название'], ['text', 'Описание'], ['photo', 'Фото']]) {
        const field = editorField(key + suffix)
        if (field) list.push({ ...field, section, label: label + ' · ' + title })
      }
    }
  }
  const service = studioServices.find(item => section === 'studio-' + item.slug)
  const direction = directionSliders.get(section)
  if (service || direction || section === 'company') {
    sliderItems(service ?? direction ?? 'company', draft).forEach(({ prefix, titleKey, photoKey }, i) => {
      const keys = service
        ? [titleKey, prefix + 'format', prefix + 'description', prefix + 'link', photoKey]
        : direction?.slug === 'design' ? [titleKey, prefix + 'client', prefix + 'description', photoKey] : [titleKey, photoKey]
      for (const key of keys) {
        const f = lookupSlideField(key)!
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
    const visible = list.filter(f => !f.key.startsWith('site.speaker.'))
    const tour = section === 'excursions' ? undefined : tourDefaults(section.slice(5))
    if (section === 'excursions' || tour) {
      const gallery = tourGalleryData(draft, tour)
      gallery.items.forEach(({ key, source }, i) => {
        const kind = photoAt(draft, mediaVideoKey(key)) ? 'видео' : 'фото'
        const label = 'Как это было · ' + (i + 1) + ' · ' + kind + (source ? ' · из «' + source.title + '»' : '')
        visible.push({ ...editorField(key)!, label })
      })
    }
    for (const id of speakerCatalog(draft).ids) {
      const prefix = speakerPrefix(id)
      const name = textAt(draft, prefix + 'name', fields[prefix + 'name']?.value ?? '') || 'Без имени'
      for (const [part, label] of Object.entries(speakerLabels)) {
        const field = editorField(prefix + part)
        if (field) visible.push({ ...field, label: label + ' · ' + name })
      }
    }
    for (const tour of tourList(draft)) {
      if (section === 'excursions') {
        visible.push(...tourFields(tour).filter(field => /\.(title|cover|summary)$/.test(field.key)))
      } else if (section === 'tour-' + tour.slug) {
        visible.push(...tourFields(tour))
      }
    }
    return visible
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
    const visible = list.filter(field => !field.key.startsWith('site.content.company.vacancies.') && !field.key.startsWith(historyPrefix))
    for (const entry of companyHistory(draft).current) {
      const label = 'История · ' + entry.year + (entry.hidden ? ' (скрыто)' : '')
      for (const part of ['year', 'text']) {
        const field = editorField(entry.prefix + part)
        if (field) visible.push({ ...field, label: label + (part === 'year' ? ' · Год' : ' · Описание') })
      }
    }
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
      const value = fieldValue({ content: draft, urls }, 'card.' + d.slug + '.photo', d.image).split('#cms=')[0]
      const videoKey = mediaVideoKey(key)
      const clip = placementVideo(draft, key, videoKey)
      const marker = clip?.motion ? ' · анимация' : clip ? ' · видео' : ''
      list.push({ key, section, label: 'Направления · ' + name + marker, value, photo: true, videoKey })
    }
    sliderItems('home', draft).forEach(({ photoKey, titleKey, project }, i) => {
      const field = lookupSlideField(photoKey)!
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
  const project = section.startsWith('project-') ? projectBySlug(draft, section.slice(8)) : undefined
  if (!project) return list
  if (customSlug.test(project.slug)) {
    for (const prop of Object.keys(projectLabels)) list.push(editorField(projectPrefix(project.slug) + prop)!)
  }

  const data = projectCase(project)
  const tags = projectTags(project, draft)
  const builtIn = new Set(data.facts.flatMap(({ key }) => [key, key + 'Note']))
  const result = list.filter(f => !builtIn.has(f.key) && !f.key.startsWith(tags.prefix) && !f.key.startsWith(data.galleryPrefix)
    && !f.key.startsWith('site.content.projects.' + project.slug + '.images.'))
  tags.items.filter(tag => !tag.removed).forEach(({ key }, i) => {
    result.push({ ...editorField(key)!, label: 'Вид работ ' + (i + 1) })
  })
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
  processPhoto0: '/brand/tours/cutting.jpg',
  processPhoto1: '/projects/krasnaya/2.jpg',
  processPhoto2: '/brand/tours/design.jpg',
  regions: '10+', regionsLabel: 'регионов',
  years: '16', yearsLabel: 'лет в рекламе',
  projects: '80 000+', projectsLabel: 'реализованных проектов',
})) add('site.company.' + name, value, 'company')

add('site.home.detailAlt', 'Навигация ЖК «Good Life»', 'home', 'Описание фотографии интерьера')
const speakerLabels: Record<string, string> = { name: 'ФИО', role: 'Должность', company: 'Компания', photo: 'Портрет' }
add('site.excursions.leaders', 'Кто ведёт экскурсию', 'excursions', 'Спикеры · заголовок в программе')
for (const [id, speaker] of Object.entries(speakers)) {
  const prefix = 'site.speaker.' + id + '.'
  add(prefix + 'name', speaker.name, 'excursions', 'ФИО · ' + speaker.name)
  add(prefix + 'role', speaker.role, 'excursions', 'Должность · ' + speaker.name)
  add(prefix + 'company', 'Реклама59', 'excursions', 'Компания · ' + speaker.name)
  add(prefix + 'photo', tourPhoto(id), 'excursions', 'Портрет · ' + speaker.name)
}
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
  ]
}

export function editorSections(draft: CmsContent) {
  const current = { ...sections }
  // Reinsert print pages in the same order as the editable catalog.
  for (const item of printTypes) delete current['print-' + item.slug]
  for (const { id, slug, hidden } of printCatalog(draft, 'editor')) {
    const key = printTitleKey(id)
    current['print-' + slug] = {
      name: 'Печать · ' + (textAt(draft, key, fields[key]?.value ?? '') || 'Без названия') + (hidden ? ' (скрыт)' : ''),
      path: printPath + '/' + slug,
    }
  }
  for (const { slug, title } of allProjects(draft)) {
    const state = projectState(draft, slug)
    const key = 'project-' + slug
    if (state === 'deleted') delete current[key]
    else current[key] = {
      name: 'Проект · ' + (textAt(draft, projectPrefix(slug) + 'title', title) || 'Без названия') + (state === 'hidden' ? ' (скрыт)' : ''),
      path: '/projects/' + slug,
    }
  }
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
  for (const [name, value] of Object.entries({ title: d.menu, summary: d.short, photo: d.guide?.cover ?? d.image, link: '/directions/' + d.slug })) {
    add(`card.${d.slug}.${name}`, value, section, ({ title: 'Название в каталоге и меню', summary: 'Описание карточки', photo: 'Обложка направления', link: 'Ссылка карточки' })[name])
  }
  add(`site.direction.${d.slug}.title`, d.title, section, 'Заголовок страницы')
  add(`site.direction.${d.slug}.text`, d.text, section, 'Описание услуги')
  d.points.forEach((value, i) => add(`site.direction.${d.slug}.points.${i}`, value, section))
  if (!d.guide) continue
  const prefix = 'site.direction.' + d.slug + '.'
  add(prefix + (d.slug === 'print' ? 'types' : 'offer'), d.guide.offer, section, 'Заголовок блока услуг')
  d.guide.services.forEach(([name, text, photo], i) => {
    add(prefix + 'service.' + i + '.text', text, section, 'Описание · ' + name)
    add(prefix + 'service.' + i + '.photo', photo, section, 'Фото · ' + name)
  })
  d.guide.steps.forEach(([name, text], i) => {
    add(prefix + 'step.' + i + '.title', name, section, 'Этап ' + (i + 1) + ' · заголовок')
    add(prefix + 'step.' + i + '.text', text, section, 'Этап ' + (i + 1) + ' · описание')
  })
  add(prefix + 'brief', d.guide.brief, section, 'Что подготовить для расчёта')
}
function printPageFields({ slug, about, materials, guide, tips }: PrintType): Field[] {
  const section = 'print-' + slug
  const prefix = 'site.print.' + slug + '.'
  const result: Field[] = []
  function item(key: string, value: string, label = value, photo = false) {
    result.push({ key, value, section, label, photo })
  }
  item(prefix + 'what', 'Что это')
  item(prefix + 'about', about, 'Что это · описание')
  item(prefix + 'materials', 'Материалы')
  item(prefix + 'guide', guide)
  for (const id of materials) {
    const key = materialPrefix(slug) + id + '.'
    const [title, description] = samples[id]
    item(key + 'title', title)
    item(key + 'text', description, 'Описание · ' + title)
    item(key + 'photo', '/brand/print/' + id + '.jpg', 'Фото · ' + title, true)
  }
  tips.forEach(([title, description], i) => {
    item(prefix + 'tip.' + i + '.title', title)
    item(prefix + 'tip.' + i + '.text', description, 'Описание · ' + title)
  })
  return result
}
printTypes.forEach((page, index) => {
  sections['print-' + page.slug] = { name: 'Печать · ' + fields[printTitleKey(index)].value, path: printPath + '/' + page.slug }
  for (const item of printPageFields(page)) fields[item.key] = item
})
// Shared samples use the existing photo and typography editors.
for (const item of printPageFields(printTemplate('library', sampleIds))) {
  if (item.key.includes('.material.')) fields[item.key] = item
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
  'hero.title': 'Направления', 'hero.summary': 'Оформляем пространства, печатаем и размещаем рекламу. Выберите свою задачу, чтобы посмотреть примеры и узнать, с чего начать.',
  'hero.action': 'Обсудить проект', 'hero.link': '/contacts', 'hero.photo': '/brand/company-workshop.png', 'catalog.title': 'Что мы делаем',
  'site.directions.brief': 'Что подготовить', 'site.directions.portfolioLink': 'Проекты',
})) add(key, value, 'directions')
for (const [name, value] of Object.entries({
  heading: DEFAULT_CONTENT.form.heading, note: DEFAULT_CONTENT.form.note, name: 'Ваше имя', phone: 'Телефон',
  submit: 'Перезвоните мне', namePlaceholder: 'Как к вам обращаться?', phonePlaceholder: '+7 (___) ___-__-__',
  phoneError: 'Проверьте номер. Например, +7 (912) 345-67-89',
})) add('form.' + name, value, 'form')

// Static slide fields may have their own legacy copy. New projects inherit
// their current CMS fields until this specific placement gets an override.
function lookupSlideField(key: string): (Field & { source?: string }) | undefined {
  const builtIn = slideFields.get(key)
  if (builtIn || !key.includes('p-')) return builtIn
  const company = /^site\.company\.slide\.(p-[a-f0-9]{12})$/.exec(key)
  const match = /^(site\.(?:home\.featured|company\.slider|direction\.[\w-]+\.slider|studio\.[\w-]+\.portfolio)\.)(?:project-)?(p-[a-f0-9]{12})\.(title|client|description|format|link|photo)$/.exec(key)
  if (!match && !company) return
  const slug = company?.[1] ?? match![2]
  const prop = match?.[3] ?? 'title'
  const photo = prop === 'photo'
  const source = prop === 'description' ? 'text' : prop === 'format' ? 'category' : photo ? 'cover' : prop
  return {
    key, section: key.split('.')[1], photo, label: prop === 'link' ? 'Ссылка на проект' : projectLabels[source],
    value: prop === 'link' ? '/projects/' + slug : '',
    source: prop === 'link' ? undefined : projectPrefix(slug) + source,
    videoKey: photo ? key.slice(0, -5) + 'video' : undefined,
  }
}

export function isSlidePhoto(key: string) {
  return !!lookupSlideField(key)?.photo
}

export function fieldValue(snapshot: SiteSnapshot, key: string, fallback?: string): string {
  const value = snapshot.content[key]
  if (typeof value === 'string') return value
  if (value?.projectPhoto) {
    const source = projectLinkMode(key) === 'linked' && !photoProject(value.projectPhoto, snapshot.content)
      ? undefined : resolveProjectPhoto(snapshot.content, key, value.projectPhoto)
    if (source) {
      const src = fieldValue(snapshot, source).split('#cms=')[0]
      if (src) return src + '#cms=' + encodeURIComponent(key)
    }
  }
  const slide = lookupSlideField(key)
  const dynamic = extraStepField.test(key) || customSignField.test(key) || key.startsWith('site.tour.') || key.startsWith('site.excursions.gallery.') || key.startsWith('site.print.p-') || key.startsWith('site.direction.print.service.p-')
  const field = slide ?? (dynamic ? editorField(key) : fields[key])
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
