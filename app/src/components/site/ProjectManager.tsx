import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowUpRight, Eye, EyeOff, ImagePlus, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import type { Project } from '@/data/content'
import { projectCatalog, projectGroupKey } from '@/lib/item-order'
import { customSlug, projectKindKey, projectPrefix, projectState, projectStateKey } from '@/lib/project-catalog'
import { textAt, useSiteSnapshot, type CmsPatch, type CmsPhoto } from '@/lib/site-cms'
import { mediaVideoKey, projectCase, projectGallery, useSiteValue } from '@/lib/site-fields'
import { projectPreviewVideo } from '@/lib/studio-gallery'
import { studioVideoError, videoAccept, videoHint } from '@/lib/studio-video'
import { useInlineEditing } from './InlineField'
import { allSliders, matchesDirection, planPlacements, projectDirections, projectDirectionsKey, projectSliders, type PlacementEdits } from '@/lib/project-placements'
import { DirectionFilter } from './DirectionFilter'
import { PlacementOptions, ProjectPlacements } from './ProjectPlacements'
import './ProjectManager.css'

const filters = { visible: 'На сайте', hidden: 'Скрытые', deleted: 'Корзина' }
type Status = keyof typeof filters
const accept = 'image/*,' + videoAccept
const isPhoto = (file: File) => file.type.startsWith('image/')
const uploaded = (object: string): CmsPhoto => ({ object, alt: '', x: 50, y: 50 })

function LocalPreview({ file }: { file: File }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const media = ref.current?.querySelector('img,video') as HTMLImageElement | HTMLVideoElement
    const url = URL.createObjectURL(file)
    media.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <div ref={ref} className="pm-preview">
    {isPhoto(file) ? <img alt={file.name} /> : <video controls playsInline muted />}
  </div>
}

function ProjectForm({ project, onDone, onCancel, pending, progress }: {
  project?: Project
  onDone: (slug: string) => void
  onCancel: () => void
  pending: string
  progress: (message: string) => void
}) {
  const { content, urls } = useSiteSnapshot()
  const { change, changeBatch, busy, upload, uploadVideo } = useInlineEditing()
  const field = useSiteValue()
  const [cover, setCover] = useState<File>()
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState('')
  const [concept, setConcept] = useState(!!project?.concept)
  const [slug] = useState(() => project?.slug ?? 'p-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12))
  const [edits, setEdits] = useState<PlacementEdits>({})
  const groups = projectSliders(content)
  const draft = project ? content : { ...content, [projectKindKey(slug)]: concept ? 'concept' : 'case', [projectDirectionsKey(slug)]: '' }
  const plan = planPlacements(draft, [slug], edits, groups)
  const disabled = busy || !!pending
  const prefix = project && projectPrefix(project.slug)
  const video = projectPreviewVideo(content, project)
  const data = project && projectCase(project)
  const gallery = data && projectGallery(data, content)
  const initial = {
    title: project && textAt(content, prefix + 'title', project.title),
    category: project && textAt(content, prefix + 'category', project.category),
    client: project && textAt(content, prefix + 'client', project.client),
    text: project && textAt(content, prefix + 'text', project.text),
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return
    const form = new FormData(event.currentTarget)
    const get = (name: string) => String(form.get(name) ?? '').trim()
    if (!get('title') || !get('category') || !get('text')) return setError('Заполните название, подпись и описание.')
    if (!project && !cover) return setError('Выберите фото или видео для обложки.')
    if (plan.overflow.length) return setError('Превышен лимит слайдера «' + plan.overflow.join('», «') + '».')
    const key = projectPrefix(slug)
    const start = gallery?.nextIndex ?? 0
    const queue = files.map((file, i) => ({ file, target: 'site.project.' + slug + '.images.' + (start + i) }))
    if (cover) queue.unshift({ file: cover, target: key + 'cover' })
    for (const { file } of queue) {
      const problem = isPhoto(file) ? '' : studioVideoError(file)
      if (problem) return setError(file.name + ' · ' + problem)
    }
    const group = projectCatalog(content, true).filter(p => !!p.concept === concept && p.slug !== slug)
    const newOrder = [slug, ...group.map(p => p.slug)].join(',')
    if ((!project || !!project.concept !== concept) && newOrder.length > 4000) return setError('Список проектов слишком длинный для сохранения порядка.')
    const media = new Map<string, CmsPhoto | undefined>()
    let filename = ''
    setError('')
    try {
      if (!upload || !uploadVideo) throw new Error('Загрузка недоступна.')
      for (const [i, { file, target }] of queue.entries()) {
        filename = file.name
        progress('Загрузка ' + (i + 1) + ' из ' + queue.length)
        if (isPhoto(file)) {
          media.set(target, uploaded(await upload(file)))
          media.set(mediaVideoKey(target), undefined)
        } else {
          const { object, poster } = await uploadVideo(file, true)
          if (!poster) throw new Error('Не удалось создать кадр для обложки.')
          media.set(target, uploaded(poster))
          media.set(mediaVideoKey(target), uploaded(object))
        }
      }
      // Apply the draft only after every upload succeeds.
      if (!project || customSlug.test(slug)) change(projectKindKey(slug), concept ? 'concept' : 'case')
      if (!project || !!project.concept !== concept) change(projectGroupKey(concept), newOrder)
      for (const prop of ['title', 'client', 'category', 'text'] as const) {
        const value = get(prop)
        if (value !== initial[prop]) change(key + prop, value, initial[prop])
      }
      // Persist an explicit choice even when the editor leaves the new project unassigned.
      const directionsKey = projectDirectionsKey(slug)
      const directions = project ? projectDirections(content, project).join(',') : ''
      changeBatch?.({ [directionsKey]: directions, ...plan.changes })
      for (const [target, value] of media) change(target, value)
      change(projectStateKey(slug), form.has('hidden') ? 'hidden' : undefined)
      onDone(slug)
    } catch (reason) {
      setError((filename ? filename + ' · ' : '') + (reason instanceof Error ? reason.message : 'Не удалось загрузить файл. Выберите другой или повторите попытку.'))
    } finally {
      progress('')
    }
  }

  return <form onSubmit={submit}>
    <fieldset className="pm-form" disabled={disabled}>
      <div>
        <label>Название проекта<input required maxLength={4000} name="title" defaultValue={initial.title} placeholder="Например, Вывеска для кафе «Лето»" /></label>
        {(!project || customSlug.test(project.slug)) && <label>Раздел каталога
          <select value={concept ? 'concept' : 'case'} onChange={event => setConcept(event.target.value === 'concept')}>
            <option value="case">Реализованные проекты</option><option value="concept">Концепты студии</option>
          </select>
        </label>}
        <label>Подпись на карточке<input required maxLength={4000} name="category" defaultValue={initial.category} placeholder="Например, Наружная реклама" /></label>
        <label>{concept ? 'Студия' : 'Заказчик'}<input name="client" maxLength={4000} defaultValue={initial.client} placeholder="Необязательно" /></label>
        <label>Описание проекта<textarea required name="text" maxLength={4000} rows={6} defaultValue={initial.text} placeholder="Задача, решение и результат" /></label>
        <label className="pm-check"><input type="checkbox" name="hidden" defaultChecked={!!project && projectState(content, project.slug) === 'hidden'} /> Скрыть от посетителей</label>
      </div>
      <div>
        <strong>Обложка</strong>
        {cover ? <LocalPreview file={cover} /> : data ? <div className="pm-preview">
          {video?.object ? <video src={urls[video.object]} controls muted playsInline /> : <img src={field(data.coverKey)} alt="Текущая обложка" />}
        </div> : null}
        <label className="pm-upload"><ImagePlus size={20} />{project || cover ? 'Заменить обложку' : 'Загрузить обложку'}
          <input type="file" accept={accept} aria-label="Обложка проекта" onChange={e => {
            const file = e.target.files?.[0]
            if (file) setCover(file)
            e.target.value = ''
          }} />
        </label>
        <strong>Галерея {gallery && '· ' + gallery.indices.length}</strong>
        <label className="pm-upload"><Plus size={20} />Добавить фото и видео
          <input type="file" accept={accept} multiple aria-label="Файлы галереи" onChange={e => {
            setFiles([...files, ...Array.from(e.target.files ?? [])])
            e.target.value = ''
          }} />
        </label>
        {files.map((file, index) => <div key={index} className="pm-file">
          <span>{file.name}</span>
          <button type="button" aria-label={'Убрать ' + file.name} onClick={() => setFiles(files.filter((_, i) => i !== index))}><X size={15} /></button>
        </div>)}
        <p>Горизонтальные и вертикальные фото или видео. {videoHint}</p>
        <p>Новые файлы появятся в конце галереи. Порядок и кадрирование можно изменить на странице проекта.</p>
      </div>
    </fieldset>
    <details className="pm-placement-form">
      <summary>Направления и слайдеры</summary>
      <fieldset disabled={disabled}>
        <PlacementOptions groups={groups} plan={plan} edits={edits} onChange={setEdits} />
      </fieldset>
    </details>
    {error && <p role="alert">{error}</p>}
    <div className="pm-actions">
      <button type="button" onClick={onCancel} disabled={disabled}>Отмена</button>
      <button className="pm-primary" type="submit" disabled={disabled}>{pending || (project ? 'Применить изменения' : 'Создать проект')}</button>
    </div>
  </form>
}

type Screen = 'list' | 'create' | 'placements' | 'trash' | Project

export function ProjectManager() {
  const { content } = useSiteSnapshot()
  const { busy, changeBatch } = useInlineEditing()
  const field = useSiteValue()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const anchor = useRef('')
  const listTop = useRef(0)
  const [mode, setMode] = useState<Screen>('list')
  const [tab, setTab] = useState<Status>('visible')
  const [query, setQuery] = useState('')
  const [direction, setDirection] = useState('')
  const [slider, setSlider] = useState('')
  const [sort, setSort] = useState('catalog')
  const [marked, setMarked] = useState<string[]>([])
  const [only, setOnly] = useState(false)
  const [targets, setTargets] = useState<string[]>([])
  const [pending, progress] = useState('')
  const [open, setOpen] = useState(false)
  const [undo, setUndo] = useState<{ patch: CmsPatch; message: string }>()
  const projects = projectCatalog(content, true)
  const groups = projectSliders(content)
  const sliders = allSliders(groups)
  const byStatus = (state: Status) => projects.filter(p => projectState(content, p.slug) === state)
  const title = (p: Project) => textAt(content, projectPrefix(p.slug) + 'title', p.title) || 'Без названия'
  const entries = !open ? [] : byStatus(tab).map(p => {
    const ids = projectDirections(content, p)
    const names = groups.directions.filter(d => ids.includes(d.slug)).map(d => d.name)
    const uses = sliders.filter(s => s.ids.includes(p.slug))
    const caption = field(projectPrefix(p.slug) + 'category')
    const search = [title(p), caption, field(projectPrefix(p.slug) + 'client'), ...names].join(' ')
    return { p, ids, names, uses, caption, search }
  })
  const results = entries.filter(({ p, ids, uses, search }) =>
    only ? marked.includes(p.slug) : matchesDirection(ids, direction) &&
      (!slider || (slider === 'none' ? !uses.length : uses.some(s => s.key === slider))) &&
      search.toLowerCase().replaceAll('ё', 'е').includes(query.trim().toLowerCase().replaceAll('ё', 'е')))
  if (sort === 'name') results.sort((a, b) => title(a.p).localeCompare(title(b.p), 'ru'))
  if (sort === 'direction') results.sort((a, b) => Number(!a.names.length) - Number(!b.names.length)
    || a.names.join().localeCompare(b.names.join(), 'ru') || title(a.p).localeCompare(title(b.p), 'ru'))
  if (sort === 'slider') results.sort((a, b) => b.uses.length - a.uses.length)
  const found = results.map(row => row.p.slug)
  const allFound = found.length > 0 && found.every(id => marked.includes(id))
  const heading = mode === 'list' ? 'Все проекты' : mode === 'create' ? 'Новый проект'
    : mode === 'placements' ? 'Направления и слайдеры' : mode === 'trash' ? 'Переместить в корзину?' : 'Редактировать проект'

  function show(next: Screen, ids: string[] = []) {
    const node = dialog.current!
    if (!node.open) {
      setOpen(true)
      setUndo(undefined)
      mark([])
      resetFilters()
      listTop.current = 0
      node.showModal()
    } else if (mode === 'list') listTop.current = node.scrollTop
    setMode(next)
    setTargets(ids)
    requestAnimationFrame(() => {
      node.scrollTop = next === 'list' ? listTop.current : 0
      node.querySelector<HTMLElement>('#pm-title')?.focus({ preventScroll: true })
    })
  }
  function mark(ids: string[]) {
    setMarked(ids)
    if (!ids.length) {
      setOnly(false)
      anchor.current = ''
    }
  }
  function resetFilters() {
    setQuery(''); setDirection(''); setSlider(''); setOnly(false)
  }
  function switchTab(next: Status) {
    if (next !== tab) {
      setTab(next)
      mark([])
    }
    resetFilters()
  }
  function toggle(ids: string[], checked: boolean) {
    mark(checked ? [...new Set([...marked, ...ids])] : marked.filter(id => !ids.includes(id)))
  }
  function apply(patch: CmsPatch, message: string) {
    if (busy || !changeBatch) return
    const before: CmsPatch = {}
    for (const key of Object.keys(patch)) before[key] = typeof content[key] === 'string' ? content[key] : undefined
    changeBatch(patch)
    setUndo({ patch: before, message })
    if (mode === 'placements' && marked.length) {
      // The update may remove the whole selection from the current filter.
      // Keep those rows visible to review the result or continue editing.
      resetFilters()
      setOnly(true)
      listTop.current = 0
    }
    if (mode !== 'list') show('list')
  }
  function update(ids: string[], state: Status) {
    const patch = Object.fromEntries(ids.map(id => [projectStateKey(id), state === 'visible' ? undefined : state]))
    apply(patch, (state === 'visible' ? 'Возвращено на сайт' : state === 'deleted' ? 'В корзине'
      : tab === 'deleted' ? 'Восстановлено в скрытые' : 'Скрыто') + ' · ' + ids.length)
    mark([])
  }
  function visibility(ids: string[]) {
    return tab === 'deleted' ? <button type="button" disabled={busy} onClick={() => update(ids, 'hidden')}><RotateCcw size={15} />Восстановить</button>
      : <>
        <button type="button" onClick={() => update(ids, tab === 'visible' ? 'hidden' : 'visible')} disabled={busy}>
          {tab === 'visible' ? <><EyeOff size={16} />Скрыть</> : <><Eye size={16} />Показать</>}
        </button>
        <button type="button" className="pm-remove" title="В корзину" aria-label="В корзину" onClick={() => show('trash', ids)} disabled={busy}>
          <Trash2 size={16} />
        </button>
      </>
  }

  return <section className="pm-bar" id="catalog-manager" aria-label="Управление проектами">
    <div><strong>Управление проектами</strong><p>Выберите проекты, настройте направления и слайдеры. Затем сохраните и опубликуйте правки.</p></div>
    <div className="pm-buttons">
      <button id="open-project-catalog" type="button" onClick={() => { setTab('visible'); show('list') }}>Все проекты · {projects.length}</button>
      <button type="button" className="pm-primary" onClick={() => show('create')}><Plus size={17} />Добавить проект</button>
    </div>
    <dialog ref={dialog} data-lenis-prevent aria-labelledby="pm-title"
      onCancel={e => {
        if (pending || mode !== 'list') e.preventDefault()
        if (!pending && mode !== 'list') show('list')
      }} onClose={() => setOpen(false)}>
      {open && <>
        <header><h2 id="pm-title" tabIndex={-1}>{heading}</h2>
          <button type="button" aria-label="Закрыть" disabled={!!pending} onClick={() => dialog.current?.close()}><X size={19} /></button>
        </header>
        {mode === 'placements' ? <ProjectPlacements groups={groups} ids={targets} busy={busy}
          onCancel={() => show('list')} onApply={patch => apply(patch, 'Обновлены привязки · ' + targets.length)} />
          : mode === 'trash' ? <>
            <strong>Выбрано проектов · {targets.length}</strong>
            <p>{projects.filter(p => targets.includes(p.slug)).map(title).join(' · ')}</p>
            <p>После публикации эти проекты исчезнут с сайта. Восстановить их можно в разделе «Корзина».</p>
            <div className="pm-actions">
              <button type="button" onClick={() => show('list')}>Отмена</button>
              <button type="button" className="pm-remove" disabled={busy} onClick={() => update(targets, 'deleted')}>Переместить в корзину</button>
            </div>
          </> : mode !== 'list' ? <ProjectForm project={mode === 'create' ? undefined : mode} pending={pending} progress={progress}
            onCancel={() => show('list')} onDone={slug => { dialog.current?.close(); navigate('/projects/' + slug) }} />
          : <>
            <div className="pm-filters">
              {(Object.keys(filters) as Status[]).map(status => <button key={status} aria-pressed={status === tab} type="button"
                onClick={() => switchTab(status)}>{filters[status]} · {byStatus(status).length}</button>)}
            </div>
            <div className="pm-fields">
              <input type="search" aria-label="Поиск по каталогу" value={query} onChange={e => { setQuery(e.target.value); setOnly(false) }} placeholder="Название, направление или заказчик" />
              <select aria-label="Сортировка" value={sort} onChange={e => setSort(e.target.value)}>
                <option value="catalog">В порядке сайта</option>
                <option value="direction">По направлению</option>
                <option value="name">По названию</option>
                <option value="slider">По числу слайдеров</option>
              </select>
              <DirectionFilter value={direction} onChange={value => { setDirection(value); setOnly(false) }} />
              <select aria-label="Фильтр по слайдеру" value={slider} onChange={e => { setSlider(e.target.value); setOnly(false) }}>
                <option value="">Все слайдеры</option><option value="none">Не в слайдерах</option>
                {([['Основные', groups.main], ['Направления', groups.directions], ['Виды работ студии', groups.studio]] as const).map(([name, list]) =>
                  <optgroup key={name} label={name}>{list.map(s => <option key={s.key} value={s.key}>{s.name}</option>)}</optgroup>)}
              </select>
            </div>
            <div className="pm-results">
              <button type="button" className="pm-text" disabled={!found.length} onClick={() => toggle(found, !allFound)}>
                {allFound ? 'Снять с найденных' : 'Выбрать все'} · {found.length}
              </button>
              {(direction || slider || query || only) && <button className="pm-text" type="button" onClick={resetFilters}>Сбросить фильтры</button>}
            </div>
            <p>{only ? 'Показаны только выбранные проекты. Сбросьте фильтры, чтобы увидеть остальные.' : tab === 'deleted' ? 'После восстановления проекты вернутся в «Скрытые».'
              : tab === 'hidden' ? 'У скрытых проектов сохраняются все привязки.' : 'Удерживайте Shift, чтобы выделить диапазон. При поиске и фильтрации выбор сохраняется.'}</p>
            <ul>{results.map(({ p, names, uses, caption }, i) => {
              const { slug } = p
              const name = title(p)
              const checked = marked.includes(slug)
              const card = <><img loading="lazy" src={field(projectCase(p).coverKey)} alt="" />
                <span>{name}{(tab === 'deleted' || !names.includes(caption)) && <small>{caption}</small>}</span></>
              return <li key={slug} data-selected={checked}>
                <div className="pm-info">
                  <label className="pm-check"><input type="checkbox" checked={checked} aria-label={'Выбрать проект «' + name + '»'}
                    onChange={event => {
                      const from = found.indexOf(anchor.current)
                      const range = (event.nativeEvent as MouseEvent).shiftKey && from >= 0
                      toggle(range ? found.slice(Math.min(i, from), Math.max(i, from) + 1) : [slug], !checked)
                      anchor.current = slug
                    }} /></label>
                  {tab === 'deleted' ? <div className="pm-entry">{card}</div> :
                    <Link className="pm-entry" to={'/projects/' + slug}>{card}<ArrowUpRight size={17} /></Link>}
                </div>
                {!marked.length && <div className="pm-buttons" role="group" aria-label={name}>
                  {tab !== 'deleted' && <button type="button" onClick={() => show(p)} disabled={busy}><Pencil size={14} />Изменить</button>}
                  {visibility([slug])}
                </div>}
                {tab !== 'deleted' && <div className="pm-tags">
                  <span>{names.length ? names.join(' · ') : 'Без направления'}</span>
                  <button className="pm-text" type="button" title={uses.map(s => s.name).join(' · ')} disabled={busy} aria-label={'Где показывать · ' + name} onClick={() => show('placements', [slug])}>
                    Где показывать · {uses.length}
                  </button>
                </div>}
              </li>
            })}</ul>
            {!results.length && <p role="status">{direction || slider || query.trim() ? 'Проекты не найдены' : 'Здесь пока нет проектов'}</p>}
            <div className="pm-actions pm-batch">
              {undo && <div className="pm-feedback" role="status">{undo.message}
                <button type="button" className="pm-text" disabled={busy} onClick={() => {
                  changeBatch?.(undo.patch); setUndo(undefined); mark([])
                }}><RotateCcw size={14} />Отменить действие</button></div>}
              {marked.length ? <>
                <button type="button" aria-pressed={only} onClick={() => setOnly(!only)} title="Показать только выбранные">Выбрано · {marked.length}</button>
                <button className="pm-text" type="button" onClick={() => mark([])}>Снять выделение</button>
                {visibility(marked)}
                {tab !== 'deleted' && <button type="button" className="pm-primary" disabled={busy} onClick={() => show('placements', marked)}>Направления и слайдеры</button>}
              </> : <button type="button" className="pm-primary" onClick={() => show('create')}><Plus size={16} />Добавить проект</button>}
            </div>
          </>}
      </>}
    </dialog>
  </section>
}
