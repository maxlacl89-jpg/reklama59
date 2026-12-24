import ExcelJS, { type Cell, type DataValidation } from 'exceljs'
import { availability } from '@/data/metal'
import type { Addition, ExcelLists, ImportFile, PriceRow, SheetRow } from './metal-excel'

const sheetName = 'Металлопрокат'
const headers = [
  'Товар', 'Размер', 'Ед.', 'Цена, ₽', 'Наличие', 'Марка стали', 'Артикул', 'Категория',
  'Видимость', 'Параметры размера', 'Стандарт', 'Поверхность', 'Тип цены',
  'Код размера R59 v1', 'Исходная цена', 'Исходное наличие',
]
const widths = [39, 20, 10, 19, 22, 18, 19, 30, 24, 34, 20, 22, 17, 38, 21, 24]
const maxRows = 10000
const header = 3
const blue = 'FF1813F1'
const ink = 'FF15171F'
const white = 'FFFFFFFF'
const fill = (argb: string) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } } as const)

type Rule = { add: (range: string, rule: DataValidation) => void }
function rules(sheet: ExcelJS.Worksheet) {
  return (sheet as ExcelJS.Worksheet & { dataValidations: Rule }).dataValidations
}
const tabs = [
  { tab: 'Категории', fields: ['Новая категория *'], widths: [41, 4, 33, 54],
    hint: 'В столбец A впишите новые категории, по одной в строке. Справа показан текущий каталог.' },
  { tab: 'Товары', fields: ['Товар *', 'Категория *', 'Ед.', 'Размер', 'Цена, ₽', 'Наличие', 'Артикул',
      'Марка стали', 'Стандарт', 'Поверхность', 'Описание', 'Подпись размера'],
    widths: [36, 30, 11, 19, 18, 19, 17, 18, 18, 20, 52, 28],
    hint: 'Выберите категорию или впишите новую с листа «Категории». Укажите цену и наличие первого варианта в E и F или внесите все варианты на лист «Размеры».' },
  { tab: 'Размеры', fields: ['Товар *', 'Новый размер *', 'Цена, ₽ *', 'Наличие *', 'Марка стали', 'Стандарт',
      'Поверхность', 'Категория', 'Исходный размер'],
    widths: [48, 23, 18, 20, 18, 18, 21, 28, 26],
    hint: 'Выберите товар из списка или впишите название с листа «Товары». Если названия совпадают, укажите категорию в H. В I можно дать название старому варианту без размера.' },
] as const

function addSheets(book: ExcelJS.Workbook, lists: ExcelLists) {
  for (const { tab, fields, widths: columns, hint } of tabs) {
    const sheet = book.addWorksheet(tab, {
      views: [{ state: 'frozen', ySplit: header, showGridLines: false, zoomScale: 90 }],
      properties: { tabColor: { argb: 'FF7093D8' } },
    })
    sheet.columns = columns.map(width => ({ width }))
    const end = tab === 'Категории' ? 'D' : 'F'
    sheet.mergeCells('A1:' + end + '1')
    sheet.mergeCells('A2:' + end + '2')
    const title = sheet.getCell('A1')
    title.value = 'Добавление в каталог   /   ' + tab
    title.font = { name: 'Calibri', size: 16, bold: true, color: { argb: ink } }
    title.fill = fill('FFF0F2FC')
    title.alignment = { vertical: 'middle', indent: 1, horizontal: 'left' }
    sheet.getRow(1).height = 36
    const note = sheet.getCell('A2')
    note.value = hint
    note.font = { name: 'Calibri', size: 11, color: { argb: 'FF465168' } }
    note.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true, indent: 1 }
    sheet.getRow(2).height = 42
    const head = sheet.getRow(header)
    head.values = tab === 'Категории' ? [...fields, null, 'Категории на сайте', 'Товары на сайте'] : [...fields]
    head.height = 28
    head.eachCell((cell, index) => {
      cell.fill = fill(index <= fields.length ? blue : ink)
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: white } }
      cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
    })
    const price = tab === 'Товары' ? 5 : tab === 'Размеры' ? 3 : 0
    const limit = header + maxRows
    if (tab === 'Категории') {
      for (const [field, values, name] of [['C', lists.categories, 'R59Categories'], ['D', lists.products, 'R59Products']] as const) {
        values.forEach((value, i) => {
          const cell = sheet.getCell(field + (4 + i))
          cell.value = value
          cell.font = { name: 'Calibri', size: 11, color: { argb: 'FF50566A' } }
          cell.fill = fill(i % 2 ? white : 'FFF6F7FA')
          cell.alignment = { wrapText: true, vertical: 'middle' }
          const row = sheet.getRow(i + 4)
          row.height = Math.min(405, Math.max(row.height || 25, Math.ceil(value.length / (field === 'C' ? 27 : 44)) * 16 + 6))
        })
        if (values.length) book.definedNames.add("'Категории'!$" + field + '$4:$' + field + '$' + (values.length + header), name)
      }
    } else {
      const validation = rules(sheet)
      const list = (col: string, values: string, strict: boolean) => validation.add(col + '4:' + col + limit, {
        type: 'list', formulae: [values], allowBlank: true, showErrorMessage: strict, errorStyle: 'stop',
        errorTitle: 'Проверьте значение', error: 'Выберите значение из списка.',
      })
      const product = tab === 'Товары'
      if (lists.categories.length) list(product ? 'B' : 'H', 'R59Categories', false)
      if (product) list('C', '"т,кг,м²,м,шт.,уп.,—"', true)
      else if (lists.products.length) list('A', 'R59Products', false)
      const col = product ? 'E' : 'C'
      validation.add(col + '4:' + col + limit, {
        type: 'decimal', operator: 'between', formulae: [0.01, 99999999], allowBlank: true,
        showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Проверьте цену', error: 'Введите цену от 0,01 до 99 999 999 ₽.',
      })
      list(product ? 'F' : 'D', '"' + Object.values(availability).join(',') + '"', true)
    }
    for (let i = 1; i <= fields.length; i++) {
      const col = sheet.getColumn(i)
      col.numFmt = i === price ? '#,##0.00' : '@'
      for (let j = 4; j <= 53; j++) {
        const row = sheet.getRow(j)
        row.height = Math.max(row.height || 0, 25)
        const cell = row.getCell(i)
        cell.font = { name: 'Calibri', size: 11, color: { argb: 'FF163DBB' } }
        cell.fill = fill(j % 2 ? 'FFEEF5FF' : 'FFE2EDFF')
        cell.alignment = { horizontal: i === price ? 'right' : 'left', vertical: 'middle', indent: 1 }
      }
    }
  }
}

function readAdditions(book: ExcelJS.Workbook): Addition[] {
  // Legacy exports only had a price sheet. A missing tab in new files can hide pending additions.
  const result: Addition[] = []
  if (!tabs.some(({ tab }) => book.getWorksheet(tab)) && !book.getWorksheet(sheetName)?.getCell('F2').text.includes('Категории')) return result
  for (const { tab, fields } of tabs) {
    const sheet = book.getWorksheet(tab)
    if (!sheet) throw Error('Не найден лист «' + tab + '». Верните исходное название листа или скачайте новый шаблон.')
    if (fields.some((name, i) => sheet.getRow(header).getCell(i + 1).value !== name)) {
      throw Error('Проверьте заголовки листа «' + tab + '». Скачайте новый шаблон, если они изменились.')
    }
    if (sheet.rowCount > header + maxRows) throw Error('На листе «' + tab + '» больше 10 000 строк.')
    sheet.eachRow((row, line) => {
      if (line <= header) return
      try {
        const values = fields.map((_, i) => value(row.getCell(i + 1)))
        if (values.some(v => String(v).trim())) result.push({ tab, line, fields: values })
      } catch (reason) {
        result.push({ tab, line, fields: [], invalid: (reason as Error).message })
      }
    })
  }
  return result
}

export async function makeWorkbook(rows: PriceRow[], lists: ExcelLists = { categories: [], products: [] }): Promise<ArrayBuffer> {
  if (rows.length > maxRows) throw Error('Выберите часть каталога. В одном файле может быть до 10 000 размеров.')
  const book = new ExcelJS.Workbook()
  book.creator = 'Реклама59'
  const sheet = book.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: header, showGridLines: false, zoomScale: 90 }],
    properties: { tabColor: { argb: blue } },
  })
  sheet.columns = widths.map((width, i) => ({ width, hidden: i >= 13 }))
  sheet.mergeCells('A1:E1')
  sheet.mergeCells('A2:E2')
  sheet.mergeCells('F1:M1')
  sheet.mergeCells('F2:M2')
  for (const [address, value] of [
    ['A1', 'Реклама59   /   Металлопрокат'],
    ['A2', 'Меняйте только голубые ячейки. Введите цену за единицу и выберите наличие из списка.'],
    ['F1', 'Размеров в выгрузке — ' + rows.length],
    ['F2', 'Для добавления позиций откройте листы «Категории», «Товары» и «Размеры». Сохраните файл как .xlsx.'],
  ]) {
    const cell = sheet.getCell(address)
    const title = address.endsWith('1')
    cell.value = value
    cell.fill = fill(title ? 'FFF0F2FC' : white)
    cell.font = { name: 'Calibri', size: title ? 16 : 11, bold: title, color: { argb: title ? ink : 'FF465168' } }
    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: !title }
  }
  sheet.getRow(1).height = 36
  sheet.getRow(2).height = 35
  const head = sheet.getRow(header)
  head.values = headers
  head.height = 28
  head.eachCell((cell, index) => {
    cell.fill = fill(index === 4 || index === 5 ? blue : ink)
    cell.font = { name: 'Calibri', color: { argb: white }, size: 11, bold: true }
    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  })
  if (rows.length) sheet.autoFilter = 'A3:P' + (rows.length + header)
  const choices = '"' + Object.values(availability).join(',') + '"'
  for (const r of rows) {
    const stock = availability[r.stock]
    const row = sheet.addRow([
      r.title, r.size, r.unit, r.price, stock, r.steel, r.article, r.category,
      r.visibility, r.dimension, r.standard, r.finish, r.from, r.id, r.price, stock,
    ])
    const even = row.number % 2 === 0
    row.height = 25
    row.eachCell((cell, index) => {
      if (index > 13) return
      const input = index === 4 || index === 5
      const lines = Math.ceil(String(cell.value).length / (widths[index - 1] * .8))
      if (lines > 1) row.height = Math.min(405, Math.max(row.height, lines * 16 + 6))
      cell.fill = fill(input ? (even ? 'FFE2EDFF' : 'FFEEF5FF') : (even ? white : 'FFF6F7FA'))
      cell.font = { name: 'Calibri', size: 11, bold: input, color: { argb: input ? 'FF163DBB' : ink } }
      cell.alignment = { vertical: 'middle', horizontal: index === 4 ? 'right' : 'left', wrapText: !input, indent: 1 }
      cell.numFmt = index === 4 ? '#,##0.00' : '@'
    })
  }
  // Apply once per range. Per-cell rules overlap when ExcelJS sorts D10 before D4.
  const dataValidations = rules(sheet)
  const last = rows.length + header
  if (rows.length) dataValidations.add(last === 4 ? 'D4' : 'D4:D' + last, {
    type: 'decimal', operator: 'between', formulae: [0.01, 99999999],
    showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Проверьте цену', error: 'Введите цену от 0,01 до 99 999 999 ₽.',
  })
  if (rows.length) dataValidations.add(last === 4 ? 'E4' : 'E4:E' + last, {
    type: 'list', formulae: [choices], showErrorMessage: true, errorStyle: 'stop',
    errorTitle: 'Проверьте наличие', error: 'Выберите значение из списка.',
  })
  addSheets(book, lists)
  return new Uint8Array(await book.xlsx.writeBuffer()).buffer
}

// A catalog is a small, plain .xlsx. Check the ZIP directory before expanding it.
function checkPackage(bytes: ArrayBuffer) {
  const view = new DataView(bytes)
  const invalid = 'Ожидается файл .xlsx из каталога металлопроката. Проверьте формат и повторите выгрузку.'
  if (bytes.byteLength > 5 * 1024 * 1024 || bytes.byteLength < 22 || view.getUint32(0, true) !== 0x04034b50) throw Error(invalid)
  let end = bytes.byteLength - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw Error(invalid)
  let offset = view.getUint32(end + 16, true)
  const count = view.getUint16(end + 10, true)
  if (count > 160) throw Error(invalid)
  let total = 0
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw Error(invalid)
    total += view.getUint32(offset + 24, true)
    const length = view.getUint16(offset + 28, true)
    if (total > 32 * 1024 * 1024 || offset + 46 + length > end) throw Error('Слишком большой файл. Загрузите каталог по частям.')
    const name = new TextDecoder().decode(new Uint8Array(bytes, offset + 46, length))
    if (/vbaProject|externalLinks|embeddings|(^|\/)\.\.\//i.test(name)) throw Error('Нужен обычный файл .xlsx без макросов и внешних связей.')
    offset += 46 + length + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true)
  }
  if (!count || offset !== end) throw Error(invalid)
}

function value(cell: Cell): string | number {
  const raw = cell.value
  if (raw === null || raw === undefined) return ''
  if (typeof raw === 'string' || typeof raw === 'number') return raw
  if (typeof raw === 'object' && 'richText' in raw) return raw.richText.map(t => t.text).join('')
  throw Error('В ячейке ' + cell.address + ' укажите значение без формулы, даты или ссылки.')
}

export async function readImport(bytes: ArrayBuffer): Promise<ImportFile> {
  checkPackage(bytes)
  const book = new ExcelJS.Workbook()
  try {
    await book.xlsx.load(bytes, { ignoreNodes: ['dataValidations', 'conditionalFormatting', 'mergeCells', 'drawing', 'sheetProtection'] })
  } catch {
    throw Error('Не удалось открыть таблицу. Сохраните её в формате .xlsx без пароля.')
  }
  const sheet = book.getWorksheet(sheetName)
  if (!sheet || headers.some((label, i) => sheet.getRow(header).getCell(i + 1).value !== label)) {
    throw Error('Шаблон не совпадает. Скачайте таблицу из каталога и сохраните заголовки, скрытые столбцы и название листа «Металлопрокат».')
  }
  if (sheet.rowCount > header + maxRows) throw Error('В файле больше 10 000 строк. Загрузите каталог по частям.')
  const rows: SheetRow[] = []
  sheet.eachRow((row, line) => {
    if (line <= header) return
    const text = (column: number) => String(value(row.getCell(column)))
    try {
      rows.push({
        line, id: text(14), title: text(1), size: text(2), unit: text(3), steel: text(6),
        price: value(row.getCell(4)), stock: text(5), originalPrice: value(row.getCell(15)), originalStock: text(16),
      })
    } catch (error) {
      rows.push({ line, invalid: (error as Error).message, id: '', title: '', size: '', unit: '', steel: '',
        price: '', stock: '', originalPrice: '', originalStock: '' })
    }
  })
  return { rows, additions: readAdditions(book) }
}

export async function readWorkbook(bytes: ArrayBuffer) {
  return (await readImport(bytes)).rows
}
