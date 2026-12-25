import { constructionKey, constructionTypes } from '@/data/advertising'
import copy from '@/data/site-copy.json'
import { textAt, type CmsContent, type CmsPatch } from './site-cms'
import { orderedSlugs } from './item-order'
import { validQuantity, type Cart } from './metal'

export const catalogOrder = 'site.advertising.catalogOrder'
export const groupOrder = 'site.advertising.groupOrder'
export const signKey = (slug: string) => 'site.advertising.' + slug
export const customSignField = /^site\.advertising\.c-[0-9a-f]{12}\.(title|text|photo)$/
export const customSignGroup = /^site\.advertising\.g-[0-9a-f]{12}$/
const groupIds = ['facade', 'city', 'event']
const originals = new Map<string, typeof constructionTypes[number]>(constructionTypes.map(item => [item.slug, item]))
export const signFields = new Set([
  ...groupIds.map(signKey),
  ...constructionTypes.flatMap(item => [constructionKey(item, 'photo'), constructionKey(item, 'title'), constructionKey(item, 'text')]),
])

export function signId(prefix: 'c' | 'g') {
  return prefix + '-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), n => n.toString(16).padStart(2, '0')).join('')
}

export function signage(content: CmsContent) {
  const keys = Object.keys(content)
  const customGroups = keys.filter(key => customSignGroup.test(key)).map(key => key.split('.')[2])
  const groups = orderedSlugs(content, groupOrder, [...groupIds, ...customGroups].map(slug => {
    const key = signKey(slug)
    const title = textAt(content, key, (copy as Record<string, string>)[key] || '').trim()
    return { slug, title, key, hidden: content[key + '.hidden'] === '1' }
  }).filter(group => group.title && content[group.key + '.deleted'] !== '1'))

  // Names and photo overrides can be reset independently of an item's identity.
  const custom = keys.filter(key => /^site\.advertising\.c-[0-9a-f]{12}\.created$/.test(key)).map(key => key.split('.')[2])
  const items = orderedSlugs(content, catalogOrder, [...originals.keys(), ...custom].map(slug => {
    const base = originals.get(slug)
    const key = signKey(slug) + '.'
    const get = (part: string, fallback = '') => textAt(content, key + part, fallback).trim()
    const ids = new Set(get('groups', base?.group).split(','))
    const assigned = groups.filter(g => ids.has(g.slug))
    const hidden = content[key + 'hidden'] === '1'
    const deleted = content[key + 'deleted'] === '1'
    const source = base ?? originals.get(get('source'))
    const price = Number(get('price'))
    return {
      slug, key, title: get('title') || base?.title || 'Без названия', text: get('text', base?.text),
      groups: assigned.map(group => group.slug), hidden, deleted,
      visible: !hidden && !deleted && assigned.some(group => !group.hidden),
      price: price > 0 && Number.isFinite(price) ? price : 0, from: get('from') === '1',
      unit: get('unit'), timing: get('timing'), materials: get('materials'),
      source: source?.slug, photo: source?.photo || '',
    }
  }))
  return { groups, items }
}

export type SignData = ReturnType<typeof signage>
export type SignItem = SignData['items'][number]
export type SignGroup = SignData['groups'][number]

export function priceLabel(item: SignItem) {
  if (!item.price) return 'Цена по запросу'
  return (item.from ? 'от ' : '') + item.price.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₽' + (item.unit ? ' / ' + item.unit : '')
}

export type SignLine = { id: string; item: SignItem; quantity: number }

export function signLines(items: SignItem[], cart: Cart): SignLine[] {
  return items.filter(item => item.visible && validQuantity(cart[item.slug], item.unit))
    .map(item => ({ id: item.slug, item: { ...item, unit: item.unit || 'шт.' }, quantity: cart[item.slug] }))
}

export function signOrderText(lines: SignLine[]) {
  const title = 'Рекламные конструкции'
  const rows = lines.map(({ item, quantity }) => {
    const name = item.title.replace(/\s+/g, ' ').trim()
    const amount = String(quantity).replace('.', ',') + ' ' + (item.unit || 'шт.')
    return name + ' — ' + amount
  })
  const message = [title, ...rows].join('\n')
  // Keep the entire selection even if the form has to offer the email fallback.
  return message.length <= 600 ? message : [title, ...rows.map(row => row.replace(' — ', ' ×'))].join('\n')
}

export function signSummary(lines: SignLine[]) {
  return priceSummary(lines.map(({ item, quantity }) => ({ price: item.price, from: item.from, quantity })))
}

export function priceSummary(lines: { price: number; from?: boolean; quantity: number }[]) {
  const priced = lines.filter(line => line.price > 0)
  if (!priced.length) return { label: 'Стоимость', value: 'По запросу' }
  const sum = priced.reduce((n, { price, quantity }) => n + Math.round(price * quantity * 100), 0) / 100
  return {
    label: priced.length === lines.length ? 'Предварительно' : 'Без позиций по запросу',
    value: (priced.some(line => line.from) ? 'от ' : '') + sum.toLocaleString('ru-RU') + ' ₽',
  }
}

export function transferGroup(data: SignData, slug: string, target: string): CmsPatch {
  const affected = data.items.filter(i => i.groups.includes(slug))
  if (affected.length && !data.groups.some(g => g.slug !== slug && g.slug === target)) throw Error('Выберите категорию для переноса товаров.')
  const patch: CmsPatch = { [signKey(slug) + '.deleted']: '1', [groupOrder]: data.groups.filter(g => g.slug !== slug).map(g => g.slug).join(',') }
  for (const item of affected) {
    patch[item.key + 'groups'] = [...new Set(item.groups.map(id => id === slug ? target : id))].join(',')
  }
  return patch
}

export type SignOperation = 'hide' | 'show' | 'delete' | 'restore' | 'assign' | 'append'
export function signBatch(items: SignItem[], operation: SignOperation, group?: string): CmsPatch {
  const patch: CmsPatch = {}
  for (const item of items) {
    const key = item.key
    if (operation === 'hide' || operation === 'show') patch[key + 'hidden'] = operation === 'hide' ? '1' : undefined
    if (operation === 'delete') patch[key + 'deleted'] = '1'
    if (operation === 'restore') {
      patch[key + 'deleted'] = undefined
      patch[key + 'hidden'] = '1'
    }
    if (group && operation === 'assign') patch[key + 'groups'] = group
    if (group && operation === 'append') patch[key + 'groups'] = [...new Set([...item.groups, group])].join(',')
  }
  return patch
}
