import { metalKey, type Metal, type Option } from '@/data/metal'
import { catalog, groupKey, groupOrder, metalGroups, metalOrder, newId, saveMetal, sizeKey, units, validPrice, type Group } from './metal'
import { planExcel, priceRows, priceValue, stockValue, type Addition, type ImportFile } from './metal-excel'
import type { CmsContent, CmsPatch } from './site-cms'

const key = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()
const choice = (item: Metal) => item.title + ' [' + item.slug + ']'

export function excelLists(items: Metal[], groups: Group[]) {
  return { products: items.map(choice), categories: groups.map(group => group.title) }
}

function text(row: Addition, index: number, limit: number, field: string) {
  const value = String(row.fields[index] ?? '').trim()
  if (value.length > limit) throw Error('Поле «' + field + '» длиннее ' + limit + ' символов.')
  return value
}

function option(row: Addition, offset: number, spec: number): Option {
  const size = text(row, offset, 38, 'Размер')
  const price = priceValue(row.fields[offset + 1] ?? '')
  const stock = stockValue(String(row.fields[offset + 2] ?? ''))
  if (!size && row.tab === 'Размеры') throw Error('Укажите новый размер.')
  if (!validPrice(price)) throw Error('Укажите цену от 0,01 до 99 999 999 ₽ с точностью до копеек.')
  if (!stock) throw Error('Выберите наличие из списка.')
  return { code: newId('s'), size, price, stock, steel: text(row, spec, 48, 'Марка стали'),
    standard: text(row, spec + 1, 48, 'Стандарт'), finish: text(row, spec + 2, 48, 'Поверхность') }
}

type Product = { item: Metal; original?: Metal; row: Addition; category: Group }
type AddedSize = { product: Metal; variant: Option; line: number; tab: string; hidden: boolean; base: string }

export function planImport(content: CmsContent, file: ImportFile) {
  const groups = metalGroups(content, true)
  const items = catalog(content, true)
  const edits = planExcel(priceRows(content, items, groups), file.rows, !!file.additions.length)
  const errors = [...edits.errors]
  const patch: CmsPatch = { ...edits.patch }
  const createdGroups: Group[] = []
  const createdItems: Product[] = []
  const addedSizes: AddedSize[] = []
  const records = new Map<string, Product>()
  const specified = new Set<string>()
  const seenSizes = new Set<string>()
  let skipped = 0

  function process(tab: Addition['tab'], add: (row: Addition) => void) {
    for (const row of file.additions) {
      if (row.tab !== tab) continue
      try {
        if (row.invalid) throw Error(row.invalid)
        add(row)
      } catch (reason) {
        errors.push('«' + tab + '», строка ' + row.line + '. ' + (reason as Error).message)
      }
    }
  }

  process('Категории', row => {
    const title = text(row, 0, 100, 'Категория')
    if (!title || key(title) === 'все') throw Error('Укажите название категории, отличное от «Все».')
    if (createdGroups.some(g => key(g.title) === key(title))) throw Error('Такая категория уже указана в файле.')
    if (groups.some(g => key(g.title) === key(title))) { skipped++; return }
    const id = newId('g')
    const group = { id, title, key: groupKey(id) + 'title', hidden: false }
    createdGroups.push(group)
    groups.push(group)
    patch[group.key] = title
  })

  function existing(item: Metal, row: Addition): Product {
    const record = records.get(item.slug)
    if (record) return record
    const category = groups.find(g => g.id === String(item.group))!
    const entry = { item: { ...item, options: [...item.options] }, original: item, row, category }
    records.set(item.slug, entry)
    return entry
  }

  function addSize(product: Product, variant: Option, row: Addition) {
    const { item, category } = product
    const id = item.slug + '/' + sizeKey(variant.size)
    if (seenSizes.has(id)) throw Error('Этот размер товара повторяется в файле.')
    seenSizes.add(id)
    const previous = item.options.find(o => sizeKey(o.size) === sizeKey(variant.size))
    if (previous) {
      if (previous.price !== variant.price || previous.stock !== variant.stock ||
        ['steel','standard','finish'].some(k => {
          const field = k as 'steel' | 'standard' | 'finish'
          return variant[field] && variant[field] !== previous[field]
        })) throw Error('Такой размер уже есть с другими данными. Для цены и наличия используйте лист «Металлопрокат».')
      skipped++
      return
    }
    let base = ''
    if (item.options.length && !variant.size) throw Error('У этого товара уже есть размеры. Укажите размер.')
    if (item.options.length === 1 && !item.options[0].size) {
      base = row.tab === 'Размеры' ? text(row, 8, 38, 'Исходный размер') : ''
      if (!base) throw Error('У товара есть вариант без размера. Дайте ему название в столбце I листа «Размеры».')
      if (sizeKey(base) === sizeKey(variant.size)) throw Error('Исходный и новый размеры должны отличаться.')
      item.options[0] = { ...item.options[0], size: base }
    }
    item.options.push(variant)
    const hidden = category.hidden || content[metalKey(item.slug) + 'hidden'] === '1'
    addedSizes.push({ product: item, variant, line: row.line, tab: row.tab, hidden, base })
  }

  process('Товары', row => {
    const title = text(row, 0, 240, 'Товар')
    const group = text(row, 1, 100, 'Категория')
    const matches = groups.filter(g => key(g.title) === key(group))
    if (!title) throw Error('Укажите название товара.')
    if (matches.length !== 1) throw Error('Выберите категорию из списка или сначала добавьте её на лист «Категории».')
    const category = matches[0]
    const raw = key(text(row, 2, 15, 'Единица')).replace('м2', 'м²').replace(/^(шт|уп)$/, '$1.').replace(/^—$/, '')
    const unit = units.find(u => u === raw)
    if (unit === undefined) throw Error('Выберите единицу цены из списка.')
    const article = text(row, 6, 64, 'Артикул')
    const description = text(row, 10, 4000, 'Описание')
    const dimension = text(row, 11, 100, 'Подпись размера')
    const same = items.filter(item => String(item.group) === category.id && key(item.title) === key(title))
    if (same.length > 1 || (same[0] && specified.has(same[0].slug))) {
      throw Error('Повтор товара в категории. Дополнительные варианты вносите на лист «Размеры».')
    }
    let record: Product
    if (same[0]) {
      const match = same[0]
      if (match.unit !== unit || (article && match.article !== article) ||
          (description && match.description !== description) || (dimension && match.dimension !== dimension)) {
        throw Error('В категории уже есть товар с таким названием и другими данными. Сверьте его карточку.')
      }
      record = existing(match, row)
    } else {
      const item: Metal = { slug: newId('m'), group: category.id, title, article, description, unit,
        dimension: dimension || 'Размер, мм', options: [] }
      record = { item, row, category }
      records.set(item.slug, record)
      createdItems.push(record)
      items.push(item)
    }
    specified.add(record.item.slug)
    if ([3,4,5,7,8,9].some(i => String(row.fields[i] ?? '').trim())) addSize(record, option(row, 3, 7), row)
    else if (record.original) skipped++
  })

  process('Размеры', row => {
    const name = key(text(row, 0, 300, 'Товар'))
    const group = key(text(row, 7, 100, 'Категория'))
    const matches = items.filter(item => (key(choice(item)) === name || key(item.title) === name) &&
      (!group || groups.some(g => g.id === String(item.group) && key(g.title) === group)))
    if (!matches.length) throw Error('Выберите товар из списка или впишите его название с листа «Товары».')
    if (matches.length > 1) throw Error('Есть несколько таких товаров. Укажите категорию в H или выберите товар с кодом.')
    addSize(existing(matches[0], row), option(row, 1, 4), row)
  })

  for (const { item, original, row } of records.values()) {
    if (original && original.options.length === item.options.length) continue
    const prefix = metalKey(item.slug)
    try {
      if (!item.options.length) throw Error('Добавьте цену и наличие первого варианта или заполните лист «Размеры».')
      const changes = saveMetal(original, item, content[prefix + 'hidden'] === '1')
      // Appending a size never changes product settings, even for legacy products without a dimension label.
      if (original) {
        delete changes[prefix + 'hidden']
        delete changes[prefix + 'dimension']
      } else if (item.description) changes[prefix + 'description'] = item.description
      Object.assign(patch, changes)
    } catch (reason) {
      errors.push('«' + row.tab + '», строка ' + row.line + '. ' + (reason as Error).message)
    }
  }
  if (createdGroups.length) patch[groupOrder] = groups.map(g => g.id).join(',')
  if (createdItems.length) patch[metalOrder] = items.map(i => i.slug).join(',')
  if ((patch[groupOrder]?.length ?? 0) > 4000 || (patch[metalOrder]?.length ?? 0) > 4000) {
    errors.push('Превышен допустимый размер списка категорий или товаров в каталоге.')
  }
  const products = new Set([...edits.changes.map(c => c.item.slug), ...addedSizes.map(s => s.product.slug)]).size
  return { ...edits, errors, patch: errors.length ? {} : patch, createdGroups, createdItems, addedSizes, skipped,
    products, hasChanges: !errors.length && (products > 0 || createdGroups.length > 0) }
}
