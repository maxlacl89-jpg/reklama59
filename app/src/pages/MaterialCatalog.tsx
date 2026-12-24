import { useEffect, useMemo, useRef, useState } from 'react'
import { ListChecks, Pencil, Plus, RotateCcw, Search, Trash2, Undo2, X } from 'lucide-react'
import { useInlineEditing } from '@/components/site/InlineField'
import { photoAt, useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { matchesMaterial, materialDeletedKey, materialInventory, type MaterialPatch, type Placement } from '@/lib/print-materials'
import MaterialForm from './MaterialForm'
import MaterialBatch from './MaterialBatch'
import './MaterialCatalog.css'

const statuses = {
  visible: '', hidden: 'материал скрыт', 'block-hidden': 'блок скрыт',
  'page-hidden': 'вид скрыт', 'page-deleted': 'вид в корзине',
}

function Usage({ uses, deleted }: { uses: Placement[]; deleted?: boolean }) {
  const field = useSiteValue()
  if (!uses.length) return <p className="mc-unused">Не используется</p>
  return <div className="mc-usage">
    <span>{deleted ? 'Привязки для восстановления' : 'Виды печати'} · {uses.length}</span>
    <ul>{uses.map(({ slug, titleKey, status, local }) =>
      <li key={slug} data-inactive={status !== 'visible'}>
        {field(titleKey) || slug}
        {status !== 'visible' && <small> · {statuses[status]}</small>}
        {local && <small> · своя версия</small>}
      </li>)}</ul>
  </div>
}

type View = 'all' | 'unused' | 'trash'
type Action = { type: 'add' } | { type: 'edit' | 'placements' | 'remove'; id: string }
  | { type: 'batch' | 'batch-remove' | 'batch-restore' }

export default function MaterialCatalog({ onClose, onBatch }: {
  onClose: () => void
  onBatch: (patch: MaterialPatch) => void
}) {
  const { content } = useSiteSnapshot()
  const { change, busy } = useInlineEditing()
  const field = useSiteValue()
  const inventory = useMemo(() => materialInventory(content), [content])
  const [query, setQuery] = useState('')
  const [view, setView] = useState<View>('all')
  const [action, setAction] = useState<Action>()
  const [notice, setNotice] = useState('')
  const [marked, setMarked] = useState(new Set<string>())
  const [onlyMarked, setOnlyMarked] = useState(false)
  const [undo, setUndo] = useState<MaterialPatch>()
  const anchor = useRef('')
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const active = inventory.filter(item => !item.deleted)
  const groups = {
    all: active,
    unused: active.filter(item => !item.uses.length),
    trash: inventory.filter(item => item.deleted),
  }
  const tabs = { all: 'Все', unused: 'Без привязки', trash: 'Корзина' }
  const trash = view === 'trash'
  const batch = (trash ? groups.trash : active).filter(item => marked.has(item.id))
  const candidates = onlyMarked ? batch : groups[view]
  const rows = !query.trim() ? candidates : candidates.filter(({ key, uses }) =>
    matchesMaterial(query, field(key + 'title'), [field(key + 'text'), ...uses.map(use => field(use.titleKey))].join(' ')))
  const checkedCount = rows.filter(item => marked.has(item.id)).length
  const allChecked = !!rows.length && checkedCount === rows.length
  const selected = action && 'id' in action ? inventory.find(item => item.id === action.id) : undefined
  const name = selected && field(selected.key + 'title')
  useEffect(() => { dialog.current?.showModal() }, [])

  function mark(ids: string[], checked: boolean) {
    const next = new Set(marked)
    for (const id of ids) {
      if (checked) next.add(id)
      else next.delete(id)
    }
    setMarked(next)
    if (!next.size) setOnlyMarked(false)
  }

  function markRow(id: string, checked: boolean, range: boolean) {
    const ids = rows.map(item => item.id)
    const from = ids.indexOf(anchor.current)
    const to = ids.indexOf(id)
    mark(range && from >= 0 ? ids.slice(Math.min(from, to), Math.max(from, to) + 1) : [id], checked)
    anchor.current = id
  }

  function clearSelection() {
    anchor.current = ''
    setMarked(new Set())
    setOnlyMarked(false)
  }

  function applyBatch(patch: MaterialPatch, message: string) {
    const previous: MaterialPatch = {}
    for (const key of Object.keys(patch)) {
      const current = content[key]
      previous[key] = typeof current === 'string' ? current : undefined
    }
    onBatch(patch)
    setUndo(previous)
    setNotice(message)
    setAction(undefined)
    // Keep the group for follow-up operations unless it moved to another list.
    if (action?.type === 'batch') {
      setOnlyMarked(true)
      setQuery('')
      if (view === 'unused') setView('all')
    } else clearSelection()
  }

  function start(next: Action) {
    setNotice('')
    setAction(next)
  }
  function finish(id: string) {
    setUndo(undefined)
    setNotice(action?.type === 'add' ? 'Материал добавлен в каталог.' : 'Изменения внесены в черновик.')
    setAction(undefined)
    if (view === 'unused') setView('all')
    setQuery('')
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>('[data-material="' + id + '"] button')?.focus())
  }
  function toggleDeleted(id: string, remove: boolean) {
    setUndo(undefined)
    mark([id], false)
    change(materialDeletedKey(id), remove ? '1' : undefined)
    setNotice(remove ? 'Материал перемещён в корзину.' : 'Материал и его привязки восстановлены.')
    setAction(undefined)
  }
  function cancel() {
    if (dialog.current?.querySelector('form[aria-busy=true]')) return
    if (action) setAction(undefined)
    else dialog.current?.close()
  }

  return <dialog ref={dialog} className="mc-dialog" data-lenis-prevent aria-labelledby="mc-title"
    onClose={onClose} onCancel={event => { event.preventDefault(); cancel() }}>
    <div className="mc-heading">
      <h2 id="mc-title">Общий каталог материалов</h2>
      <button type="button" className="mc-icon" aria-label={action ? 'Вернуться в каталог' : 'Закрыть каталог'} onClick={cancel}><X size={20} /></button>
    </div>
    {!action && <div className="mc-bar">
      <label className="mc-search"><Search size={17} aria-hidden />
        <input type="search" aria-label="Поиск материалов" placeholder="Материал или вид печати"
          value={query} onChange={event => { setQuery(event.target.value); setNotice('') }} />
      </label>
      <button type="button" className="mc-primary" disabled={busy} onClick={() => {
        if (view === 'trash') setView('all')
        start({ type: 'add' })
      }}><Plus size={17} />Добавить материал</button>
    </div>}
    {!action && <div className="mc-views">
      {(Object.keys(tabs) as View[]).map(id => <button key={id} type="button"
        aria-pressed={view === id && !onlyMarked} onClick={() => {
          if (trash !== (id === 'trash')) clearSelection()
          setOnlyMarked(false)
          setView(id)
          setNotice('')
        }}>
        {tabs[id]} <span>{groups[id].length}</span>
      </button>)}
    </div>}
    {!action && <div className="mc-selection">
      <label>
        <input type="checkbox" ref={input => { if (input) input.indeterminate = checkedCount > 0 && !allChecked }}
          checked={allChecked} disabled={!rows.length || busy}
          onChange={event => { mark(rows.map(item => item.id), event.target.checked); anchor.current = '' }} />
        {query.trim() ? 'Все найденные' : 'Выбрать все'} · {rows.length}
      </label>
      {batch.length ? <>
        <button type="button" className="mc-count" aria-pressed={onlyMarked} title={onlyMarked ? 'Показать весь список' : 'Показать только выбранные материалы'}
          onClick={() => { setOnlyMarked(!onlyMarked); setQuery('') }}>Выбрано {batch.length}</button>
        <button type="button" className="mc-clear" onClick={clearSelection}>Снять выделение</button>
        <div className="mc-selection-actions">
          {trash ? <button type="button" className="mc-primary" disabled={busy} onClick={() => start({ type: 'batch-restore' })}>
            <RotateCcw size={15} />Восстановить
          </button> : <>
            <button type="button" className="mc-to-trash" disabled={busy} onClick={() => start({ type: 'batch-remove' })}>
              <Trash2 size={15} />В корзину
            </button>
            <button type="button" className="mc-primary" disabled={busy} onClick={() => start({ type: 'batch' })}>
              <ListChecks size={17} />Где показывать
            </button>
          </>}
        </div>
      </> : <span>Отметьте несколько материалов{!trash && ', чтобы назначить виды печати'}. Shift + клик выделяет диапазон.</span>}
    </div>}
    {action && (action.type === 'batch' || action.type === 'batch-remove' || action.type === 'batch-restore')
      ? <MaterialBatch action={action.type} items={batch} cancel={cancel} apply={applyBatch} />
      : action?.type === 'remove' && selected ? <div className="mc-content mc-confirm">
      <h3>Удалить «{name}» из каталога?</h3>
      <p>{selected.uses.length ? 'После публикации материал исчезнет со всех перечисленных страниц, включая их собственные версии. ' : ''}
        В корзине сохранятся фото, описание и привязки.</p>
      <Usage uses={selected.uses} />
      <div className="mc-actions">
        <button type="button" className="mc-danger" disabled={busy} onClick={() => toggleDeleted(selected.id, true)}>Переместить в корзину</button>
        <button type="button" autoFocus onClick={cancel}>Отмена</button>
      </div>
    </div> : action ? <div className="mc-content">
      <MaterialForm item={selected} cancel={cancel} onDone={finish} placementsOnly={action.type === 'placements'}>
        {selected?.uses.some(use => use.status === 'page-deleted') &&
          <p>Привязки к видам печати в корзине сохранятся до их восстановления.</p>}
      </MaterialForm>
    </div> : <div className="mc-content" ref={list} key={view}>
      {rows.map(({ id, key, uses, deleted }) => {
        const title = field(key + 'title') || 'Без названия'
        const photo = photoAt(content, key + 'photo')
        return <article key={id} data-material={id} className="mc-row" data-marked={marked.has(id)}>
          <label className="mc-photo" title="Выбрать материал">
            <input type="checkbox" aria-label={'Выбрать ' + title} checked={marked.has(id)} disabled={busy}
              onChange={event => markRow(id, event.target.checked, (event.nativeEvent as MouseEvent).shiftKey)} />
            <img src={field(key + 'photo').split('#cms=')[0]} loading="lazy" alt=""
              style={photo && { objectPosition: photo.x + '% ' + photo.y + '%' }} />
          </label>
          <div className="mc-details">
            <h3>{title}</h3>
            <p>{field(key + 'text')}</p>
            <Usage uses={uses} deleted={deleted} />
          </div>
          {!batch.length && <div className="mc-actions">
            {deleted ? <button type="button" disabled={busy} aria-label={'Восстановить ' + title}
              onClick={() => toggleDeleted(id, false)}><RotateCcw size={15} />Восстановить</button> : <>
              <button type="button" className="mc-placements" disabled={busy} aria-label={'Где показывать ' + title}
                onClick={() => start({ type: 'placements', id })}><ListChecks size={16} aria-hidden />Где показывать</button>
              <button type="button" disabled={busy} aria-label={'Изменить ' + title}
                onClick={() => start({ type: 'edit', id })}><Pencil size={15} />Изменить</button>
              <button type="button" className="mc-icon" disabled={busy} title="Удалить из общего каталога"
                aria-label={'Удалить из каталога ' + title} onClick={() => start({ type: 'remove', id })}><Trash2 size={16} /></button>
            </>}
          </div>}
        </article>
      })}
      {!rows.length && <div className="mc-empty">
        {query.trim() ? <>Ничего не найдено. <button type="button" onClick={() => setQuery('')}>Сбросить поиск</button></>
          : view === 'trash' ? 'Корзина пуста' : view === 'unused' ? 'Все материалы уже привязаны к видам печати' : 'Добавьте первый материал в каталог'}
      </div>}
    </div>}
    {!action && <div className="mc-footer">
      <div><span role="status">{notice}</span> Чтобы обновить сайт, сохраните и опубликуйте черновик после закрытия каталога.</div>
      {undo && <button type="button" className="mc-text" disabled={busy} onClick={() => {
        onBatch(undo)
        setUndo(undefined)
        setNotice('Последнее массовое действие отменено.')
        clearSelection()
      }}><Undo2 size={15} />Отменить действие</button>}
      <button type="button" onClick={cancel}>Готово</button>
    </div>}
  </dialog>
}
