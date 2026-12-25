import { useState, type FormEvent } from 'react'
import { Plus, RotateCcw, X } from 'lucide-react'
import type { Project } from '@/data/content'
import { addProjectTag, projectTags, setProjectTagRemoved } from '@/lib/project-tags'
import { useSiteSnapshot } from '@/lib/site-cms'
import { textField, useInlineEditing } from './InlineField'
import { OrderedItems } from './OrderedItems'
import './ProjectTags.css'

export function ProjectTags({ project }: { project: Project }) {
  const { active, busy, changeBatch } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const list = projectTags(project, content)
  const current = list.items.filter(tag => !tag.removed && (active || tag.name.trim()))
  const removed = list.items.filter(tag => tag.removed)
  if (!active && !current.length) return null

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const result = addProjectTag(list, String(new FormData(event.currentTarget).get('name') ?? ''))
    if (!result.patch) return setError(result.error)
    changeBatch?.(result.patch)
    setAdding(false)
  }

  return <div className="project-tags">
    <dt className={active ? 'mb-2 text-sm text-[#50544f]' : 'sr-only'}>{textField('site.projects.workLabel')}</dt>
    <dd className="flex flex-wrap gap-2">
      <OrderedItems items={current} orderKey={list.order} id={tag => tag.id} resolved allIds={list.allIds} label="Вид работ">
        {(tag, index, row) => <span {...row.props} className="project-tag">
          {row.grip}
          {textField(tag.key, tag.name)}
          {active && <button type="button" className="project-tag-remove" disabled={busy}
            aria-label={'Удалить вид работ · ' + (tag.name || index + 1)} title="Удалить вид работ"
            onClick={() => changeBatch?.(setProjectTagRemoved(tag, true))}><X size={15} /></button>}
        </span>}
      </OrderedItems>
      {active && (adding ? <form onSubmit={add} className="project-tag-form">
        <input autoFocus required aria-label="Название вида работ" name="name" placeholder="Например, монтаж"
          disabled={busy} maxLength={200} onChange={() => setError('')} />
        {error && <span role="alert">{error}</span>}
        <button type="submit" disabled={busy}>Добавить</button>
        <button type="button" onClick={() => setAdding(false)}>Отмена</button>
      </form> : <button className="project-tag-add" type="button" disabled={busy}
        onClick={() => { setError(''); setAdding(true) }}><Plus size={16} />Добавить вид работ</button>)}
      {active && removed.length > 0 && <details>
        <summary>Удалённые виды работ ({removed.length})</summary>
        {removed.map(tag => <button key={tag.id} type="button" disabled={busy}
          onClick={() => changeBatch?.(setProjectTagRemoved(tag, false))}>
          <RotateCcw size={14} /> Восстановить · {tag.name.trim() || 'Без названия'}
        </button>)}
      </details>}
    </dd>
  </div>
}
