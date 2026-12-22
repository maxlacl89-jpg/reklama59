import { useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react'
import { tourKey } from '@/data/excursions'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { speakerIds, tourKeysToRemove, tourOrderKey, type TourCardData } from '@/lib/tours'
import { useInlineEditing } from './InlineField'
import './VacancyEditor.css'
import './TourEditor.css'

function revealTour(slug?: string) {
  requestAnimationFrame(() => {
    const card = document.getElementById(slug ? 'tour-card-' + slug : 'tour-add')
    card?.focus({ preventScroll: true })
    card?.scrollIntoView({ block: 'nearest' })
  })
}

export function AddTour({ cards }: { cards: TourCardData[] }) {
  const { busy, change } = useInlineEditing()
  const dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const title = name.trim().replace(/\s+/g, ' ')
  const duplicate = !!title && cards.some(card =>
    card.title.replace(/\s+/g, ' ').toLowerCase() === title.toLowerCase())
  const allowed = !!title && !duplicate && !busy

  return <div className="vacancy-manage tour-manage">
    <button className="vacancy-create" id="tour-add" type="button" disabled={busy}
      onClick={() => dialog.current?.showModal()}><Plus size={18} />Добавить экскурсию</button>
    <p role="status">К показу после публикации — {cards.filter(tour => tour.visible).length} из {cards.length}</p>
    <dialog ref={dialog} className="vacancy-dialog" aria-labelledby="create-tour" data-lenis-prevent
      onClose={() => {
        setName('')
        dialog.current?.querySelector('form')?.reset()
      }}>
      <form onSubmit={event => {
        event.preventDefault()
        if (!allowed) return
        const data = new FormData(event.currentTarget)
        const slug = 'tour-' + Date.now().toString(36)
        const key = tourKey(slug)
        change(key + 'title', title)
        change(key + 'summary', String(data.get('summary') ?? '').trim())
        change(key + 'description', String(data.get('description') ?? '').trim())
        if (data.has('hidden')) change(key + 'hidden', '1')
        change(tourOrderKey, [slug, ...cards.map(card => card.slug)].join(','))
        dialog.current?.close()
        revealTour(slug)
      }}>
        <header>
          <h2 id="create-tour">Новая экскурсия</h2>
          <button type="button" aria-label="Закрыть" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </header>
        <label>Название
          <input required value={name} onChange={event => setName(event.target.value)} maxLength={200}
            autoComplete="off" placeholder="Например, секреты печатного цеха" aria-invalid={duplicate} />
        </label>
        {duplicate && <p role="alert">Экскурсия с таким названием уже есть.</p>}
        <label>Краткий анонс
          <textarea name="summary" rows={2} maxLength={4000} placeholder="Что увидят гости?" />
        </label>
        <label>Подробное описание
          <textarea name="description" rows={4} maxLength={4000} placeholder="Как пройдёт экскурсия?" />
        </label>
        <p>На карточке можно заменить обложку. Откройте программу по стрелке, чтобы заполнить этапы, выбрать спикеров и заменить фотографии.</p>
        <label className="vacancy-hide"><input type="checkbox" name="hidden" />Пока скрыть от посетителей</label>
        <button className="vacancy-create" type="submit" disabled={!allowed}>Добавить в черновик</button>
      </form>
    </dialog>
  </div>
}

export function TourControls({ cards, position, grip }: { grip: ReactNode; cards: TourCardData[]; position: number }) {
  const { busy, change } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const [confirm, setConfirm] = useState(false)
  const tour = cards[position]
  const label = tour.title || 'Экскурсия ' + (position + 1)

  function move(to: number) {
    const slugs = cards.map(card => card.slug)
    slugs.splice(position, 1)
    slugs.splice(to, 0, tour.slug)
    change(tourOrderKey, slugs.join(','))
    revealTour(tour.slug)
  }

  function remove() {
    const rest = cards.filter(item => item.slug !== tour.slug)
    change(tourOrderKey, rest.map(item => item.slug).join(','))
    for (const key of tourKeysToRemove(content, tour.slug)) change(key, undefined)
    revealTour((rest[position] ?? rest.at(-1))?.slug)
  }

  return <div className="vacancy-controls tour-controls" role="group" aria-label={'Управление экскурсией «' + label + '»'}>
    {confirm ? <>
      <strong>Удалить «{label}» вместе со страницей из черновика?</strong>
      <button type="button" disabled={busy} onClick={() => setConfirm(false)}>Отмена</button>
      <button type="button" className="vacancy-delete" disabled={busy} onClick={remove}>Да, удалить</button>
    </> : <>
      {grip}
      <button type="button" disabled={busy || position === 0} onClick={() => move(position - 1)}
        title="Переместить выше" aria-label={'Переместить выше — ' + label}><ArrowUp size={17} /></button>
      <button type="button" disabled={busy || position === cards.length - 1} onClick={() => move(position + 1)}
        title="Переместить ниже" aria-label={'Переместить ниже — ' + label}><ArrowDown size={17} /></button>
      <button type="button" disabled={busy} onClick={() => change(tour.key + 'hidden', tour.hidden ? undefined : '1')}>
        {tour.hidden ? <><Eye size={16} />Показать</> : <><EyeOff size={16} />Скрыть</>}
      </button>
      <button type="button" disabled={busy} className="vacancy-delete" onClick={() => setConfirm(true)}
        title="Удалить экскурсию" aria-label={'Удалить экскурсию — ' + label}><Trash2 size={16} /></button>
      {!tour.visible && <strong role="status">{tour.hidden ? 'Скрыта от посетителей' : 'Укажите название для показа'}</strong>}
    </>}
  </div>
}

export function TourSpeakers({ tour }: { tour: TourCardData }) {
  const { busy, change } = useInlineEditing()
  const field = useSiteValue()
  return <fieldset className="tour-presenters" disabled={busy}>
    <legend>Кто ведёт эту экскурсию</legend>
    {speakerIds.map(id => <label key={id}>
      <input type="checkbox" checked={tour.speakers.includes(id)} onChange={event => {
        const ids = event.target.checked ? [...tour.speakers, id] : tour.speakers.filter(item => item !== id)
        change(tour.key + 'speakers', ids.join(','))
      }} />
      {field('site.speaker.' + id + '.name') || 'Без имени'}
    </label>)}
    <p>Имена, должности и портреты общие для всех экскурсий.</p>
  </fieldset>
}
