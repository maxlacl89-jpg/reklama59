import { useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowLeft, ArrowRight, Check, Images, Link2, Maximize2, Pencil, Play, Plus, Trash2, X } from 'lucide-react'
import type { Tour } from '@/data/excursions'
import { photoAt, useSiteSnapshot, type CmsPhoto } from '@/lib/site-cms'
import { mediaVideoKey, removeTourMedia, tourGalleryData, tourSelectionOrder, useSiteValue } from '@/lib/site-fields'
import { studioVideoError, videoAccept, videoHint } from '@/lib/studio-video'
import { useInlineEditing } from './InlineField'
import { OrderedItems } from './OrderedItems'
import { SitePhoto } from './SitePhoto'
import { StudioVideo } from './StudioVideo'
import { AnimatedField } from './WordReveal'
import { TourMediaPicker } from './TourMediaPicker'

type Gallery = ReturnType<typeof tourGalleryData>
const media = (object: string): CmsPhoto => ({ object, alt: '', x: 50, y: 50 })

function GalleryUpload({ gallery, pick }: { gallery: Gallery; pick?: () => void }) {
  const { busy, choose, change, upload, uploadVideo } = useInlineEditing()
  const input = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const { galleryPrefix, nextIndex, allIds, items } = gallery

  async function add(files: File[]) {
    if (!files.length || busy || progress || !upload || !uploadVideo) return
    const order = [...allIds, ...files.map((_, i) => nextIndex + i)]
    if (order.join(',').length > 4000) return setError('Слишком много файлов для сохранения порядка. Выберите меньше файлов.')
    for (const file of files) {
      const problem = !file.type.startsWith('image/') && studioVideoError(file)
      if (problem) return setError(file.name + ' · ' + problem)
    }
    setError('')
    const pending = new Map<string, CmsPhoto>()
    dialog.current?.showModal()
    let filename = ''
    try {
      for (const [i, file] of files.entries()) {
        if (!dialog.current?.open) return
        filename = file.name
        setProgress('Загружаем ' + (i + 1) + ' из ' + files.length)
        const key = galleryPrefix + (nextIndex + i)
        if (file.type.startsWith('image/')) {
          pending.set(key, media(await upload(file)))
        } else {
          const { object, poster } = await uploadVideo(file, true)
          if (!poster) throw new Error('Не удалось создать обложку видео.')
          pending.set(key, media(poster))
          pending.set(mediaVideoKey(key), media(object))
        }
      }
      // Do not partially update the draft if a later file fails.
      if (!dialog.current?.open) return
      for (const [key, value] of pending) change(key, value)
      change(gallery.galleryOrderKey, order.join(','))
    } catch (reason) {
      if (!dialog.current?.open) return
      const message = reason instanceof Error ? reason.message : 'Проверьте файл и повторите попытку.'
      setError('Файлы не добавлены. ' + filename + ' · ' + message)
    } finally {
      dialog.current?.close()
      setProgress('')
    }
  }

  return <div className="tour-upload" data-reorder-controls>
    <input type="file" ref={input} hidden multiple accept={'image/*,' + videoAccept} onChange={event => {
      const files = Array.from(event.target.files ?? [])
      event.target.value = ''
      void add(files)
    }} />
    <button type="button" disabled={busy || !!progress} onClick={() => input.current?.click()}>
      <Plus size={17} />Добавить фото и видео
    </button>
    {pick && <button type="button" disabled={busy || !!progress} aria-haspopup="dialog" onClick={pick}>
      <Link2 size={17} />Выбрать из экскурсий
    </button>}
    <button type="button" disabled={busy || !!progress} onClick={() => {
      setError('')
      choose(galleryPrefix + nextIndex)
    }}><Images size={17} />Выбрать из проектов</button>
    <span role="status">{items.length ? 'В галерее · ' + items.length : 'Пустая галерея скрыта от посетителей'}</span>
    <p>Можно выбрать сразу несколько файлов. Перетащите карточки, чтобы изменить порядок. {videoHint}</p>
    {error && <p role="alert">{error}</p>}
    <dialog ref={dialog} aria-label="Загрузка файлов в галерею">
      <strong role="status">{progress}</strong>
      <progress />
      <button type="button" onClick={() => dialog.current?.close()}>Отменить добавление</button>
    </dialog>
  </div>
}

export function TourGallery({ tour }: { tour?: Tour }) {
  const field = useSiteValue()
  const { content, urls } = useSiteSnapshot()
  const { active, busy, choose, changeBatch, change } = useInlineEditing()
  const opener = useRef<HTMLButtonElement>(null)
  const [current, setCurrent] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const gallery = tourGalleryData(content, tour)
  const overview = tour && active ? tourGalleryData(content) : gallery
  const items = gallery.items.map(({ id, key, source }) => {
    const video = photoAt(content, mediaVideoKey(key))
    const src = field(key).split('#cms=')[0]
    return { id, key, source, src, video, kind: video?.motion ? 'Анимация' : video ? 'Видео' : 'Фото' }
  })
  if (!items.length && !active) return null
  const position = items.findIndex(item => item.id === current)
  const item = items[position]
  const step = (direction: number) => setCurrent(items[(position + direction + items.length) % items.length].id)
  const label = (i: number) => field('site.excursions.gallery') + ' · ' + (i + 1) + ' из ' + items.length

  function toggleShare(id: string) {
    const selection = new Set(overview.shared.keys())
    if (!selection.delete(id)) selection.add(id)
    const order = tourSelectionOrder(overview, selection)
    if (order.length > 4000) return window.alert('В общей галерее слишком много материалов. Сократите выбор.')
    change(overview.galleryOrderKey, order)
  }

  return <section className="tour-section tour-gallery" id="tour-gallery">
    <h2><AnimatedField fieldKey="site.excursions.gallery" heading /></h2>
    {active && <GalleryUpload gallery={gallery} pick={tour ? undefined : () => setPicking(true)} />}
    {active && picking && <TourMediaPicker gallery={overview} close={() => setPicking(false)} />}
    {active && tour && <p className="tour-share-hint">Отметьте «На общей странице», чтобы добавить материал в галерею всех бизнес-экскурсий. Одинаковые файлы показываются один раз.</p>}
    <Dialog.Root open={!!item && !active} onOpenChange={open => { if (!open) setCurrent(null) }}>
      <div className="tour-photos">
        <OrderedItems items={items} id={entry => entry.id} allIds={gallery.allIds} orderKey={gallery.galleryOrderKey} label="Материал" resolved>
          {({ key, id, source, src, video, kind }, i, row) => {
            const sharedId = tour ? tour.slug + ':' + id : id
            const selected = overview.shared.has(sharedId)
            const title = (video?.motion ? 'анимацию' : kind.toLowerCase()) + ' ' + (i + 1)
            const preview = <>
              {src && <SitePhoto fieldKey={key} src={src} alt={video?.alt || label(i)} loading="lazy" decoding="async" />}
              {video && <StudioVideo video={video} paused={!!item} />}
              {video && <span className="tour-video-mark"><Play size={14} fill="currentColor" aria-hidden />{kind}</span>}
            </>
            return active ? <div {...row.props} className="tour-image">
              {preview}
              {row.tools}
              {tour && <button type="button" className="tour-share" aria-pressed={selected} disabled={busy}
                aria-label={'На общей странице · ' + title} onClick={() => toggleShare(sharedId)}>
                {selected ? <Check size={16} /> : <Plus size={16} />}На общей странице
              </button>}
              {source && <span className="tour-source" title={source.title}><Link2 size={15} /><span>{source.title}</span></span>}
              <button type="button" className="tour-media-edit" aria-label={'Изменить ' + title}
                title={selected ? 'Изменить в обеих галереях' : 'Заменить или настроить'} disabled={busy} onClick={() => choose(key)}><Pencil size={17} /></button>
              <button type="button" className="tour-media-delete" aria-label={(source ? 'Убрать с общей страницы · ' : 'Удалить ') + title}
                title={source ? 'Убрать только с общей страницы' : 'Удалить из галереи'}
                disabled={busy} onClick={() => {
                  if (source) {
                    if (window.confirm('Убрать ' + title + ' с общей страницы? В экскурсии материал останется.')) toggleShare(id)
                    return
                  }
                  if (!window.confirm('Удалить ' + title + (selected ? ' из экскурсии и с общей страницы?' : ' из этой галереи?'))) return
                  if (selected) toggleShare(sharedId)
                  changeBatch?.(removeTourMedia(gallery, Number(id)))
                }}><Trash2 size={17} /></button>
            </div> : <Dialog.Trigger className="tour-image" onClick={event => {
              opener.current = event.currentTarget
              setCurrent(id)
            }} aria-label={'Открыть ' + title}>
              {preview}<Maximize2 className="tour-expand" size={20} aria-hidden />
            </Dialog.Trigger>
          }}
        </OrderedItems>
      </div>
      {item && <Dialog.Portal>
        <Dialog.Overlay className="tour-overlay" data-lenis-prevent>
          <Dialog.Content className="tour-viewer" aria-describedby={undefined} onCloseAutoFocus={event => {
            event.preventDefault()
            opener.current?.focus({ preventScroll: true })
          }} onKeyDown={event => {
            if (event.target instanceof HTMLVideoElement) return
            if (event.key === 'ArrowLeft') step(-1)
            if (event.key === 'ArrowRight') step(1)
          }}>
            <Dialog.Title aria-live="polite">{label(position)}</Dialog.Title>
            <Dialog.Close aria-label="Закрыть"><X /></Dialog.Close>
            <div className="tour-viewer-frame" key={item.key}>
              {item.video?.motion ? <StudioVideo video={item.video} />
                : item.video?.object && urls[item.video.object] ?
                  <video src={urls[item.video.object]} poster={item.src || undefined} aria-label={item.video.alt || label(position)}
                    controls playsInline autoPlay muted />
                : <SitePhoto src={item.src} fieldKey={item.key} alt={label(position)} />}
            </div>
            {items.length > 1 && <>
              <button type="button" onClick={() => step(-1)} aria-label="Предыдущий материал"><ArrowLeft /></button>
              <button type="button" onClick={() => step(1)} aria-label="Следующий материал"><ArrowRight /></button>
            </>}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>}
    </Dialog.Root>
  </section>
}
