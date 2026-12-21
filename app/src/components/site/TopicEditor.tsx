import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical, ListOrdered, Plus, Trash2, X } from 'lucide-react'
import { nextTopic, topicKey, topicOrderKey } from '@/lib/contact-topics'
import { useSiteValue } from '@/lib/site-fields'
import { typeKey } from '@/lib/typography'
import { useInlineEditing } from './InlineField'
import './TopicEditor.css'

export default function TopicEditor({ ids }: { ids: string[] }) {
  const { busy, change } = useInlineEditing()
  const field = useSiteValue()
  const dialog = useRef<HTMLDialogElement>(null)
  const addInput = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [drag, setDrag] = useState('')
  const [over, setOver] = useState(-1)
  const title = name.trim()
  const duplicate = title && ids.some(id => field(topicKey(id)).trim().toLowerCase() === title.toLowerCase())

  function order(next: string[]) {
    change(topicOrderKey, next.join(','))
  }

  function add() {
    if (!title || duplicate || busy) return
    const id = nextTopic(ids)
    change(topicKey(id), title)
    order([...ids, id])
    setName('')
    addInput.current?.focus()
    requestAnimationFrame(() => dialog.current?.querySelector('li:last-child')?.scrollIntoView({ block: 'nearest' }))
  }

  function move(id: string, index: number) {
    if (busy || index < 0 || index >= ids.length || !ids.includes(id)) return
    const next = ids.filter(item => item !== id)
    next.splice(index, 0, id)
    order(next)
    requestAnimationFrame(() => dialog.current?.querySelectorAll('li')[index]?.scrollIntoView({ block: 'nearest' }))
  }

  function rowAt(x: number, y: number) {
    const list = dialog.current?.querySelector('ol')
    if (!list) return -1
    const bounds = list.getBoundingClientRect()
    if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return -1
    return Array.from(list.children).findIndex(row => row.getBoundingClientRect().bottom > y)
  }

  function remove(id: string, label: string) {
    if (!window.confirm('Удалить услугу «' + label + '» из формы на странице контактов?')) return
    order(ids.filter(item => item !== id))
    change(topicKey(id), undefined)
    change(typeKey(topicKey(id)), undefined)
  }

  return <>
    <button className="topic-manage" type="button" disabled={busy} onClick={() => dialog.current?.showModal()}>
      <ListOrdered size={18} aria-hidden />Управлять услугами
    </button>
    <dialog className="topic-editor" ref={dialog} aria-labelledby="topics-title" data-lenis-prevent
      onClose={() => { setDrag(''); setOver(-1) }}
      onKeyDown={event => {
        if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement) || event.nativeEvent.isComposing) return
        event.preventDefault()
        if (event.target === addInput.current) add()
        else event.target.blur()
      }}>
      <header>
        <h2 id="topics-title">Услуги</h2>
        <button type="button" aria-label="Закрыть" onClick={() => dialog.current?.close()}><X size={20} /></button>
      </header>
      <div className="topic-create">
        <input ref={addInput} value={name} onChange={event => setName(event.target.value)} disabled={busy}
          placeholder="Название новой услуги" aria-label="Название новой услуги" maxLength={4000} autoComplete="off" />
        <button type="button" className="topic-primary" disabled={busy || !title || !!duplicate} onClick={add}>
          <Plus size={16} aria-hidden />Добавить
        </button>
      </div>
      {duplicate && <p role="alert">Такая услуга уже есть в списке.</p>}
      <ol aria-label="Порядок услуг">
        {ids.map((id, index) => {
          const key = topicKey(id)
          const value = field(key)
          const label = value.trim() || 'Услуга ' + (index + 1)
          return <li key={id} data-dragging={drag === id}
            data-drop={drag && over === index && drag !== id ? (ids.indexOf(drag) < index ? 'after' : 'before') : undefined}>
            <span className="topic-grip" title="Перетащить" aria-hidden
              onPointerDown={event => {
                if (busy || !event.isPrimary || event.button !== 0) return
                event.preventDefault()
                event.currentTarget.setPointerCapture(event.pointerId)
                setDrag(id)
              }}
              onPointerMove={event => {
                if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
                const list = dialog.current?.querySelector('ol')
                if (list) {
                  const bounds = list.getBoundingClientRect()
                  if (event.clientY < bounds.top + 24) list.scrollTop -= 12
                  if (event.clientY > bounds.bottom - 24) list.scrollTop += 12
                }
                setOver(rowAt(event.clientX, event.clientY))
              }}
              onPointerUp={event => {
                if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
                const to = rowAt(event.clientX, event.clientY)
                if (to !== index) move(id, to)
                setDrag(''); setOver(-1)
              }}
              onLostPointerCapture={() => { setDrag(''); setOver(-1) }}>
              <GripVertical size={17} />
            </span>
            <input aria-label={'Название услуги ' + (index + 1)} value={value} placeholder="Введите название"
              maxLength={4000} autoComplete="off" disabled={busy}
              onChange={event => change(key, event.target.value, value, event.target.selectionStart ?? undefined)} />
            <button type="button" title="Выше" aria-label={'Выше — ' + label} disabled={busy || index === 0}
              onClick={() => move(id, index - 1)}><ArrowUp size={17} /></button>
            <button type="button" title="Ниже" aria-label={'Ниже — ' + label} disabled={busy || index === ids.length - 1}
              onClick={() => move(id, index + 1)}><ArrowDown size={17} /></button>
            <button type="button" className="topic-delete" title="Удалить" aria-label={'Удалить — ' + label} disabled={busy}
              onClick={() => remove(id, label)}><Trash2 size={16} /></button>
          </li>
        })}
      </ol>
      <div className="topic-done">
        <p>{!ids.length ? 'Пока нет услуг, посетители не увидят этот вопрос.' :
          ids.some(id => !field(topicKey(id)).trim()) ? 'Услуги без названия скрыты от посетителей.' :
          'После правок сохраните и опубликуйте черновик.'}</p>
        <button type="button" className="topic-primary" onClick={() => dialog.current?.close()}>Готово</button>
      </div>
    </dialog>
  </>
}
