import { useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Check, Images, Search, X } from 'lucide-react'
import type { Project } from '@/data/content'
import { matchesDirection, projectDirections } from '@/lib/project-placements'
import { DirectionFilter } from './DirectionFilter'
import { visibleProjects } from '@/lib/project-catalog'
import { photoAt, useSiteSnapshot } from '@/lib/site-cms'
import { photoProject, placementVideo, projectCase, projectGallery, projectLinkMode, resolveProjectPhoto, useSiteValue } from '@/lib/site-fields'
import { projectPreviewVideo } from '@/lib/studio-gallery'
import { projectClips, type ProjectClip } from '@/lib/project-media'
import { StudioVideo } from './StudioVideo'
import './ProjectMediaPicker.css'

type Props = {
  fieldKey: string
  videoKey?: string
  onVideo: (clip: ProjectClip) => void
  disabled: boolean
  onChange: (source?: string) => void
  onToggleLink: (open: boolean) => void
}

export function ProjectMediaPicker({ fieldKey, videoKey, disabled, onChange, onToggleLink, onVideo }: Props) {
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const dialog = useRef<HTMLDialogElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [direction, setDirection] = useState('')
  const [query, setQuery] = useState('')
  const [project, setProject] = useState<Project>()
  const [videosOnly, setVideosOnly] = useState(false)
  const clips = open && videoKey ? projectClips(content) : []
  const activeClip = videoKey ? placementVideo(content, fieldKey, videoKey) : undefined
  const photo = photoAt(content, fieldKey)
  const source = photo?.projectPhoto
  const current = photoProject(source, content)
  const mode = projectLinkMode(fieldKey)
  const title = (p: Project) => field('site.content.projects.' + p.slug + '.title', p.title)
  const category = (p: Project) => field('site.content.projects.' + p.slug + '.category', p.category)
  const normalize = (text: string) => text.toLowerCase().replace(/ё/g, 'е').trim()
  const results = !open || project ? [] : visibleProjects(content).filter(p => matchesDirection(projectDirections(content, p), direction)
    && normalize([title(p), category(p),
    field('site.content.projects.' + p.slug + '.client', p.client), p.slug].join(' ')).includes(normalize(query)))
  const visibleClips = clips.filter(clip => {
    if (project) return clip.project?.slug === project.slug
    return videosOnly && (clip.project ? results.some(p => p.slug === clip.project?.slug) : !direction && normalize(clip.label).includes(normalize(query)))
  })
  const data = project && projectCase(project)
  const images = data ? [data.coverKey, ...projectGallery(data, content).indices.map(i => data.galleryPrefix + i)]
    .map((key, index) => ({ key, index, src: field(key).split('#cms=')[0] }))
    .filter(({ key, src }) => src && resolveProjectPhoto(content, fieldKey, key)) : []

  function select(key: string) {
    if (disabled || !resolveProjectPhoto(content, fieldKey, key)) return
    onChange(key)
    dialog.current?.close()
  }

  return <div className="media-source">
    {current && <p>{activeClip && mode !== 'linked' ? 'Фото под видео' : 'Из проекта'} · {title(current)}</p>}
    {current && mode === 'optional' && <label className="media-link-choice">
      <input type="checkbox" checked={Boolean(photo?.openProject)} disabled={disabled}
        onChange={event => onToggleLink(event.target.checked)} />
      Открывать проект по нажатию
    </label>}
    <button className="media-open" type="button" disabled={disabled}
      onClick={() => {
        setOpen(true)
        dialog.current?.showModal()
        if (window.matchMedia('(pointer: fine)').matches) search.current?.focus()
      }}>
      <Images size={17} />{videoKey ? 'Выбрать фото или видео из проекта' : mode === 'image' ? 'Выбрать фото из проекта' : 'Выбрать проект'}
    </button>
    {current && <button type="button" className="media-clear" disabled={disabled}
      onClick={() => onChange()}>Вернуть прежнее фото</button>}
    <dialog className="media-picker" ref={dialog} data-lenis-prevent aria-labelledby="media-title"
      onClose={event => { event.stopPropagation(); setOpen(false); setQuery(''); setDirection(''); setProject(undefined); setVideosOnly(false) }}>
      <header>
        {project && <button type="button" aria-label="Назад к проектам" onClick={() => setProject(undefined)}>
          <ArrowLeft size={20} /></button>}
        <h3 id="media-title">{project ? title(project) : videosOnly ? 'Видео и анимации' : 'Выберите проект'}</h3>
        <button type="button" aria-label="Закрыть выбор проекта" onClick={() => dialog.current?.close()}><X size={20} /></button>
      </header>
      <p>{mode === 'linked' ? 'При выборе материала проекта обновится и ссылка на него.'
        : mode === 'optional' ? 'Для фото можно включить переход к проекту.'
          : 'Текст и ссылки останутся прежними.'}</p>
      {!project && videoKey && <div className="media-filter">
        <button type="button" aria-pressed={!videosOnly} onClick={() => setVideosOnly(false)}>Проекты</button>
        <button type="button" aria-pressed={videosOnly} onClick={() => setVideosOnly(true)}>
          Видео и анимации ({clips.length})
        </button>
      </div>}
      {!project && <div className="media-search-row">
        <label className="media-search">
          <Search size={18} />
          <input ref={search} type="search" aria-label="Найти проект" placeholder="Название или заказчик"
            value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <DirectionFilter value={direction} onChange={setDirection} />
      </div>}
      <div className="media-grid" key={project?.slug ?? (videosOnly ? 'clips' : 'list')}>
        {visibleClips.map(clip => {
          const selected = !!activeClip && (clip.video.motion
            ? clip.video.motion === activeClip.motion : clip.video.object === activeClip.object)
          return <button key={clip.key} type="button" disabled={disabled} aria-pressed={selected}
            onClick={() => { onVideo(clip); dialog.current?.close() }}>
            <div className="media-clip"><StudioVideo video={clip.video} thumbnail /></div>
            <span>{clip.video.motion ? 'Анимация' : 'Видео'} · {project || !clip.project ? clip.label : title(clip.project)}
              {selected && <Check size={17} />}</span>
            {!project && clip.project && <small>{clip.label}</small>}
          </button>
        })}
        {project && data ? <>
          {images.map(({ key, index, src }) => <button key={key} type="button" onClick={() => select(key)}
            aria-pressed={!activeClip && key === source}>
            <img src={src} alt="" loading="lazy" />
            <span>{key === data.coverKey ? 'Фото обложки' : 'Фото ' + index}
              {!activeClip && key === source && <Check size={17} />}</span>
          </button>)}
          {!images.length && !visibleClips.length && <p role="status">Нет других материалов. Выберите другой проект.</p>}
        </> : videosOnly ? (
          !visibleClips.length && <p role="status">Видео и анимаций по запросу нет.</p>
        ) : <>
          {results.map(p => {
            const coverVideo = videoKey && projectPreviewVideo(content, p)
            const selected = current?.slug === p.slug && (!activeClip || mode === 'linked')
            return <button key={p.slug} type="button" aria-pressed={selected} onClick={() => setProject(p)}>
              <div className="media-clip">
                <img src={field(projectCase(p).coverKey).split('#cms=')[0]} alt="" loading="lazy" />
                {coverVideo && <StudioVideo video={coverVideo} thumbnail />}
              </div>
              <span>{title(p)}{selected ? <Check size={17} /> : <ArrowUpRight size={17} />}</span>
              <small>{category(p)}</small>
              {clips.some(clip => clip.project?.slug === p.slug) && <small className="media-badge">
                {clips.some(clip => clip.project?.slug === p.slug && clip.video.object) ? 'Есть видео' : 'Есть анимация'}
              </small>}
            </button>
          })}
          {open && !results.length && <p role="status">Проекты не найдены. Измените запрос.</p>}
        </>}
      </div>
    </dialog>
  </div>
}
