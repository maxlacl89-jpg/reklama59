import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Check, Download, FileSpreadsheet, Upload, X } from 'lucide-react'
import { availability } from '@/data/metal'
import type { ExcelRequest, ExcelResponse, ExcelLists, PriceRow, ImportFile } from '@/lib/metal-excel'
import { planImport } from '@/lib/metal-additions'
import { useSiteSnapshot, type CmsPatch } from '@/lib/site-cms'
import './MetalExcel.css'

type Props = {
  catalog: PriceRow[]
  lists: ExcelLists
  selection: string[]
  disabled: boolean
  apply: (patch: CmsPatch, count: number) => void
}

const rubles = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
function download(bytes: ArrayBuffer) {
  const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'Металлопрокат-' + new Date().toLocaleDateString('ru-RU') + '.xlsx'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

function ExcelDialog({ catalog, lists, selection, disabled, apply, close }: Props & { close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const worker = useRef<Worker | null>(null)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [fileName, setFileName] = useState('')
  const { content } = useSiteSnapshot()
  const [sheet, setSheet] = useState<ImportFile | null>(null)
  const [drag, setDrag] = useState(false)
  const plan = useMemo(() => sheet && planImport(content, sheet), [content, sheet])
  const selected = new Set(selection)
  const blocked = disabled || !!pending
  const sizeForm = new Intl.PluralRules('ru').select(catalog.length)
  useEffect(() => {
    const node = modal.current!
    node.showModal()
    return () => {
      worker.current?.terminate()
      worker.current = null
      node.close()
    }
  }, [])

  async function processFile(file?: File, mode: 'all' | 'selected' | 'blank' = 'all') {
    if (blocked || worker.current) return
    setError('')
    setSheet(null)
    setFileName(file?.name ?? '')
    if (file && (!/\.xlsx$/i.test(file.name) || file.size > 5 * 1024 * 1024)) {
      setError('Выберите таблицу .xlsx размером до 5 МБ.')
      return
    }
    setPending(file ? 'Проверяем файл…' : 'Готовим таблицу…')
    let timer: number | undefined
    const finish = (message?: string) => {
      window.clearTimeout(timer)
      worker.current?.terminate()
      worker.current = null
      setPending('')
      if (message) setError(message)
    }
    try {
      const job = new Worker(new URL('../lib/metal-excel.worker.ts', import.meta.url), { type: 'module' })
      worker.current = job
      timer = window.setTimeout(() => {
        if (worker.current === job) finish('Обработка заняла слишком много времени. Попробуйте меньший файл.')
      }, 30000)
      job.onerror = () => finish('Не удалось запустить обработку Excel. Обновите страницу и повторите попытку.')
      job.onmessage = ({ data }: MessageEvent<ExcelResponse>) => {
        if ('error' in data) return finish(data.error)
        if ('rows' in data) setSheet(data)
        else download(data.bytes)
        finish()
        modal.current?.scrollTo(0, 0)
      }
      const request: ExcelRequest = file ? { bytes: await file.arrayBuffer() }
        : { lists, rows: mode === 'blank' ? [] : mode === 'selected' ? catalog.filter(item => selected.has(item.slug)) : catalog }
      if (worker.current === job) job.postMessage(request)
    } catch {
      finish('Не удалось обработать файл. Проверьте доступ к файлу и повторите попытку.')
    }
  }

  return createPortal(<dialog ref={modal} className="metal-management metal-excel" data-lenis-prevent
    aria-labelledby="mx-title" onCancel={event => { event.preventDefault(); close() }}>
    <header>
      <h2 id="mx-title">{plan ? 'Проверка изменений' : 'Каталог в Excel'}</h2>
      <button type="button" aria-label="Закрыть" onClick={close}><X /></button>
    </header>
    <input type="file" hidden style={{ display: 'none' }} ref={input} accept=".xlsx" onChange={event => {
      const file = event.target.files?.[0]
      event.target.value = ''
      if (file) void processFile(file)
    }} />
    {!plan && <>
      <section>
        <h3>1. Скачайте таблицу</h3>
        <p>Выгрузка включает скрытые позиции. Если хотите только добавить новые, скачайте пустой шаблон со списками для выбора.</p>
        <div className="me-controls">
          {catalog.length > 0 && <button type="button" className="me-main" disabled={blocked} onClick={() => void processFile()}>
            <Download /> Весь каталог · {catalog.length} {sizeForm === 'one' ? 'размер' : sizeForm === 'few' ? 'размера' : 'размеров'}
          </button>}
          <button type="button" className={catalog.length ? '' : 'me-main'} disabled={blocked} onClick={() => void processFile(undefined, 'blank')}>
            <Download /> Пустой шаблон
          </button>
          {selected.size > 0 && <button type="button" disabled={blocked} onClick={() => void processFile(undefined, 'selected')}>
            <Download /> Только выбранные товары ({selected.size})
          </button>}
        </div>
      </section>
      <section>
        <h3>2. Внесите изменения в Excel</h3>
        <dl className="mx-guide">
          <dt>Металлопрокат</dt><dd>Измените цену в D и наличие в E для существующих размеров.</dd>
          <dt>Категории</dt><dd>Впишите новые названия в A, по одному в строке.</dd>
          <dt>Товары</dt><dd>Укажите товар, категорию, единицу цены и первый размер с ценой и наличием.</dd>
          <dt>Размеры</dt><dd>Выберите товар из списка или впишите название нового товара. Добавьте по строке на каждый размер.</dd>
        </dl>
      </section>
      <section>
        <h3>3. Загрузите файл для проверки</h3>
        <p>Сохраните .xlsx без формул. Перед применением покажем все изменения. Пропущенные строки останутся в каталоге.</p>
        <button type="button" className="mx-drop" data-drag={drag} disabled={blocked} onClick={() => input.current?.click()}
          onDragOver={event => { event.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
          onDrop={event => {
            event.preventDefault()
            setDrag(false)
            const files = event.dataTransfer.files
            if (files.length === 1) void processFile(files[0])
            else setError('Загружайте по одному файлу.')
          }}>
          <Upload /> Выбрать файл .xlsx <small>или перетащить сюда · до 5 МБ</small>
        </button>
      </section>
    </>}
    {pending && <p role="status">{pending}</p>}
    {error && <p role="alert">{fileName && fileName + ' · '}{error}</p>}
    {plan && <>
      <p>{fileName} · Заполнено строк — {sheet && sheet.rows.length + sheet.additions.length}</p>
      {plan.errors.length > 0 ? <div className="mx-errors" role="alert">
        <h3>Ошибок — {plan.errors.length}</h3>
        <p>Исправьте строки и загрузите файл ещё раз. Ничего не изменено.</p>
        <ul>{plan.errors.map((error, i) => <li key={i}>{error}</li>)}</ul>
      </div> : !plan.hasChanges ? <p role="status">Изменений нет. Все позиции уже есть в каталоге.</p> : <>
        <div className="mx-counts" role="status">
          {!!plan.createdGroups.length && <span>Новых категорий <b>{plan.createdGroups.length}</b></span>}
          {!!plan.createdItems.length && <span>Новых товаров <b>{plan.createdItems.length}</b></span>}
          {!!plan.addedSizes.length && <span>Новых размеров <b>{plan.addedSizes.length}</b></span>}
          {!!plan.prices && <span>Изменений цены <b>{plan.prices}</b></span>}
          {!!plan.stocks && <span>Изменений наличия <b>{plan.stocks}</b></span>}
        </div>
        {!!plan.skipped && <p>Уже есть в каталоге, пропущено строк — {plan.skipped}.</p>}
        {!!plan.createdGroups.length && <section>
          <h3>Новые категории</h3>
          <p>{plan.createdGroups.map(g => g.title).join(' · ')}</p>
        </section>}
        {!!plan.createdItems.length && <section>
          <h3>Новые товары</h3>
          {plan.createdItems.map(({ item, category, row }) =>
            <div className="mx-change" key={item.slug}>
              <div><small>Строка {row.line} · {category.title}</small><strong>{item.title}</strong></div>
              <div><span>{[item.article && 'Арт. ' + item.article, item.description].filter(Boolean).join(' · ')}</span></div>
            </div>)}
        </section>}
        {!!plan.addedSizes.length && <h3>Новые размеры</h3>}
        {plan.addedSizes.map(({ product, variant, hidden, line, tab, base }) =>
          <div className="mx-change" key={product.slug + variant.code}>
            <div>
              <small>{tab} · Строка {line}{hidden && ' · Скрыто на сайте'}</small>
              <strong>{product.title}</strong>
              <span>{[variant.size || 'Без размера', variant.steel, variant.standard, variant.finish].filter(Boolean).join(' · ')}</span>
              {base && <span>Название исходного варианта — {base}</span>}
            </div>
            <div>
              <span className="mb-difference"><strong>{rubles.format(variant.price)} ₽{product.unit && ' / ' + product.unit}</strong></span>
              <span className="mb-difference">{availability[variant.stock]}</span>
            </div>
          </div>)}
        {!!plan.changes.length && <h3>Изменения цены и наличия</h3>}
        {plan.changes.map(({ line, item, price, stock }) =>
          <div className="mx-change" key={item.id}>
            <div><small>Строка {line} · {item.visibility}</small>
              <strong>{item.title}</strong>
              <span>{[item.size, item.steel, item.article && 'арт. ' + item.article].filter(Boolean).join(' · ')}</span>
            </div>
            <div>
              {price !== item.price && <span className="mb-difference">{rubles.format(item.price)} <ArrowRight />
                <strong>{rubles.format(price)} ₽{item.unit !== '—' && ' / ' + item.unit}</strong></span>}
              {stock !== item.stock && <span className="mb-difference">{availability[item.stock]} <ArrowRight />
                <strong>{availability[stock]}</strong></span>}
            </div>
          </div>)}
      </>}
    </>}
    <div className="me-footer">
      {plan?.hasChanges && <p>После применения нажмите «Сохранить», затем «Опубликовать».</p>}
      <div className="me-controls">
        <button type="button" onClick={close}>{plan ? 'Отмена' : 'Закрыть окно'}</button>
        {plan && <button type="button" disabled={blocked} onClick={() => input.current?.click()}>Другой файл</button>}
        {plan?.hasChanges &&
          <button type="button" className="me-main" disabled={blocked} onClick={() => {
            apply(plan.patch, plan.products)
            close()
          }}><Check /> Применить в черновике</button>}
      </div>
    </div>
  </dialog>, document.body)
}

export default function MetalExcel(props: Props) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" className="mx-button" disabled={props.disabled} onClick={() => setOpen(true)}
      aria-haspopup="dialog" title="Выгрузить каталог, добавить позиции или обновить цены и наличие"><FileSpreadsheet size={16} /> Excel</button>
    {open && <ExcelDialog {...props} close={() => setOpen(false)} />}
  </>
}
