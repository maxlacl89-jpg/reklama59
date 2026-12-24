import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Check, PencilLine, Undo2, X } from 'lucide-react'
import { useInlineEditing } from '@/components/site/InlineField'
import { availability, type Metal, type Stock } from '@/data/metal'
import { applyCmsPatch, useSiteSnapshot, type CmsContent, type CmsPatch } from '@/lib/site-cms'
import { initialBatch, planMetalBatch, priceModes, selectResults, type BatchEdit, type BatchPlan } from '@/lib/metal-batch'
import type { Group } from '@/lib/metal'
import { priceRows } from '@/lib/metal-excel'
import { excelLists } from '@/lib/metal-additions'
import MetalExcel from './MetalExcel'
import './MetalBatch.css'

const currency = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
function priceLabel(n: number, unit: string) {
  return currency.format(n) + ' ₽' + (unit ? '/' + unit : '')
}

function Difference({ before, after }: { before: string; after: string }) {
  return <span className="mb-difference">{before === after ? before :
    <><span>{before}</span><ArrowRight size={14} aria-label="станет" /><strong>{after}</strong></>}</span>
}

function Preview({ plan, showSizes }: { plan: BatchPlan; showSizes: boolean }) {
  const concealed = plan.rows.filter(row => row.nextGroup.hidden && !row.nextHidden).length
  return <section className="mb-preview" aria-label="Предпросмотр изменений">
    <h3>Предпросмотр</h3>
    {concealed > 0 && <p className="mb-note">В скрытых категориях останется товаров — {concealed}. Чтобы они появились на сайте, откройте категорию или перенесите их в другую.</p>}
    {plan.rows.map(({ item, group, nextGroup, hidden, nextHidden, sizes, changed }) =>
      <div key={item.slug} className="mb-row">
        <div className="mb-name">
          <strong>{item.title}</strong>
          {item.article && <small>Арт. {item.article}</small>}
          {!changed && <small>Без изменений</small>}
        </div>
        <div className="mb-meta">
          <Difference before={group.title} after={nextGroup.title} />
          <Difference before={hidden ? 'Товар скрыт' : 'Товар включён'} after={nextHidden ? 'Товар скрыт' : 'Товар включён'} />
          {nextGroup.hidden && <span>Категория скрыта</span>}
        </div>
        {showSizes && sizes.map(({ option, price, stock, included }) =>
          <div className="mb-variant" key={option.code}>
            <span>{option.size ? option.size + ' мм' : 'Без размера'}{option.hidden && ' · скрыт'}</span>
            {included ? <>
              <Difference before={priceLabel(option.price, item.unit)} after={priceLabel(price, item.unit)} />
              <Difference before={availability[option.stock]} after={availability[stock]} />
            </> : <span>Пропускаем</span>}
          </div>)}
      </div>)}
  </section>
}

function BatchDialog({ slugs, groups, close, apply }: {
  slugs: string[]; groups: Group[]; close: () => void; apply: (plan: BatchPlan) => void
}) {
  const node = useRef<HTMLDialogElement>(null)
  const { busy } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const [edit, setEdit] = useState<BatchEdit>(initialBatch)
  const patch = (data: Partial<BatchEdit>) => setEdit(current => ({ ...current, ...data }))
  const plan = planMetalBatch(content, slugs, edit)
  const percent = edit.mode === 'up' || edit.mode === 'down'
  const sizes = plan.rows.flatMap(row => row.sizes)
  const showSizes = !!edit.stock || edit.mode !== 'keep'
  const mixedUnits = new Set(plan.rows.map(r => r.item.unit)).size > 1
  useEffect(() => {
    const modal = node.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  return createPortal(<dialog ref={node} className="metal-management metal-batch" data-lenis-prevent
    aria-labelledby="mb-title" onCancel={event => { event.preventDefault(); close() }}>
    <header>
      <h2 id="mb-title">Изменить товары</h2>
      <button type="button" aria-label="Закрыть" onClick={close}><X /></button>
    </header>
    <p>Выбрано товаров — {slugs.length}. Меняйте только нужные поля. До публикации изменения видны в черновике.</p>
    <fieldset disabled={busy} className="mb-fields">
      <label>Цена
        <select value={edit.mode} onChange={e => patch({ mode: e.target.value as BatchEdit['mode'], amount: '' })}>
          {Object.entries(priceModes).map(([id, title]) => <option value={id} key={id}>{title}</option>)}
        </select>
      </label>
      <label>{percent ? 'Процент, %' : edit.mode === 'set' ? 'Новая цена, ₽' : 'Сумма, ₽'}
        <input type="text" inputMode="decimal" maxLength={14} value={edit.amount} disabled={edit.mode === 'keep'}
          placeholder={percent ? 'Например, 10' : '0,00'} onChange={e => patch({ amount: e.target.value })} />
      </label>
      <label>Наличие
        <select value={edit.stock} onChange={e => patch({ stock: e.target.value as Stock | '' })}>
          <option value="">Не менять</option>
          {Object.entries(availability).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select>
      </label>
      <label>Категория
        <select value={edit.group} onChange={e => patch({ group: e.target.value })}>
          <option value="">Не менять</option>
          {groups.map(g => <option key={g.id} value={g.id}>{g.title}{g.hidden ? ' · скрыта' : ''}</option>)}
        </select>
      </label>
      <label>Видимость товара
        <select value={edit.visibility} onChange={e => patch({ visibility: e.target.value as BatchEdit['visibility'] })}>
          <option value="">Не менять</option>
          <option value="hide">Временно скрыть</option>
          <option value="show">Показать на сайте</option>
        </select>
      </label>
    </fieldset>
    {showSizes && <div className="mb-scope">
      <span>Изменения затронут и те размеры выбранных товаров, которые не попали в результаты поиска.</span>
      {sizes.some(s => s.option.hidden) && <label><input type="checkbox" checked={edit.includeHidden}
        onChange={e => patch({ includeHidden: e.target.checked })} /> Включить скрытые размеры</label>}
    </div>}
    {mixedUnits && !percent && edit.mode !== 'keep' && <p className="mb-note">У товаров разные единицы продажи. Проверьте сумму для каждой единицы.</p>}
    {!plan.error && <Preview plan={plan} showSizes={showSizes} />}
    <div className="me-footer">
      {plan.error && <p role="alert">{plan.error}</p>}
      <div className="me-controls">
        <span role="status">{plan.changed ? 'Товаров к изменению — ' + plan.changed + (showSizes ? ', размеров — ' + plan.variants : '') : 'Нет изменений'}</span>
        <button type="button" onClick={close}>Отмена</button>
        <button type="button" className="me-main" disabled={busy || !plan.changed || !!plan.error}
          onClick={() => apply(plan)}><Check /> Применить в черновике</button>
      </div>
    </div>
  </dialog>, document.body)
}

type Undo = { expected: CmsContent; patch: CmsPatch; count: number }

export default function MetalBatch({ items, results, groups, picked, select, filtered }: {
  items: Metal[]; results: Metal[]; groups: Group[]; picked: string[]; select: (ids: string[]) => void; filtered: boolean
}) {
  const { content } = useSiteSnapshot()
  const { changeBatch, busy } = useInlineEditing()
  const [open, setOpen] = useState(false)
  const [undo, setUndo] = useState<Undo | null>(null)
  const selection = new Set(picked)
  const slugs = items.filter(item => selection.has(item.slug)).map(item => item.slug)
  const visible = results.map(item => item.slug)
  const marked = visible.filter(slug => selection.has(slug)).length
  const all = !!visible.length && marked === visible.length
  const outside = slugs.length - marked
  // Only offer an undo for the exact draft the operation produced.
  const reversible = undo && Object.keys(content).length === Object.keys(undo.expected).length &&
    Object.keys(undo.expected).every(key => content[key] === undo.expected[key])

  function apply(plan: BatchPlan) {
    if (busy || !changeBatch || plan.error || !plan.changed) return
    setUndo({ expected: applyCmsPatch(content, plan.patch), patch: plan.undo, count: plan.changed })
    changeBatch(plan.patch)
    select([])
    setOpen(false)
  }

  return <div className="mb-bar" data-no-text-link>
    <label>
      <input type="checkbox" checked={all} disabled={!visible.length || busy}
        ref={input => { if (input) input.indeterminate = marked > 0 && !all }}
        onChange={e => select(selectResults(slugs, visible, e.target.checked))} />
      {filtered ? 'Все по фильтру' : 'Выбрать все'} ({visible.length})
    </label>
    <MetalExcel lists={excelLists(items, groups)} catalog={priceRows(content, items, groups)} selection={slugs} disabled={busy || !changeBatch}
      apply={(patch, count) => {
        const previous: CmsPatch = {}
        for (const key of Object.keys(patch)) {
          const value = content[key]
          previous[key] = typeof value === 'string' ? value : undefined
        }
        setUndo({ expected: applyCmsPatch(content, patch), patch: previous, count })
        changeBatch?.(patch)
        select([])
      }} />
    {slugs.length > 0 ? <>
      <span role="status">Выбрано — {slugs.length}{outside > 0 && <small>Вне фильтра — {outside}</small>}</span>
      <button type="button" className="mb-clear" onClick={() => select([])}>Снять выделение</button>
      <button type="button" disabled={busy || !changeBatch} className="mb-run" onClick={() => setOpen(true)}>
        <PencilLine size={16} /> Изменить выбранные
      </button>
    </> : reversible && undo ? <>
      <span role="status">{undo.count ? 'Обновлено товаров — ' + undo.count : 'Добавлены категории'}</span>
      <button type="button" disabled={busy} className="mb-clear" onClick={() => {
        changeBatch?.(undo.patch)
        setUndo(null)
      }}><Undo2 size={16} /> Отменить правку</button>
    </> : <span>Отметьте товары для массового изменения</span>}
    {open && <BatchDialog slugs={slugs} groups={groups} close={() => setOpen(false)} apply={apply} />}
  </div>
}
