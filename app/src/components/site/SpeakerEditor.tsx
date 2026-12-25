import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Eye, EyeOff, Pencil, Plus, RotateCcw, Trash2, Users, X } from 'lucide-react'
import type { Speaker } from '@/data/excursions'
import { photoAt, useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { overviewKey, removeSpeaker, speakerAssignments, speakerCatalog, speakerHidden, speakerOverview,
  speakerInitials, speakerPrefix, speakerVisibilityPatch, toggleSpeaker, visibleSpeakers, type TourCardData } from '@/lib/tours'
import { useInlineEditing } from './InlineField'
import './TourEditor.css'

type Props = { tour?: TourCardData; cards: TourCardData[]; ids: Speaker[] }

function Avatar({ id }: { id: Speaker }) {
  const field = useSiteValue()
  const { content } = useSiteSnapshot()
  const key = speakerPrefix(id)
  const src = field(key + 'photo').split('#cms=')[0]
  const photo = photoAt(content, key + 'photo')
  return src ? <img src={src} alt="" style={photo && { objectPosition: photo.x + '% ' + photo.y + '%' }} />
    : <span className="speaker-initials">{speakerInitials(field(key + 'name'))}</span>
}

function SpeakerProfile({ id, tour, cards, saving, setSaving, done }: Omit<Props, 'ids'> & {
  id: Speaker | 'new'; saving: boolean; setSaving: (value: boolean) => void; done: () => void
}) {
  const field = useSiteValue()
  const { content } = useSiteSnapshot()
  const { upload, busy, change, changeBatch } = useInlineEditing()
  const creating = id === 'new'
  const prefix = creating ? '' : speakerPrefix(id)
  const overview = speakerOverview(content, cards)
  const [name, setName] = useState(creating ? '' : field(prefix + 'name'))
  const [slugs, setSlugs] = useState(() => new Set(creating ? (tour ? [tour.slug] : [])
    : cards.filter(card => card.speakers.includes(id)).map(card => card.slug)))
  const [placement, setPlacement] = useState<boolean | undefined>(creating && !tour ? true : undefined)
  const byTours = overview.visible.some(card => slugs.has(card.slug))
  const onOverview = placement ?? (overview.automatic ? byTours : !creating && overview.ids.includes(id))
  const [photo, setPhoto] = useState<File>()
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || saving || !name.trim()) return
    const data = new FormData(event.currentTarget)
    const values = { name: name.trim(), role: String(data.get('role')).trim(), company: String(data.get('company')).trim() }
    const newId: Speaker = creating ? ('sp-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12)) as Speaker : id
    const patch = {
      ...speakerAssignments(content, newId, slugs, onOverview),
      ...speakerVisibilityPatch(newId, data.has('hidden')),
    }
    if (Object.values(patch).some(value => value && value.length > 4000)) {
      setError('Список спикеров слишком длинный. Сократите выбор.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const object = photo && await upload?.(photo)
      const key = speakerPrefix(newId)
      changeBatch?.(patch)
      for (const [part, value] of Object.entries(values)) {
        const previous = field(key + part)
        if (value !== previous) change(key + part, value, previous)
      }
      if (object) change(key + 'photo', { object, alt: '', x: 50, y: 50 })
      done()
    } catch {
      setError('Не удалось загрузить фото. Выберите другое изображение или повторите попытку.')
    } finally { setSaving(false) }
  }

  return <form onSubmit={submit} className="speaker-form">
    <div className="speaker-photo">
      {preview ? <img src={preview} alt="" /> : creating ? <span className="speaker-initials">{speakerInitials(name)}</span> : <Avatar id={id} />}
      <label>Фотография<input type="file" accept="image/*" disabled={saving} onChange={event => {
        const file = event.target.files?.[0]
        setPhoto(file)
        setPreview(file ? URL.createObjectURL(file) : '')
        setError('')
      }} /></label>
    </div>
    <label>ФИО<input autoFocus required value={name} onChange={event => setName(event.target.value)} maxLength={4000} /></label>
    <div className="speaker-fields">
      <label>Должность<input name="role" maxLength={4000} defaultValue={creating ? '' : field(prefix + 'role')} /></label>
      <label>Компания<input name="company" maxLength={4000} defaultValue={creating ? 'Реклама59' : field(prefix + 'company')} /></label>
    </div>
    <fieldset>
      <legend>Какие экскурсии ведёт</legend>
      {cards.map(card => <label key={card.slug}>
        <input type="checkbox" checked={slugs.has(card.slug)} onChange={event => {
          const next = new Set(slugs)
          if (event.target.checked) next.add(card.slug)
          else next.delete(card.slug)
          setSlugs(next)
        }} />
        {card.title || 'Без названия'}{!card.visible && ' (скрыта)'}
      </label>)}
      {!cards.length && <small>Экскурсий пока нет.</small>}
    </fieldset>
    <label className="speaker-overview"><input type="checkbox" checked={onOverview}
      onChange={event => setPlacement(event.target.checked)} />Включить в список на общей странице «Бизнес-экскурсии»</label>
    <small>{overview.automatic && byTours !== onOverview
      ? 'Общая страница перейдёт на ручной выбор. Остальные спикеры сохранятся.'
      : 'Имя, должность, компания и портрет обновятся во всех программах этого спикера.'}</small>
    <label className="speaker-overview"><input type="checkbox" name="hidden"
      defaultChecked={!creating && speakerHidden(content, id)} />Временно скрыть на всём сайте</label>
    <small>Спикер исчезнет с общей страницы и из всех экскурсий. Назначения и порядок сохранятся.</small>
    {error && <span role="alert">{error}</span>}
    <footer>
      <button type="button" disabled={saving} onClick={done}>Назад к списку</button>
      <button className="speaker-primary" type="submit" disabled={!name.trim() || busy || saving}>
        {saving ? 'Сохраняем…' : creating ? 'Добавить в черновик' : 'Применить'}
      </button>
    </footer>
  </form>
}

export function SpeakerEditor({ cards, ids, tour }: Props) {
  const { content } = useSiteSnapshot()
  const { change, changeBatch, busy } = useInlineEditing()
  const field = useSiteValue()
  const dialog = useRef<HTMLDialogElement>(null)
  const [edit, setEdit] = useState<Speaker | 'new' | null>(null)
  const [removing, setRemoving] = useState<Speaker | null>(null)
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(false)
  const catalog = speakerCatalog(content)
  const visibleCount = visibleSpeakers(content, ids).length
  const status = 'Выбрано ' + ids.length + ' из ' + catalog.ids.length + (ids.length > visibleCount ? ' · Скрыто ' + (ids.length - visibleCount) : '')
  const automatic = !tour && speakerOverview(content, cards).automatic
  const name = (id: Speaker) => field(speakerPrefix(id) + 'name') || 'Без имени'
  const results = catalog.ids.filter(id => [name(id), field(speakerPrefix(id) + 'company'), field(speakerPrefix(id) + 'role')]
    .join(' ').toLowerCase().includes(search.trim().toLowerCase()))

  function show(profile: typeof edit) {
    setRemoving(null)
    setSearch('')
    setEdit(profile)
    setOpen(true)
    if (!dialog.current?.open) dialog.current?.showModal()
    dialog.current?.scrollTo(0, 0)
  }

  return <div className="speaker-editor" data-reorder-controls>
    <button id="speaker-manager" type="button" disabled={busy} className="speaker-primary" onClick={() => show(null)}>
      <Users size={17} />Выбрать спикеров
    </button>
    <button type="button" disabled={busy} onClick={() => show('new')}><Plus size={17} />Добавить спикера</button>
    <span role="status">{tour ? 'В программе' : automatic ? 'Автоматически по экскурсиям' : 'Вручную'} · {status}</span>
    <dialog ref={dialog} className="speaker-dialog" aria-labelledby="speakers-heading" data-lenis-prevent
      onCancel={event => { if (saving) event.preventDefault() }} onClose={() => setOpen(false)}>
      {open && <>
        <header>
          <strong id="speakers-heading">{edit ? edit === 'new' ? 'Новый спикер' : 'Карточка спикера' : 'Выбор спикеров'}</strong>
          <button type="button" aria-label="Закрыть" disabled={saving} onClick={() => dialog.current?.close()}><X size={19} /></button>
        </header>
        {edit ? <SpeakerProfile id={edit} cards={cards} tour={tour} saving={saving} setSaving={setSaving} done={() => show(null)} /> : <>
          <strong>{tour ? 'Кто ведёт «' + tour.title + '»' : 'Общая страница «Бизнес-экскурсии»'}</strong>
          {!tour && <div className="speaker-modes">
            <button type="button" aria-pressed={automatic} disabled={busy} onClick={() => change(overviewKey, undefined)}>По экскурсиям</button>
            <button type="button" aria-pressed={!automatic} disabled={busy} onClick={() => change(overviewKey, ids.join(','))}>Вручную</button>
          </div>}
          <small>{tour ? 'Отметьте ведущих этой программы. Чтобы назначить другие экскурсии, откройте карточку спикера.'
            : automatic ? 'Здесь собраны ведущие открытых экскурсий без повторов. Если изменить галочки, список перейдёт на ручной выбор.'
              : 'Галочки меняют список на общей странице. Состав ведущих в самих экскурсиях сохранится.'}</small>
          <small>Кнопка «Скрыть» убирает спикера с общей страницы и из всех экскурсий, сохраняя назначения.</small>
          <div className="speaker-search">
            <input type="search" aria-label="Поиск спикера" placeholder="Имя, должность или компания" value={search}
              onChange={event => setSearch(event.target.value)} />
            <button type="button" onClick={() => show('new')} disabled={busy}><Plus size={16} />Добавить спикера</button>
          </div>
          <ul>{results.map(id => {
            const assigned = cards.filter(card => card.speakers.includes(id))
            const hidden = speakerHidden(content, id)
            const action = hidden ? 'Показать' : 'Скрыть'
            return <li key={id} data-hidden={hidden}>
              <label>
                <input type="checkbox" aria-label={name(id)} checked={ids.includes(id)} disabled={busy}
                  onChange={event => change(tour ? tour.key + 'speakers' : overviewKey, toggleSpeaker(ids, id, event.target.checked).join(','))} />
                <Avatar id={id} />
                <span>{name(id)}
                  {hidden && <small className="speaker-hidden">Скрыт на всём сайте</small>}
                  <small>{[field(speakerPrefix(id) + 'role'), field(speakerPrefix(id) + 'company')].filter(Boolean).join(' · ')}</small>
                  <small>{assigned.length ? assigned.map(t => (t.title || 'Без названия') + (t.visible ? '' : ' (скрыта)')).join(' · ') : 'Нет назначенных экскурсий'}</small>
                </span>
              </label>
              <button type="button" className="speaker-visibility" disabled={busy}
                aria-label={action + ' на всём сайте · ' + name(id)}
                onClick={() => {
                  setRemoving(null)
                  changeBatch?.(speakerVisibilityPatch(id, !hidden))
                }}>
                {hidden ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}{action}
              </button>
              <button type="button" aria-label={'Изменить карточку · ' + name(id)} title="Карточка и экскурсии" onClick={() => show(id)}><Pencil size={16} /></button>
              <button type="button" aria-label={'Удалить из каталога · ' + name(id)} title="Удалить из каталога" disabled={busy}
                onClick={() => setRemoving(id)}><Trash2 size={16} /></button>
              {removing === id && <div className="speaker-confirm">
                <span>Удалить спикера из каталога и всех программ?</span>
                <button type="button" onClick={() => setRemoving(null)}>Отмена</button>
                <button className="speaker-delete" type="button" disabled={busy} onClick={() => {
                  changeBatch?.(removeSpeaker(content, id, true))
                  setRemoving(null)
                }}>Удалить</button>
              </div>}
            </li>
          })}</ul>
          {!results.length && <small>{search ? 'Ничего не найдено.' : 'Добавьте первого спикера.'}</small>}
          {!!catalog.removed.length && <details>
            <summary>Удалённые спикеры ({catalog.removed.length})</summary>
            <small>Карточка вернётся в каталог. Экскурсии нужно выбрать заново.</small>
            {catalog.removed.map(id => <div key={id} className="speaker-confirm">
              <span>{name(id)}</span><button type="button" disabled={busy} onClick={() => changeBatch?.(removeSpeaker(content, id, false))}>
                <RotateCcw size={15} />Восстановить
              </button>
            </div>)}
          </details>}
          <footer>
            <span role="status">{status}</span>
            <button type="button" className="speaker-primary" onClick={() => dialog.current?.close()}>Готово</button>
          </footer>
        </>}
      </>}
    </dialog>
  </div>
}
