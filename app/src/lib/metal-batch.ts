import { availability, metalKey, type Stock } from '@/data/metal'
import { catalog, metalGroups, validPrice } from './metal'
import type { CmsContent, CmsPatch } from './site-cms'

export const priceModes = {
  keep: 'Не менять',
  up: 'Повысить на %',
  down: 'Снизить на %',
  add: 'Прибавить ₽',
  subtract: 'Вычесть ₽',
  set: 'Установить цену',
}

export type BatchEdit = {
  mode: keyof typeof priceModes
  amount: string
  stock: Stock | ''
  group: string
  visibility: 'show' | 'hide' | ''
  includeHidden: boolean
}

export const initialBatch: BatchEdit = {
  mode: 'keep', amount: '', stock: '', group: '', visibility: '', includeHidden: true,
}

export function selectResults(selected: string[], results: string[], checked: boolean) {
  const ids = new Set(selected)
  for (const id of results) {
    if (checked) ids.add(id)
    else ids.delete(id)
  }
  return [...ids]
}

// Work in kopecks and hundredths of a percent. Round only the final price.
function newPrice(price: number, mode: BatchEdit['mode'], amount: number) {
  const cents = Math.round(price * 100)
  const value = Math.round(amount * 100)
  switch (mode) {
    case 'keep': return price
    case 'set': return value / 100
    case 'add': return (cents + value) / 100
    case 'subtract': return (cents - value) / 100
    case 'up':
    case 'down': return Math.round(cents * (10000 + (mode === 'up' ? value : -value)) / 10000) / 100
  }
}

export function planMetalBatch(content: CmsContent, slugs: string[], edit: BatchEdit) {
  const groups = metalGroups(content, true)
  const target = groups.find(g => g.id === edit.group)
  const selected = new Set(slugs)
  const amount = edit.amount.trim().replace(',', '.')
  let error = ''
  if (edit.mode !== 'keep' && (!/^\d+(?:\.\d{1,2})?$/.test(amount) || !validPrice(Number(amount)))) {
    error = 'Введите положительное число с точностью до двух знаков после запятой.'
  } else if (edit.group && !target) error = 'Категория больше недоступна.'
  else if (edit.stock && !Object.hasOwn(availability, edit.stock)) error = 'Выберите статус наличия.'

  const patch: CmsPatch = {}
  const undo: CmsPatch = {}
  function set(key: string, value?: string) {
    const old = content[key]
    if (old === value || typeof old === 'object') return
    patch[key] = value
    undo[key] = old
  }

  // Search results can contain only a subset of the sizes. Always resolve the
  // selected products from the full editable catalog, never from their previews.
  const rows = catalog(content, true).filter(item => selected.has(item.slug)).map(item => {
    const key = metalKey(item.slug)
    const group = groups.find(g => g.id === String(item.group))!
    const nextGroup = target ?? group
    const hidden = content[key + 'hidden'] === '1'
    const nextHidden = edit.visibility ? edit.visibility === 'hide' : hidden
    if (edit.visibility === 'show' && item.options.every(option => option.hidden)) {
      error ||= 'У товара «' + item.title + '» скрыты все размеры. Сначала откройте хотя бы один размер в карточке товара.'
    }
    if (group.id !== nextGroup.id) set(key + 'group', nextGroup.id)
    if (hidden !== nextHidden) set(key + 'hidden', nextHidden ? '1' : undefined)
    const sizes = item.options.map(option => {
      const included = !option.hidden || edit.includeHidden
      const price = included ? newPrice(option.price, edit.mode, Number(amount)) : option.price
      const stock = included && edit.stock ? edit.stock : option.stock
      const prefix = key + option.code + '.'
      if (!validPrice(price)) {
        error ||= 'Цена за пределами диапазона от 0,01 до 99 999 999 ₽. Проверьте товар «' + item.title + '»' +
          (option.size ? ', размер ' + option.size : '') + '.'
      }
      if (price !== option.price) set(prefix + 'price', String(price))
      if (stock !== option.stock) set(prefix + 'stock', stock)
      return { option, price, stock, included, changed: price !== option.price || stock !== option.stock }
    })
    const changed = group.id !== nextGroup.id || hidden !== nextHidden || sizes.some(size => size.changed)
    return { item, group, nextGroup, hidden, nextHidden, sizes, changed }
  })
  if (rows.length !== selected.size) error = 'Список товаров изменился. Проверьте выделение.'
  return {
    rows, error,
    patch: error ? {} as CmsPatch : patch,
    undo: error ? {} as CmsPatch : undo,
    changed: error ? 0 : rows.filter(row => row.changed).length,
    variants: error ? 0 : rows.reduce((sum, row) => sum + row.sizes.filter(s => s.changed).length, 0),
  }
}

export type BatchPlan = ReturnType<typeof planMetalBatch>
