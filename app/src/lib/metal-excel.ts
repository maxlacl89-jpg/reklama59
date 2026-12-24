import { availability, metalKey, type Metal, type Stock } from '@/data/metal'
import { lineId, validPrice, type Group } from './metal'
import type { CmsContent, CmsPatch } from './site-cms'

// Neither article numbers nor positions in the sorted catalog uniquely identify a size.
export function priceRows(content: CmsContent, items: Metal[], groups: Group[]) {
  const categories = new Map(groups.map(g => [g.id, g]))
  return items.flatMap(item => {
    const group = categories.get(String(item.group))
    const hidden = content[metalKey(item.slug) + 'hidden'] === '1'
    return item.options.map(option => ({
      id: lineId(item, option), slug: item.slug, code: option.code,
      title: item.title, article: item.article ?? '', category: group?.title ?? '',
      size: option.size || 'Без размера', unit: item.unit || '—', dimension: item.dimension,
      steel: option.steel ?? '', standard: option.standard ?? '', finish: option.finish ?? '',
      from: item.from ? 'от' : 'точная',
      visibility: group?.hidden ? 'Категория скрыта' : hidden ? 'Товар скрыт' : option.hidden ? 'Размер скрыт' : 'На сайте',
      price: option.price, stock: option.stock,
    }))
  })
}

export type PriceRow = ReturnType<typeof priceRows>[number]
export type SheetRow = {
  line: number; id: string; title: string; size: string; unit: string; steel: string
  price: string | number; stock: string; originalPrice: string | number; originalStock: string
  invalid?: string
}
export type ExcelChange = { line: number; item: PriceRow; price: number; stock: Stock }
export type Addition = {
  tab: 'Категории' | 'Товары' | 'Размеры'
  line: number
  fields: (string | number)[]
  invalid?: string
}
export type ImportFile = { rows: SheetRow[]; additions: Addition[] }
export type ExcelLists = { categories: string[]; products: string[] }
export type ExcelRequest = { rows: PriceRow[]; lists: ExcelLists } | { bytes: ArrayBuffer }
export type ExcelResponse = { bytes: ArrayBuffer } | ImportFile | { error: string }

export function priceValue(raw: number | string) {
  if (typeof raw === 'number') return raw
  const text = raw.trim()
  if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[,.]\d{1,2})?$/.test(text)) return NaN
  return Number(text.replace(/\s/g, '').replace(',', '.'))
}
export function stockValue(raw: string) {
  const label = raw.trim().toLowerCase().replace(/\s+/g, ' ')
  return (Object.keys(availability) as Stock[]).find(id => availability[id].toLowerCase() === label)
}

export function planExcel(current: PriceRow[], rows: SheetRow[], hasAdditions = false) {
  const catalog = new Map(current.map(item => [item.id, item]))
  const seen = new Map<string, number>()
  const errors: string[] = []
  const changes: ExcelChange[] = []
  const patch: CmsPatch = {}
  let prices = 0, stocks = 0
  if (!rows.length && !hasAdditions) errors.push('В файле нет строк с товарами.')
  for (const row of rows) {
    const { line, id } = row
    const issue = (reason: string) => errors.push('Строка ' + line + '. ' + reason)
    if (row.invalid) { issue(row.invalid); continue }
    const first = seen.get(id)
    if (first) { issue('Этот размер уже есть в строке ' + first + '. Уберите повтор.'); continue }
    const item = catalog.get(id)
    if (!item) { issue('Код не найден. Проверьте, не удалён ли товар или размер, и выгрузите каталог заново.'); continue }
    seen.set(id, line)
    if (row.title !== item.title || row.size !== item.size || row.unit !== item.unit || row.steel !== item.steel) {
      issue('Товар, размер, марка стали или единица цены не совпадают с каталогом. Скачайте свежий файл.')
      continue
    }
    const basePrice = priceValue(row.originalPrice)
    const baseStock = stockValue(row.originalStock)
    const inputPrice = priceValue(row.price)
    const inputStock = stockValue(row.stock)
    if (!validPrice(basePrice) || !baseStock) {
      issue('Исходные значения отсутствуют или повреждены. Выгрузите каталог заново.')
      continue
    }
    if (!validPrice(inputPrice)) issue('В столбце D нужна цена от 0,01 до 99 999 999 ₽ с точностью до копеек.')
    if (!inputStock) issue('В столбце E выберите «В наличии», «Ожидается» или «Под заказ».')
    if (!validPrice(inputPrice) || !inputStock) continue

    // Three-way merge per field. Untouched cells must not undo newer admin edits.
    const price = inputPrice === basePrice ? item.price : inputPrice
    const stock = inputStock === baseStock ? item.stock : inputStock
    if (price === item.price && stock === item.stock) continue
    const conflict = (price !== item.price && basePrice !== item.price) ||
      (stock !== item.stock && baseStock !== item.stock)
    if (conflict) {
      issue('После выгрузки у «' + item.title + '» (' + item.size + ') изменили то же поле. Перенесите правку в свежую выгрузку.')
      continue
    }
    const prefix = metalKey(item.slug) + item.code + '.'
    if (price !== item.price) { patch[prefix + 'price'] = String(price); prices++ }
    if (stock !== item.stock) { patch[prefix + 'stock'] = stock; stocks++ }
    changes.push({ line, item, price, stock })
  }
  return {
    errors, changes, prices, stocks, products: new Set(changes.map(c => c.item.slug)).size,
    patch: errors.length ? {} as CmsPatch : patch,
  }
}
