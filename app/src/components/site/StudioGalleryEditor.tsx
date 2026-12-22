import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import {
  studioKeysToRemove, studioKinds, studioOrderKey, studioSources, studioTargets,
  studioWorkKey, workDisplay, type StudioWork,
} from '@/lib/studio-gallery'
import { useInlineEditing } from './InlineField'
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
  const field = useSiteValue()
  return ['Виды работ', 'Проекты'].map((label, index) =>
    <optgroup key={label} label={label}>
      {studioTargets.filter(page => page.path.startsWith('/projects/') === (index === 1)).map(page =>
        <option key={page.path} value={page.path}>{field(page.titleKey)}</option>)}
    </optgroup>)
}

function AddWork({ works }: { works: StudioWork[] }) {
  const { busy, change, upload } = useInlineEditing()
  const field = useSiteValue()
  const dialog = useRef<HTMLDialogElement>(null)
  const [sourceId, setSourceId] = useState('')
  const [file, setFile] = useState<File>()
  const [preview, setPreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const source = studioSources.find(item => item.id === sourceId)
  const available = studioSources.filter(item => !works.some(work => work.id === item.id))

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
    const path = String(data.get('path'))
    if (!source && (!file || !title)) return setError('Выберите изображение и укажите название работы.')
    const id = source?.id ?? 'work-' + Date.now().toString(36)
    const order = [...works.map(work => work.id), id].join(',')
    if (order.length > 4000) return setError('Галерея заполнена. Уберите одну из работ перед добавлением новой.')
    const key = studioWorkKey(id)
    setSaving(true)
    try {
      if (!source && file) {
        if (!upload) throw new Error('Загрузка недоступна')
        const object = await upload(file)
        change(key + 'photo', { object, alt: '', x: 50, y: 50 })
      }
      if (title && (!source || title !== field(source.titleKey))) change(key + 'title', title)
      if (kind !== source?.kind) change(key + 'kind', kind)
      if (path !== source?.path) change(key + 'path', path)
      change(studioOrderKey, order)
      dialog.current?.close()
      reveal(id)
    } catch {
      setError('Не удалось загрузить фото. Проверьте файл и подключение, затем попробуйте ещё раз.')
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
              <option value="">Загрузить своё изображение</option>
              {studioKinds.map(kind => {
                const options = available.filter(item => item.kind === kind)
                return options.length > 0 && <optgroup key={kind} label={kind === 'cases' ? 'Из каталога проектов' : 'Из примеров студии'}>
                  {options.map(item => <option value={item.id} key={item.id}>{field(item.labelKey)}</option>)}
                </optgroup>
              })}
            </select>
          </label>
          {source ? <img className="sg-preview" alt="" src={field(source.photoKey).split('#cms=')[0]} /> :
            <label className="sg-file">
              {preview ? <img className="sg-preview" alt="" src={preview} /> : <ImagePlus size={24} />}
              <span>{file?.name || 'Выбрать изображение'}</span>
              <input type="file" accept="image/*" aria-label="Изображение работы" required
                onChange={event => { setFile(event.target.files?.[0]); setPreview(''); setError('') }} />
            </label>}
          <div className="sg-fields" key={sourceId}>
            <label>Название работы<input name="title" required={!source} maxLength={200} autoComplete="off"
              defaultValue={source ? field(source.titleKey) : ''} placeholder="Например, упаковка для кофейни" /></label>
            <label>Категория<select name="kind" defaultValue={source?.kind ?? 'concepts'}><Categories /></select></label>
            <label>Куда ведёт карточка<select name="path" defaultValue={source?.path ?? studioTargets[0].path}><Destinations /></select></label>
          </div>
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="sg-primary">{saving ? 'Добавляем…' : 'Добавить в черновик'}</button>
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

  function move(index: number, offset: number) {
    const ids = works.map(work => work.id)
    const [id] = ids.splice(index, 1)
    ids.splice(index + offset, 0, id)
    change(studioOrderKey, ids.join(','))
    reveal(id)
  }

  function remove(work: StudioWork, index: number) {
    const ids = works.filter(item => item.id !== work.id).map(item => item.id)
    change(studioOrderKey, ids.join(','))
    for (const key of studioKeysToRemove(content, work)) change(key, undefined)
    setRemoving('')
    reveal(ids[index] ?? ids.at(-1))
  }

  return <section id="studio-gallery-editor" className="sg-editor" aria-label="Галерея студии">
    <header>
      <div>
        <h2>Галерея студии <span>{works.length}</span></h2>
        <p>{works.length ? 'Нажмите на фото или название, чтобы изменить их только в галерее. Анимация видна в режиме «Просмотр».'
          : 'Галерея пуста. Посетители увидят сразу виды работ.'}</p>
      </div>
      <AddWork works={works} />
    </header>
    <ol>
      {works.map((work, i) => {
        const { key, id, kind, path } = work
        const { src, title } = workDisplay(work, field)
        const label = (i + 1) + '. ' + (title || 'Без названия')
        return <li key={id} id={'gallery-' + id} data-studio-work={id} tabIndex={-1} aria-label={label}>
          <span className="sg-num">{String(i + 1).padStart(2, '0')}</span>
          <button type="button" className="sg-photo" disabled={busy} onClick={() => choose(key + 'photo')}
            aria-label={'Изменить фото — ' + label}><img src={src.split('#cms=')[0]} loading="lazy" alt="" /></button>
          {removing === id ? <div className="sg-confirm">
            <div>Убрать «{title}» из галереи? <p>Страницы услуг и проектов сохранятся.</p></div>
            <button type="button" onClick={() => setRemoving('')}>Отмена</button>
            <button type="button" className="sg-remove" disabled={busy} onClick={() => remove(work, i)}>Да, удалить</button>
          </div> : <>
            <button className="sg-name" type="button" disabled={busy} onClick={() => choose(key + 'title')}
              aria-label={'Изменить название — ' + label}>{title || 'Без названия'} <Pencil size={14} /></button>
            <label>Категория<select disabled={busy} value={kind} aria-label={'Категория — ' + label}
              onChange={event => change(key + 'kind', event.target.value)}><Categories /></select></label>
            <label>Куда ведёт карточка<select disabled={busy} value={path} aria-label={'Куда ведёт карточка — ' + label}
              onChange={event => change(key + 'path', event.target.value)}><Destinations /></select></label>
            <div className="sg-actions">
              <button type="button" disabled={busy || i === 0} title="Переместить выше" aria-label={'Переместить выше — ' + label}
                onClick={() => move(i, -1)}><ArrowUp size={17} /></button>
              <button type="button" disabled={busy || i === works.length - 1} title="Переместить ниже" aria-label={'Переместить ниже — ' + label}
                onClick={() => move(i, 1)}><ArrowDown size={17} /></button>
              <button type="button" disabled={busy} className="sg-remove" title="Удалить из галереи" aria-label={'Удалить из галереи — ' + label}
                onClick={() => setRemoving(id)}><Trash2 size={16} /></button>
            </div>
          </>}
        </li>
      })}
    </ol>
  </section>
}
