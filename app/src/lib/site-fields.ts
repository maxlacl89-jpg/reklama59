import { useCallback } from 'react'
import { DEFAULT_CONTENT, DIRECTIONS, PROJECTS } from '@/data/content'
import copy from '@/data/site-copy.json'
import { useSiteSnapshot } from './site-cms'
import type { SiteSnapshot } from './site-cms'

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
for (const p of PROJECTS) {
  const section = 'project-' + p.slug
  sections[section] = { name: 'Проект · ' + p.title, path: '/projects/' + p.slug }
  p.images.forEach((value, i) => add(`site.project.${p.slug}.images.${i}`, value, section, 'Галерея · фото ' + (i + 1)))
  p.tags.forEach((value, i) => add(`site.project.${p.slug}.tags.${i}`, value, section))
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

