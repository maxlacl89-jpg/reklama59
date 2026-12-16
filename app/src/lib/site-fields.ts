import { useCallback } from 'react'
import { DEFAULT_CONTENT, DIRECTIONS, PROJECTS } from '@/data/content'
import copy from '@/data/site-copy.json'
import { useSiteSnapshot } from './site-cms'
import type { CmsContent, SiteSnapshot } from './site-cms'

export interface Field {
  key: string
  section: string
  label: string
  value: string
  photo: boolean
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
  articles: { name: 'Статьи', path: '/articles' },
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
    /^site\.content\.form\./.test(key) || /\.(newTitle|newText|newDate|newTag|historyDefault|notePlaceholder)$/.test(key)) delete fields[key]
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
    factPrefix: prefix + 'facts.',
    facts: (projectFacts[slug] ?? []).map(([value, label], i) => ({
      key: prefix + keys[i], value, label,
    })),
  }
}

for (const p of PROJECTS) {
  const section = 'project-' + p.slug
  sections[section] = { name: 'Проект · ' + p.title, path: '/projects/' + p.slug }
  const { coverKey, images, galleryPrefix, facts } = projectCase(p)
  add(coverKey, p.slug === 'may9' ? '/projects/may9/2.jpg' : p.cover, section, 'Обложка проекта')
  images.forEach((value, i) => add(galleryPrefix + i, value, section, 'Галерея · фото ' + (i + 1)))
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
  return { keys: [...defaults, ...added.map(id => factPrefix + id)], nextKey: factPrefix + next }
}

export function editorField(key: string): Field | undefined {
  if (fields[key]) return fields[key]
  const fact = /^site\.project\.([\w-]+)\.facts\.(\d+)(Note)?$/.exec(key)
  if (fact && sections['project-' + fact[1]]) {
    const label = (fact[3] ? 'Подпись к показателю ' : 'Показатель ') + fact[2]
    return { key, section: 'project-' + fact[1], photo: false, label, value: '' }
  }
  const image = /^site\.project\.([\w-]+)\.images\.(\d+)$/.exec(key)
  if (image && sections['project-' + image[1]]) {
    return { key, section: 'project-' + image[1], photo: true, label: 'Фото проекта', value: '' }
  }
}

export function pageFields(section: string, draft: CmsContent) {
  const groups = new Set([section, 'shared', 'form'])
  const list = Object.values(fields).filter(f => groups.has(f.section) ||
    (section === 'directions' && f.key.startsWith('card.')))
  const project = PROJECTS.find(p => 'project-' + p.slug === section)
  if (!project) return list

  const data = projectCase(project)
  const builtIn = new Set(data.facts.flatMap(({ key }) => [key, key + 'Note']))
  const result = list.filter(f => !builtIn.has(f.key))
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

add('site.home.detailPhoto', '/projects/goodlife/2.jpg', 'home', 'Первый экран · интерьер')
add('site.home.detailAlt', 'Навигация ЖК «Good Life»', 'home', 'Описание фотографии интерьера')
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
for (const [key, value] of Object.entries({
  'hero.title': 'Направления', 'hero.summary': 'Проектируем, производим и монтируем рекламу. Оформляем предприятия, магазины и городские пространства, брендируем транспорт и размещаем рекламу.',
  'hero.action': 'Обсудить проект', 'hero.link': '/contacts', 'hero.photo': '/projects/krasnaya/1.jpg', 'catalog.title': 'Что мы делаем',
})) add(key, value, 'directions')
for (const [name, value] of Object.entries({
  heading: DEFAULT_CONTENT.form.heading, note: DEFAULT_CONTENT.form.note, name: 'Ваше имя *', phone: 'Телефон *',
  submit: 'Открыть черновик письма', instructions: 'Проверьте и отправьте письмо в почтовом приложении. Если оно не открылось, напишите нам на',
  namePlaceholder: 'Иван', phonePlaceholder: '+7 (___) ___-__-__', nameError: 'Укажите имя', phoneError: 'Укажите корректный телефон',
  subject: 'Заявка на звонок с сайта Реклама59',
})) add('form.' + name, value, 'form')

export function fieldValue(snapshot: SiteSnapshot, key: string, fallback = fields[key]?.value ?? (copy as Record<string, string>)[key] ?? '') {
  const value = snapshot.content[key]
  if (typeof value === 'string') return value
  if (!value) return snapshot.annotate && fields[key]?.photo ? fallback + '#cms=' + encodeURIComponent(key) : fallback
  // Keep the field identity when several placements use the same source photo.
  const src = (value.object && snapshot.urls[value.object]) || fallback
  return src ? src + '#cms=' + encodeURIComponent(key) : ''
}

export function useSiteValue() {
  const snapshot = useSiteSnapshot()
  return useCallback((key: string, fallback?: string) => fieldValue(snapshot, key, fallback), [snapshot])
}
