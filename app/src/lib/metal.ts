import { availability, metalKey, metals, type Metal, type Option, type Stock } from '@/data/metal'
import { DEFAULT_CONTENT } from '@/data/content'
import { textAt, type CmsContent, type CmsPatch } from './site-cms'
import { orderedIds, orderedSlugs } from './item-order'

export const metalOrder = 'site.production.metalOrder'
export const lineId = (item: Metal, option: Option) => item.slug + '.' + option.code
export type Line = { item: Metal; option: Option; id: string; quantity: number }
export type Cart = Record<string, number>

export const groupOrder = 'site.production.productOrder'
export const groupKey = (id: string) => 'site.production.group.' + id + '.'
export const customGroupField = /^site\.production\.group\.(g-[\da-f]{12})\.title$/
export const customMetalField = /^site\.production\.metal\.(m-[\da-f]{12})\.(title|photo|description)$/
export const units = ['', 'т', 'кг', 'м²', 'м', 'шт.', 'уп.'] as const
export type Group = { id: string; key: string; title: string; hidden: boolean }

export function newId(prefix: 'g' | 'm' | 's') {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return prefix + '-' + Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
}

export function metalGroups(content: CmsContent, editing = false): Group[] {
  // Retain original numeric IDs and text keys even when a category is removed.
  const defaults = DEFAULT_CONTENT.production.metalProducts
  const ids = [...defaults.keys()].map(String)
  for (const key of Object.keys(content)) {
    const match = customGroupField.exec(key)
    if (match) ids.push(match[1])
  }
  return orderedIds(content, groupOrder, ids).flatMap(id => {
    const prefix = groupKey(id)
    const hidden = content[prefix + 'hidden'] === '1'
    if (content[prefix + 'deleted'] === '1' || (hidden && !editing)) return []
    const key = id.startsWith('g-') ? prefix + 'title' : 'site.content.production.metalProducts.' + id
    const title = textAt(content, key, '').trim() || defaults[Number(id)] || 'Без названия'
    return [{ id, title, hidden, key }]
  })
}

export function removeGroup(content: CmsContent, id: string, target?: string): CmsPatch {
  const groups = metalGroups(content, true)
  const affected = catalog(content, true).filter(item => String(item.group) === id)
  if (affected.length && (!target || target === id || !groups.some(g => g.id === target))) {
    throw new Error('Выберите другую категорию для переноса товаров.')
  }
  const patch: CmsPatch = { [groupKey(id) + 'deleted']: '1' }
  for (const item of affected) patch[metalKey(item.slug) + 'group'] = target
  return patch
}

export function validPrice(value: number) {
  return value > 0 && value <= 99999999 && Math.round(value * 100) / 100 === value
}

export function catalog(content: CmsContent, editing = false): Metal[] {
  const groups = new Set(metalGroups(content, editing).map(g => g.id))
  const products = [...metals]
  const added = new Map<string, Option[]>()
  for (const key of Object.keys(content)) {
    const product = customMetalField.exec(key)
    if (product?.[2] === 'title') products.push({
      slug: product[1], title: 'Без названия', group: '', description: '', unit: '', dimension: 'Размер, мм', options: [],
    })
    const size = /^site\.production\.metal\.([\w-]+)\.(s-[\da-f]{12})\.price$/.exec(key)
    if (size) {
      const options = added.get(size[1]) ?? []
      options.push({ code: size[2], size: '', price: 0, stock: 'order' })
      added.set(size[1], options)
    }
  }
  return orderedSlugs(content, metalOrder, products).flatMap(item => {
    const key = metalKey(item.slug)
    const group = textAt(content, key + 'group', String(item.group))
    if (!groups.has(group) || content[key + 'deleted'] === '1' || (!editing && content[key + 'hidden'] === '1')) return []
    const options = new Map([...item.options, ...(added.get(item.slug) ?? [])].map(o => [o.code, o]))
    const resolved = orderedIds(content, key + 'sizes', [...options.keys()]).flatMap(code => {
      const option = options.get(code)!
      const prefix = key + code + '.'
      const hidden = content[prefix + 'hidden'] === '1'
      if (content[prefix + 'deleted'] === '1' || (!editing && hidden)) return []
      const value = Number(content[prefix + 'price'])
      const price = validPrice(value) ? value : option.price
      if (!validPrice(price)) return []
      const saved = textAt(content, prefix + 'stock', '')
      const stock = Object.hasOwn(availability, saved) ? saved as Stock : option.stock
      const spec = (name: string, fallback = '') => textAt(content, prefix + name, fallback).trim()
      return [{ ...option, stock, price, hidden, size: spec('size', option.size),
        steel: spec('steel', option.steel), standard: spec('standard', option.standard), finish: spec('finish', option.finish) }]
    })
    if (!resolved.length) return []
    return [{
      ...item, options: resolved, group: group.startsWith('g-') ? group : Number(group),
      title: textAt(content, key + 'title', '').trim() || item.title,
      description: textAt(content, key + 'description', item.description),
      article: textAt(content, key + 'article', item.article ?? ''),
      dimension: textAt(content, key + 'dimension', item.dimension) || 'Размер, мм',
      unit: units.find(unit => content[key + 'unit'] === unit) ?? item.unit,
      from: textAt(content, key + 'from', item.from ? '1' : '0') === '1',
    }]
  })
}

export function saveMetal(previous: Metal | undefined, item: Metal, hidden: boolean): CmsPatch {
  if (!item.title.trim()) throw new Error('Укажите название товара.')
  if (!item.options.length) throw new Error('Укажите хотя бы один вариант товара.')
  if (!hidden && !item.options.some(o => !o.hidden)) throw new Error('Покажите хотя бы один размер или снимите флажок «Показывать на сайте».')
  const prefix = metalKey(item.slug)
  const patch: CmsPatch = {}
  function set(key: string, value: string, old?: string) {
    if (value !== old) patch[prefix + key] = value
  }
  if (!previous) set('title', item.title.trim())
  set('group', String(item.group), previous && String(previous.group))
  set('article', item.article?.trim() || '', previous?.article || '')
  set('dimension', item.dimension.trim() || 'Размер, мм', previous?.dimension)
  set('unit', item.unit, previous?.unit)
  set('from', item.from ? '1' : '0', previous?.from ? '1' : '0')
  patch[prefix + 'hidden'] = hidden ? '1' : undefined
  const seen = new Set<string>()
  for (const o of item.options) {
    const size = o.size.trim()
    if (!size && item.options.length > 1) throw new Error('Укажите размер для каждого варианта.')
    const normalized = sizeKey(size)
    if (seen.has(normalized)) throw new Error('Размер «' + size + '» повторяется. Уточните обозначение.')
    seen.add(normalized)
    if (!validPrice(o.price)) throw new Error('Укажите цену от 0,01 до 99 999 999 ₽ с точностью до копеек.')
    const old = previous?.options.find(x => x.code === o.code)
    for (const prop of ['size', 'steel', 'standard', 'finish'] as const) {
      set(o.code + '.' + prop, o[prop]?.trim() || '', old?.[prop] || '')
    }
    set(o.code + '.price', String(o.price), old && String(old.price))
    set(o.code + '.stock', o.stock, old?.stock)
    if (!!old?.hidden !== !!o.hidden) patch[prefix + o.code + '.hidden'] = o.hidden ? '1' : undefined
  }
  const codes = item.options.map(o => o.code)
  if (codes.join(',').length > 4000) throw new Error('Слишком много размеров. Разделите товар на две карточки.')
  set('sizes', codes.join(','), previous?.options.map(o => o.code).join(','))
  for (const old of previous?.options ?? []) {
    if (!codes.includes(old.code)) patch[prefix + old.code + '.deleted'] = '1'
  }
  return patch
}

const normalize = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[xх×*]/g, '×')
  .replace(/aisi\s*(\d)/g, 'aisi$1').replace(/\./g, ',').replace(/\s*×\s*/g, '×')

export const sizeKey = (size: string) => normalize(size).replace(/\s/g, '')

export function matchOptions(item: Metal, query: string, ready: boolean) {
  const words = normalize(query.trim()).split(/\s+/)
  return item.options.filter(o => {
    if (ready && o.stock !== 'ready') return false
    const source = normalize([item.title, item.article, item.description, o.size, o.steel, o.standard, o.finish].join(' '))
    return words.every(word => source.includes(word))
  })
}
export function firstOption(options: Option[]) {
  return options.reduce((best, o) => o.price < best.price || (o.price === best.price && o.stock === 'ready') ? o : best)
}
export const minPrice = (options: Option[]) => firstOption(options).price

// Free-form construction units default to whole pieces. Only measurements allow fractions.
export const fractional = (unit: string) => /^(?:кг|г|т|м|м²|м2|м³|м3|кв\.?\s*м|пог\.?\s*м)\.?$/i.test(unit.trim())

export function validQuantity(n: number, unit: string) {
  return n > 0 && n <= 99999 && (fractional(unit) ? Math.round(n * 1000) / 1000 === n : Number.isInteger(n))
}

export function linesOf(items: Metal[], cart: Cart): Line[] {
  return items.flatMap(item => item.options.flatMap(option => {
    const id = lineId(item, option)
    const quantity = cart[id]
    return validQuantity(quantity, item.unit) ? [{ item, option, id, quantity }] : []
  }))
}

export function total(lines: Line[]) {
  return lines.reduce((sum, line) => sum + Math.round(line.quantity * line.option.price * 100), 0) / 100
}

// Short callback messages group sizes. The catalog order form keeps full specifications.
export function orderText(lines: Line[], limit = 600) {
  const details = ['Металлопрокат', ...lines.map(({ item, option, quantity }) => {
    const size = option.size && option.size + ' мм'
    return [item.title, size, option.steel].filter(Boolean).join(' · ') + ' — ' +
      String(quantity).replace('.', ',') + ' ' + (item.unit || 'ед.')
  })].join('\n')
  if (details.length <= limit) return details
  const groups = new Map<string, string[]>()
  for (const { item, option, quantity } of lines) {
    const parts = groups.get(item.slug) ?? []
    parts.push((option.size ? option.size + '=' : '') + String(quantity).replace('.', ','))
    groups.set(item.slug, parts)
  }
  const message = ['Металлопрокат (мм=количество)', ...[...groups].map(([slug, parts]) => {
    const { item } = lines.find(line => line.item.slug === slug)!
    return item.title + ' (' + (item.unit || 'ед.') + '): ' + parts.join('; ')
  })].join('\n')
  if (message.length <= limit) return message
  // For large lists only, shorten repeated product attributes and whitespace.
  return message.replace(/ нержавеющ(ий|ая|ие)/g, ' нерж.')
    .replaceAll('электросварная', 'эл/св.').replaceAll('профильная', 'проф.')
    .replaceAll('; ', ';').replaceAll(' (', '(').replaceAll('): ', '):')
}
