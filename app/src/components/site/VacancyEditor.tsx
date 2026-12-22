import { useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react'
import { useSiteSnapshot } from '@/lib/site-cms'
import { excludedJobKey, vacancyKeysToRemove, vacancyLink, vacancyOrderKey, vacancyPrefix, type CareerVacancy } from '@/lib/vacancies'
import { useInlineEditing } from './InlineField'
import { VacancySync } from './VacancySync'
import './VacancyEditor.css'

function revealCard(id: string) {
  requestAnimationFrame(() => {
    const card = document.getElementById('vacancy-' + id)
    card?.focus({ preventScroll: true })
    card?.scrollIntoView({ block: 'nearest' })
  })
}

export function AddVacancy({ cards }: { cards: CareerVacancy[] }) {
  const { busy, change } = useInlineEditing()
  const dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const title = name.trim().replace(/\s+/g, ' ')
  const duplicate = !!title && cards.some(card =>
    card.title.trim().replace(/\s+/g, ' ').toLowerCase() === title.toLowerCase())
  const href = vacancyLink(address)
  const invalid = !!address.trim() && !href
  const allowed = !busy && title && !duplicate && !invalid

  return <div className="vacancy-manage">
    <div>
      <button className="vacancy-create" disabled={busy} type="button" onClick={() => dialog.current?.showModal()}>
        <Plus size={18} />Добавить вакансию
      </button>
      <p role="status">На сайте {cards.filter(card => card.visible).length} из {cards.length}</p>
    </div>
    <VacancySync disabled={busy} />
    <dialog ref={dialog} className="vacancy-dialog" aria-labelledby="create-vacancy" data-lenis-prevent
      onClose={() => {
        setName('')
        setAddress('')
        dialog.current?.querySelector('form')?.reset()
      }}>
      <form onSubmit={event => {
        event.preventDefault()
        if (!allowed) return
        const data = new FormData(event.currentTarget)
        const id = 'n' + Date.now().toString(36)
        const key = vacancyPrefix + id + '.'
        change(key + 'title', title)
        change(key + 'text', String(data.get('description') ?? '').trim())
        if (href) change(key + 'applyUrl', href)
        if (data.has('hidden')) change(key + 'hidden', '1')
        change(vacancyOrderKey, [id, ...cards.map(card => card.id)].join(','))
        dialog.current?.close()
        revealCard(id)
      }}>
        <header>
          <h2 id="create-vacancy">Новая вакансия</h2>
          <button type="button" aria-label="Закрыть" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </header>
        <label>Название
          <input required value={name} onChange={event => setName(event.target.value)} maxLength={200}
            autoComplete="off" placeholder="Например, графический дизайнер" aria-invalid={duplicate} />
        </label>
        {duplicate && <p role="alert">Такое название уже есть. Уточните должность или место работы.</p>}
        <label>Описание
          <textarea name="description" rows={4} maxLength={4000} placeholder="Задачи, условия и требования" />
        </label>
        <label>Ссылка на объявление
          <input value={address} onChange={event => setAddress(event.target.value)} inputMode="url"
            spellCheck={false} autoCapitalize="none" placeholder="https://hh.ru/vacancy/…" aria-invalid={invalid} />
        </label>
        {invalid ? <p role="alert">Укажите прямую HTTPS-ссылку на объявление.</p>
          : href ? <a target="_blank" rel="noopener noreferrer" href={href}>Проверить ссылку ↗</a>
          : <p>Без ссылки в карточке будет только «Заказать звонок».</p>}
        <label className="vacancy-hide"><input type="checkbox" name="hidden" />Пока скрыть от посетителей</label>
        <button className="vacancy-create" type="submit" disabled={!allowed}>Добавить в черновик</button>
      </form>
    </dialog>
  </div>
}

export function VacancyControls({ cards, position, grip }: { grip: ReactNode; cards: CareerVacancy[]; position: number }) {
  const { busy, change } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const [confirm, setConfirm] = useState(false)
  const card = cards[position]
  const label = card.title.trim() || 'Вакансия ' + (position + 1)

  function move(to: number) {
    const ids = cards.map(item => item.id)
    ids.splice(position, 1)
    ids.splice(to, 0, card.id)
    change(vacancyOrderKey, ids.join(','))
    revealCard(card.id)
  }

  function remove() {
    const rest = cards.filter(item => item.id !== card.id)
    change(vacancyOrderKey, rest.map(item => item.id).join(','))
    if (card.hhId) change(excludedJobKey(card.hhId), '1')
    for (const key of vacancyKeysToRemove(content, card.id)) change(key, undefined)
    const next = rest[position] ?? rest.at(-1)
    if (next) revealCard(next.id)
  }

  return <div className="vacancy-controls" role="group" aria-label={'Управление вакансией «' + label + '»'}>
    {confirm ? <>
      <strong>Удалить вакансию «{label}» из черновика?</strong>
      <button type="button" disabled={busy} onClick={() => setConfirm(false)}>Отмена</button>
      <button type="button" className="vacancy-delete" disabled={busy} onClick={remove}>Да, удалить</button>
    </> : <>
      {grip || <span>{position + 1}</span>}
      <button type="button" disabled={busy || !position} aria-label={'Переместить выше — ' + label}
        title="Переместить выше" onClick={() => move(position - 1)}><ArrowUp size={17} /></button>
      <button type="button" disabled={busy || position === cards.length - 1} aria-label={'Переместить ниже — ' + label}
        title="Переместить ниже" onClick={() => move(position + 1)}><ArrowDown size={17} /></button>
      {!card.archived && <button type="button" disabled={busy} onClick={() => change(card.key + 'hidden', card.hidden ? undefined : '1')}>
        {card.hidden ? <><Eye size={16} />Показать</> : <><EyeOff size={16} />Скрыть</>}
      </button>}
      {card.synced && <span className="vacancy-source">{card.archived ? 'Архив hh.ru' : 'hh.ru'}</span>}
      <button type="button" className="vacancy-delete" disabled={busy} onClick={() => setConfirm(true)}
        aria-label={'Удалить вакансию — ' + label} title="Удалить вакансию"><Trash2 size={16} /></button>
      {!card.visible && !card.archived && <strong role="status">{card.hidden ? 'Скрыта' : 'Укажите название для показа'}</strong>}
    </>}
  </div>
}
