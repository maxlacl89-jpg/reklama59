import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, ImagePlus, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { addWorkStep, setStepState, type Steps } from '@/lib/work-steps'
import { useSiteValue } from '@/lib/site-fields'
import { useInlineEditing } from './InlineField'
import { AnimatedField } from './WordReveal'
import { CompanyPhoto } from './ProjectCarousel'
import { OrderedItems } from './OrderedItems'
import './WorkSteps.css'

export function WorkSteps({ list, company = false }: { list: Steps; company?: boolean }) {
  const { active, changeBatch, busy, choose } = useInlineEditing()
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState('')
  const [error, setError] = useState('')
  const field = useSiteValue()
  const current = list.steps.filter(s => !s.removed && (active || !s.hidden))
  const removed = list.steps.filter(s => s.removed)
  const Container = company ? 'div' : 'ol'
  const Row = company ? 'div' : 'li'

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title = String(data.get('title') ?? '').trim()
    if (!title) return setError('Введите название этапа.')
    const patch = addWorkStep(list, title, String(data.get('text') ?? ''))
    if (!patch) return setError('Список этапов слишком длинный.')
    changeBatch?.(patch)
    setAdding(false)
  }

  return <div className="work-steps">
    <Container className={company ? 'company-services' : undefined}>
      <OrderedItems items={current} orderKey={list.order} id={s => s.id} label="Этап" resolved allIds={list.ids}>
        {(step, _, row) => {
          const image = step.photo && field(step.photo)
          const name = field(step.title)
          return <Row {...row.props} className={company ? 'editorial-body__panel' : undefined} data-step-hidden={step.hidden || undefined}>
            {row.grip || (!company && <small aria-hidden>{String(row.position + 1).padStart(2, '0')}</small>)}
            <div className="work-step-body">
              {step.photo && (image.split('#cms=')[0] ? <CompanyPhoto loading="lazy" alt={name} fieldKey={step.photo} src={image} />
                : active && <button className="work-step-photo" onClick={() => choose(step.photo)}><ImagePlus size={18} />Добавить фото</button>)}
              <h3 className={company ? 'mt-5 text-2xl font-semibold leading-tight tracking-tight' : undefined}>
                <AnimatedField fieldKey={step.title} heading />
              </h3>
              {(active || field(step.text)) && <p className={company ? 'mt-2 text-base text-[#50544f]' : undefined}>
                <AnimatedField fieldKey={step.text} delay={company ? 90 : 0} />
              </p>}
              {active && <div className="step-tools" data-reorder-controls>
                {deleting === step.id ? <>
                  <span>Удалить этап «{name}»?</span>
                  <button disabled={busy} onClick={() => setDeleting('')}>Отмена</button>
                  <button disabled={busy} className="step-remove" onClick={() => {
                    changeBatch?.(setStepState(list, step.id, 'remove')); setDeleting('')
                  }}>Удалить этап</button>
                </> : <>
                  <button disabled={busy} aria-label={(step.hidden ? 'Показать · ' : 'Скрыть · ') + name}
                    onClick={() => changeBatch?.(setStepState(list, step.id, step.hidden ? 'show' : 'hide'))}>
                    {step.hidden ? <Eye size={16} /> : <EyeOff size={16} />}{step.hidden ? 'Показать' : 'Скрыть'}
                  </button>
                  <button disabled={busy} aria-label={'Удалить · ' + name} onClick={() => setDeleting(step.id)}><Trash2 size={15} />Удалить</button>
                </>}
              </div>}
            </div>
          </Row>
        }}
      </OrderedItems>
    </Container>
    {active && <div className="step-tools step-add">
      {adding ? <form onSubmit={add}>
        <label>Название этапа<input autoFocus required maxLength={200} name="title" /></label>
        <label>Описание этапа<textarea rows={3} name="text" maxLength={4000} /></label>
        {error && <span role="alert">{error}</span>}
        <button type="submit" className="step-primary" disabled={busy}>Добавить в список</button>
        <button type="button" onClick={() => setAdding(false)}>Отмена</button>
      </form> : <button className="step-primary" disabled={busy} onClick={() => { setError(''); setAdding(true) }}>
        <Plus size={16} />Добавить пункт</button>}
      {removed.length > 0 && <details>
        <summary>Удалённые ({removed.length})</summary>
        {removed.map(step => <button key={step.id} disabled={busy} onClick={() => changeBatch?.(setStepState(list, step.id, 'show'))}>
          <RotateCcw size={15} />Восстановить · {field(step.title)}
        </button>)}
      </details>}
    </div>}
  </div>
}
