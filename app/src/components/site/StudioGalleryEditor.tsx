import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical, ImagePlus, Pencil, Plus, Trash2, Video, X } from 'lucide-react'
import { studioVideoError, videoAccept, videoHint } from '@/lib/studio-video'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import {
  newStudioWorkId, projectPreviewVideo, studioKeysToRemove, studioKinds, studioOrderKey, availableGallery, updatedStudioOrder,
  studioWorkKey, workDisplay, type StudioWork,
} from '@/lib/studio-gallery'
import { useInlineEditing } from './InlineField'
import { StudioVideo } from './StudioVideo'
import { useReorderDrag } from './useReorderDrag'
import './StudioGalleryEditor.css'

function reveal(id?: string) {
  requestAnimationFrame(() => {
    const node = document.getElementById(id ? 'gallery-' + id : 'gallery-add')
    node?.focus({ preventScroll: true })
    node?.scrollIntoView({ block: 'nearest' })
  })
}

function Categories() {
  const field = useSiteValue()
  return studioKinds.map(kind => <option key={kind} value={kind}>{field('site.studio.' + kind)}</option>)
}

function Destinations() {
  const { studioTargets } = availableGallery(useSiteSnapshot().content)
  const field = useSiteValue()
  return ['Виды работ', 'Проекты'].map((label, index) =>
    <optgroup key={label} label={label}>
      {studioTargets.filter(page => page.path.startsWith('/projects/') === (index === 1)).map(page =>
        <option key={page.path} value={page.path}>{field(page.titleKey)}</option>)}
    </optgroup>)
}

function AddWork({ works }: { works: StudioWork[] }) {
  const { content } = useSiteSnapshot()
  const { busy, change, upload, uploadVideo } = useInlineEditing()
  const field = useSiteValue()
  const dialog = useRef<HTMLDialogElement>(null)
  const [sourceId, setSourceId] = useState('')
  const [file, setFile] = useState<File>()
  const isVideo = file && !file.type.startsWith('image/')
  const [preview, setPreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const { studioSources } = availableGallery(content)
  const source = studioSources.find(item => item.id === sourceId)
  const available = studioSources.filter(item => !works.some(work => work.source?.id === item.id))
  const src = source ? field(source.photoKey).split('#cms=')[0] : ''
  const video = projectPreviewVideo(content, source?.project)

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function add(form: HTMLFormElement) {
    if (busy || saving) return
    setError('')
    const data = new FormData(form)
    const title = String(data.get('title') ?? '').trim()
    const kind = String(data.get('kind'))
    const path = source?.path ?? String(data.get('path'))
    if (!source && (!file || !title)) return setError('Выберите фото или видео и укажите название работы.')
    const id = newStudioWorkId(works, source?.id)
    const order = updatedStudioOrder(content, works, [...works.map(work => work.id), id])
    if (order.length > 4000) return setError('Галерея заполнена. Уберите одну из работ перед добавлением новой.')
    const key = studioWorkKey(id)
    setSaving(true)
    try {
      if (!source && file) {
        if (!upload || !uploadVideo) throw new Error('Загрузка недоступна')
        if (isVideo) {
          const { object, poster } = await uploadVideo(file, true)
          if (!poster) throw new Error('Не удалось создать обложку ролика.')
          change(key + 'photo', { object: poster, alt: '', x: 50, y: 50 })
          change(key + 'video', { object, alt: '', x: 50, y: 50 })
        } else {
          const object = await upload(file)
          change(key + 'photo', { object, alt: '', x: 50, y: 50 })
        }
      }
      if (title && (!source || title !== field(source.titleKey))) change(key + 'title', title)
      if (kind !== source?.kind) change(key + 'kind', kind)
      if (path !== source?.path) change(key + 'path', path)
      change(studioOrderKey, order)
      dialog.current?.close()
      reveal(id)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Не удалось загрузить файл. Проверьте подключение и повторите попытку.')
    } finally { setSaving(false) }
  }

  return <>
    <button id="gallery-add" className="sg-primary" type="button" disabled={busy}
      onClick={() => dialog.current?.showModal()}><Plus size={18} />Добавить работу</button>
    <dialog className="sg-dialog" ref={dialog} data-lenis-prevent aria-labelledby="gallery-new-title"
      onCancel={event => { if (saving) event.preventDefault() }}
      onClose={() => {
        setSourceId(''); setFile(undefined); setPreview(''); setError('')
        dialog.current?.querySelector('form')?.reset()
      }}>
      <form onSubmit={event => { event.preventDefault(); void add(event.currentTarget) }}>
        <header><h2 id="gallery-new-title">Новая работа</h2>
          <button type="button" aria-label="Закрыть" disabled={saving} onClick={() => dialog.current?.close()}><X size={20} /></button>
        </header>
        <fieldset disabled={busy || saving}>
          <label>Источник
            <select value={sourceId} onChange={event => {
              setSourceId(event.target.value); setError(''); setFile(undefined); setPreview('')
            }}>
              <option value="">Загрузить своё фото или видео</option>
              {studioKinds.map(kind => {
                const options = available.filter(item => item.kind === kind)
                return options.length > 0 && <optgroup key={kind} label={kind === 'cases' ? 'Из каталога проектов' : 'Из примеров студии'}>
                  {options.map(item => <option value={item.id} key={item.id}>{field(item.labelKey)}</option>)}
                </optgroup>
              })}
            </select>
          </label>
          {video ? <div className="sg-preview"><StudioVideo video={video} thumbnail /></div> :
            source ? <img className="sg-preview" alt="" src={src} /> :
            <label className="sg-file">
              {preview ? isVideo
                ? <video className="sg-preview" src={preview} autoPlay muted loop playsInline />
                : <img className="sg-preview" alt="" src={preview} /> : <ImagePlus size={24} />}
              <span>{file?.name || 'Выбрать фото или видео'}</span>
              <small>{videoHint}</small>
              <input type="file" accept={'image/*,' + videoAccept} aria-label="Фото или видео работы" required
                onChange={event => {
                  const picked = event.target.files?.[0]
                  const issue = picked && !picked.type.startsWith('image/') ? studioVideoError(picked) : ''
                  if (issue) event.target.value = ''
                  setFile(issue ? undefined : picked); setPreview(''); setError(issue)
                }} />
            </label>}
          <div className="sg-fields" key={sourceId}>
            <label>Название работы<input name="title" required={!source} maxLength={200} autoComplete="off"
              defaultValue={source ? field(source.titleKey) : ''} placeholder="Например, упаковка для кофейни" /></label>
            <label>Категория<select name="kind" defaultValue={source?.kind ?? 'concepts'}><Categories /></select></label>
            {!source && <label>Куда ведёт карточка<select name="path"><Destinations /></select></label>}
          </div>
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="sg-primary">{saving ? (isVideo ? 'Загружаем видео…' : 'Добавляем…') : 'Добавить в черновик'}</button>
        </fieldset>
      </form>
    </dialog>
  </>
}

export function StudioGalleryEditor({ works }: { works: StudioWork[] }) {
  const { busy, change, choose } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const [removing, setRemoving] = useState('')

  const canDrag = !busy && !removing && works.length > 1
  const startDrag = useReorderDrag(canDrag, studioOrderKey, 'Работа')

  function move(from: number, to: number, method: 'controls' | 'drag' = 'controls') {
    if (busy || from === to || to < 0 || to >= works.length) return
    const ids = works.map(work => work.id)
    const [id] = ids.splice(from, 1)
    ids.splice(to, 0, id)
    change(studioOrderKey, updatedStudioOrder(content, works, ids))
    if (method === 'controls') reveal(id)
  }

  function remove(work: StudioWork, index: number) {
    const ids = works.filter(item => item.id !== work.id).map(item => item.id)
    change(studioOrderKey, updatedStudioOrder(content, works, ids))
    for (const key of studioKeysToRemove(content, work)) change(key, undefined)
    setRemoving('')
    reveal(ids[index] ?? ids.at(-1))
  }

  return <section id="studio-gallery-editor" className="sg-editor" aria-label="Галерея студии">
    <header>
      <div>
        <h2>Галерея студии <span>{works.length}</span></h2>
        <p>{works.length ? <>
          {works.length > 1 && <span className="sg-drag-hint">Перетащите строку на нужное место. </span>}
          Выберите проект, чтобы подставить его обложку и название. Нажмите на миниатюру, чтобы загрузить своё фото или видео. Если вернуться к прежнему проекту, его обложка и подпись восстановятся.
        </>
          : 'Галерея пуста. Посетители увидят сразу виды работ.'}</p>
      </div>
      <AddWork works={works} />
    </header>
    <ol>
      {works.map((work, i) => {
        const { key, root, id, kind, path } = work
        const { src, title } = workDisplay(work, field)
        const destination = work.source ? 'Проект или вид работ' : 'Куда ведёт карточка'
        const label = (i + 1) + '. ' + (title || 'Без названия')
        return <li key={id} id={'gallery-' + id} data-studio-work={id} tabIndex={-1} aria-label={label}
          data-reorder-position={canDrag ? i : undefined}
          onPointerDown={canDrag ? event => startDrag(event, i, (from, to) => move(from, to, 'drag')) : undefined}>
          <span className="sg-num" title={canDrag ? 'Перетащите работу на нужное место' : undefined}>
            {canDrag && <GripVertical className="sg-grip" size={18} aria-hidden="true" />}
            {String(i + 1).padStart(2, '0')}
          </span>
          <button type="button" className="sg-photo" disabled={busy} onClick={() => choose(key + 'photo')}
            aria-label={'Изменить фото или видео — ' + label} title="Изменить фото или видео">
            <img src={src.split('#cms=')[0]} draggable={false} loading="lazy" alt="" />
            {work.video && <><StudioVideo video={work.video} thumbnail /><Video className="sg-video-icon" size={20} aria-hidden /></>}
          </button>
          {removing === id ? <div className="sg-confirm">
            <div>Убрать «{title}» из галереи? <p>Страницы услуг и проектов сохранятся.</p></div>
            <button type="button" onClick={() => setRemoving('')}>Отмена</button>
            <button type="button" className="sg-remove" disabled={busy} onClick={() => remove(work, i)}>Да, удалить</button>
          </div> : <>
            <button className="sg-name" type="button" disabled={busy} onClick={() => choose(key + 'title')}
              aria-label={'Изменить название — ' + label}>{title || 'Без названия'} <Pencil size={14} /></button>
            <label data-reorder-controls>Категория<select disabled={busy} value={kind} aria-label={'Категория — ' + label}
              onChange={event => change(root + 'kind', event.target.value)}><Categories /></select></label>
            <label data-reorder-controls>{destination}<select disabled={busy} value={path} aria-label={destination + ' — ' + label}
              onChange={event => {
                if (work.source && !content[root + 'basePath']) change(root + 'basePath', path)
                change(root + 'path', event.target.value)
              }}><Destinations /></select></label>
            <div className="sg-actions" data-reorder-controls>
              <button type="button" disabled={busy || i === 0} title="Переместить выше" aria-label={'Переместить выше — ' + label}
                onClick={() => move(i, i - 1)}><ArrowUp size={17} /></button>
              <button type="button" disabled={busy || i === works.length - 1} title="Переместить ниже" aria-label={'Переместить ниже — ' + label}
                onClick={() => move(i, i + 1)}><ArrowDown size={17} /></button>
              <button type="button" disabled={busy} className="sg-remove" title="Удалить из галереи" aria-label={'Удалить из галереи — ' + label}
                onClick={() => setRemoving(id)}><Trash2 size={16} /></button>
            </div>
            {work.source && (work.customPhoto || content[key + 'video']) && <button className="sg-restore" data-reorder-controls type="button" disabled={busy}
              onClick={() => { change(key + 'photo', undefined); change(key + 'video', undefined) }}>Вернуть обложку из проекта</button>}
          </>}
        </li>
      })}
    </ol>
  </section>
}
