import { useState, type FormEvent } from 'react'
import { ArrowUp, ArrowDownRight, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { addPrivacySection, privacyOrder, setPrivacyRemoved, type PrivacyDocument, type PrivacySection } from '@/lib/privacy'
import { useInlineEditing } from './InlineField'
import { OrderedItems } from './OrderedItems'

function goTo(id: string) {
  const node = document.getElementById(id)
  node?.focus({ preventScroll: true })
  node?.scrollIntoView({ block: 'start', behavior: 'instant' })
}

export function PrivacyEditor({ doc }: { doc: PrivacyDocument }) {
  const { busy, changeBatch } = useInlineEditing()
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState('')
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const result = addPrivacySection(doc, String(data.get('title')), String(data.get('body')))
    if (!result.patch) return setError(result.error)
    changeBatch?.(result.patch)
    setAdding(false)
    requestAnimationFrame(() => goTo('privacy-' + result.id))
  }
  return <div id="privacy-editor" className="privacy-editor" tabIndex={-1} role="region" aria-label="Разделы документа">
    <div className="privacy-editor__top">
      <strong>Разделы документа <small>{doc.current.length}</small></strong>
      {!adding && <button className="privacy-action" type="button" disabled={busy} onClick={() => {
        setAdding(true)
        setError('')
        setDeleting('')
      }}><Plus size={17} />Добавить раздел</button>}
    </div>
    <div className="privacy-editor__hint">Перетащите раздел за номер. Нажмите на название, чтобы перейти к тексту и изменить его. Нумерация обновится автоматически.</div>
    {adding && <form onSubmit={submit} onInput={() => setError('')} onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); setAdding(false) }
    }}>
      <label>Название раздела<input autoFocus name="title" placeholder="Без номера" required maxLength={4000} /></label>
      <label>Текст раздела<textarea name="body" rows={5} placeholder="Разделяйте абзацы пустой строкой" required /></label>
      {error && <span role="alert">{error}</span>}
      <div className="privacy-editor__actions">
        <button className="privacy-action" type="submit" disabled={busy}>Добавить в документ</button>
        <button className="privacy-action secondary" type="button" onClick={() => setAdding(false)}>Отмена</button>
      </div>
    </form>}
    <ol>
      <OrderedItems items={doc.current} orderKey={privacyOrder} resolved allIds={doc.ids} id={entry => entry.id} label="Раздел">
        {({ id, title }, _, row) => <li {...row.props}>
          {row.tools}
          <button type="button" className="privacy-editor__jump" onClick={() => goTo('privacy-' + id)}>
            {title}<ArrowDownRight size={16} aria-hidden />
          </button>
          <button type="button" className="privacy-editor__trash" disabled={busy} aria-label={'Удалить раздел «' + title + '»'}
            title="Удалить раздел" onClick={() => setDeleting(id)}><Trash2 size={17} /></button>
          {deleting === id && <div className="privacy-editor__actions" data-reorder-controls>
            <span>Удалить раздел со всем текстом?</span>
            <button type="button" className="privacy-action secondary" onClick={() => setDeleting('')}>Отмена</button>
            <button type="button" className="privacy-action danger" disabled={busy} onClick={() => {
              changeBatch?.(setPrivacyRemoved(doc, id, true))
              setDeleting('')
            }}>Удалить раздел</button>
          </div>}
        </li>}
      </OrderedItems>
    </ol>
    {doc.removed.length > 0 && <details>
      <summary>Удалённые разделы ({doc.removed.length})</summary>
      {doc.removed.map(({ id, title }) => <div key={id} className="privacy-editor__actions">
        <span>{title}</span>
        <button type="button" disabled={busy} className="privacy-action secondary"
          onClick={() => changeBatch?.(setPrivacyRemoved(doc, id, false))}><RotateCcw size={15} />Восстановить</button>
      </div>)}
    </details>}
  </div>
}

export function PrivacySectionTools({ chapter }: { chapter: PrivacySection }) {
  const { changeBatch, busy } = useInlineEditing()
  const { prefix, texts, extra } = chapter
  const index = Math.max(texts.length, ...extra.map(n => Number(n) + 1))
  const paragraphs = [...extra, index].join(',')
  function addParagraph() {
    const key = prefix + 'text.' + index
    changeBatch?.({ [prefix + 'paragraphs']: paragraphs, [key]: '' })
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>('[data-edit-text="' + key + '"]')
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
  }
  return <div className="privacy-section-tools">
    <button className="privacy-action secondary" type="button" disabled={busy || paragraphs.length > 4000} onClick={addParagraph}>
      <Plus size={15} />Добавить абзац
    </button>
    <button className="privacy-action secondary" type="button" onClick={() => goTo('privacy-editor')}>
      <ArrowUp size={15} />К разделам
    </button>
  </div>
}
