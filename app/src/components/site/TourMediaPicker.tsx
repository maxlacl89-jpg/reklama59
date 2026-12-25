import { useEffect, useRef, useState } from 'react'
import { Check, Play, X } from 'lucide-react'
import { photoAt, useSiteSnapshot } from '@/lib/site-cms'
import { mediaVideoKey, tourGalleryData, tourMediaGroups, tourSelectionOrder, useSiteValue } from '@/lib/site-fields'
import { useInlineEditing } from './InlineField'
import { StudioVideo } from './StudioVideo'

type Props = { gallery: ReturnType<typeof tourGalleryData>; close: () => void }

export function TourMediaPicker({ gallery, close }: Props) {
  const { content } = useSiteSnapshot()
  const { change, busy } = useInlineEditing()
  const field = useSiteValue()
  const dialog = useRef<HTMLDialogElement>(null)
  const [selection, setSelection] = useState(() => new Set(gallery.shared.keys()))
  const [filter, setFilter] = useState('')
  const [onlySelected, setOnlySelected] = useState(false)
  const groups = tourMediaGroups(content)
  const order = tourSelectionOrder(gallery, selection)
  const tooLong = order.length > 4000
  const preview = tourGalleryData({ ...content, [gallery.galleryOrderKey]: order })
  const displayed = new Set(preview.items.map(item => item.id))
  const shown = groups.filter(group => (!filter || group.slug === filter) &&
    (!onlySelected || group.items.some(item => selection.has(item.id))))
  useEffect(() => { dialog.current?.showModal() }, [])

  function mark(ids: string[], checked: boolean) {
    const next = new Set(selection)
    for (const id of ids) {
      if (checked) next.add(id)
      else next.delete(id)
    }
    setSelection(next)
  }

  return <dialog className="tour-picker" ref={dialog} onClose={close} data-lenis-prevent
    data-reorder-controls aria-labelledby="tour-picker-title">
    <header>
      <div>
        <strong id="tour-picker-title">Выбрать из экскурсий</strong>
        <button type="button" aria-label="Закрыть без изменений" onClick={() => dialog.current?.close()}><X size={20} /></button>
      </div>
      <p>Отметьте фото и видео для общей страницы. Замены в экскурсии появятся и здесь. Одинаковые файлы показываются один раз.</p>
      <div>
        <select value={filter} aria-label="Фильтр по экскурсии" onChange={event => setFilter(event.target.value)}>
          <option value="">Все экскурсии</option>
          {groups.map(group => <option key={group.slug} value={group.slug}>{group.title} ({group.items.length})</option>)}
        </select>
        <label><input type="checkbox" checked={onlySelected} onChange={event => setOnlySelected(event.target.checked)} />Только выбранные</label>
      </div>
    </header>
    <div className="tour-picker-list">
      {!shown.length && <p>{onlySelected ? 'Нет выбранных материалов.' : 'Пока нет экскурсий.'}</p>}
      {shown.map(({ slug, title, visible, items }) => {
        const selected = items.filter(item => selection.has(item.id)).length
        const all = items.length === selected
        return <section key={slug}>
          <div className="tour-picker-title">
            <strong>{title} <small>{selected} из {items.length}</small></strong>
            {!!items.length && <button type="button" onClick={() => mark(items.map(item => item.id), !all)}>
              {all ? 'Снять все' : 'Выбрать все'}
            </button>}
          </div>
          {!visible && <p>Экскурсия или её галерея скрыта. Выбор сохранится до возвращения на сайт.</p>}
          {!items.length && <p>В галерее пока нет фото и видео.</p>}
          <div className="tour-picker-grid">
            {items.map(({ id, key }, i) => {
              const checked = selection.has(id)
              if (onlySelected && !checked) return null
              const photo = photoAt(content, key)
              const src = field(key).split('#cms=')[0]
              const video = photoAt(content, mediaVideoKey(key))
              const kind = video?.motion ? 'Анимация' : video ? 'Видео' : 'Фото'
              return <label key={id} title={video?.alt || photo?.alt}>
                <input type="checkbox" checked={checked} aria-label={title + ' · ' + kind + ' ' + (i + 1)}
                  onChange={event => mark([id], event.target.checked)} />
                {src && <img loading="lazy" src={src} alt="" style={photo && { objectPosition: photo.x + '% ' + photo.y + '%' }} />}
                {video && <StudioVideo video={video} />}
                <span className="tour-picker-caption">
                  {video && <Play size={13} fill="currentColor" />}{kind} {i + 1}
                  {checked && visible && !displayed.has(id) && ' · уже есть'}
                </span>
              </label>
            })}
          </div>
        </section>
      })}
    </div>
    <footer>
      <div role="status">Выбрано из экскурсий · {selection.size}<small>Всего в общей галерее · {preview.items.length}</small></div>
      {tooLong && <p role="alert">Слишком много материалов. Сократите выбор.</p>}
      <button type="button" onClick={() => dialog.current?.close()}>Отмена</button>
      <button type="button" className="tour-picker-apply" disabled={busy || tooLong} onClick={() => {
        const original = tourSelectionOrder(gallery, new Set(gallery.shared.keys()))
        if (order !== original) change(gallery.galleryOrderKey, order)
        dialog.current?.close()
      }}><Check size={17} />Применить</button>
    </footer>
  </dialog>
}
