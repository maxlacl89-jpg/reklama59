import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { addHistoryYear, changeHistoryState, historyOrder, type HistoryList } from '@/lib/company-history'
import { useContent } from '@/lib/content'
import { useInlineEditing } from './InlineField'
import { OrderedItems } from './OrderedItems'
import { AnimatedText } from './WordReveal'

export function CompanyHistory({ list }: { list: HistoryList }) {
  const { active, busy, changeBatch } = useInlineEditing()
  const { editing, set, pushItem, removeAt } = useContent()
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState('')
  const [error, setError] = useState('')
  const removed = list.entries.filter(entry => entry.removed)
  const latest = Math.max(0, ...list.current.map(entry => /^\d{4}$/.test(entry.year) ? Number(entry.year) : 0))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const year = String(data.get('year') ?? '').trim()
    const text = String(data.get('text') ?? '').trim()
    const result = addHistoryYear(list, year, text)
    if (!result.patch) return setError(result.error)
    if (active) changeBatch?.(result.patch)
    else if (editing) pushItem('company.history', { year, text })
    setAdding(false)
  }

  return <>
    <div className="grid gap-0">
      <OrderedItems items={active ? list.current : list.visible} id={entry => entry.id}
        orderKey={historyOrder} resolved allIds={list.ids} label="Событие">
        {(entry, _, row) => {
          const { id, year, text, hidden } = entry
          const path = 'company.history.' + id + '.'
          return <div {...row.props} className="company-event relative" data-history-hidden={hidden || undefined}>
            <AnimatedText path={path + 'year'} as="span" value={year} editing={editing}
              onChange={value => set(path + 'year', value)} />
            <AnimatedText path={path + 'text'} as="p" value={text} editing={editing} multiline
              className="max-w-2xl leading-relaxed" onChange={value => set(path + 'text', value)} />
            {row.grip}
            {active && <div className="history-tools" data-reorder-controls>
              {deleting === id ? <>
                <span>Удалить {year} год?</span>
                <button type="button" onClick={() => setDeleting('')}>Отмена</button>
                <button type="button" disabled={busy} className="history-delete" onClick={() => {
                  changeBatch?.(changeHistoryState(list, id, 'remove'))
                  setDeleting('')
                }}>Удалить год</button>
              </> : <>
                {hidden && <span>Скрыто на сайте</span>}
                <button type="button" disabled={busy} aria-label={(hidden ? 'Показать ' : 'Скрыть ') + year + ' год'}
                  onClick={() => changeBatch?.(changeHistoryState(list, id, hidden ? 'show' : 'hide'))}>
                  {hidden ? <Eye size={16} /> : <EyeOff size={16} />}{hidden ? 'Показать' : 'Скрыть'}
                </button>
                <button type="button" disabled={busy} aria-label={'Удалить ' + year + ' год'}
                  onClick={() => setDeleting(id)}><Trash2 size={15} />Удалить</button>
              </>}
            </div>}
            {editing && !active && <button type="button" onClick={() => removeAt('company.history', Number(id))}>Удалить</button>}
          </div>
        }}
      </OrderedItems>
    </div>
    {(active || editing) && <div className="history-tools history-manage" data-reorder-controls>
      {adding ? <form onSubmit={submit} onInput={() => setError('')} onKeyDown={event => {
        if (event.key === 'Escape') { event.stopPropagation(); setAdding(false) }
      }}>
        <label>Год<input autoFocus name="year" required inputMode="numeric" maxLength={4}
          defaultValue={latest && latest < 9999 ? latest + 1 : ''} onFocus={event => event.currentTarget.select()} /></label>
        <label>Описание события<textarea name="text" rows={3} maxLength={4000} placeholder="Что произошло в этом году?" /></label>
        {error && <span role="alert">{error}</span>}
        <button type="submit" className="history-primary" disabled={busy}>Добавить в историю</button>
        <button type="button" onClick={() => setAdding(false)}>Отмена</button>
      </form> : <button type="button" className="history-primary" disabled={busy} onClick={() => {
        setError('')
        setAdding(true)
      }}><Plus size={17} />Добавить год</button>}
      {active && removed.length > 0 && <details>
        <summary>Удалённые годы ({removed.length})</summary>
        {removed.map(entry => <div key={entry.id} className="history-removed">
          <span>{entry.year} {entry.hidden && '· скрыто'} {entry.text && '— ' + entry.text}</span>
          <button type="button" disabled={busy} aria-label={'Восстановить ' + entry.year + ' год'}
            onClick={() => changeBatch?.(changeHistoryState(list, entry.id, 'restore'))}>
            <RotateCcw size={15} />Восстановить
          </button>
        </div>)}
      </details>}
    </div>}
  </>
}
