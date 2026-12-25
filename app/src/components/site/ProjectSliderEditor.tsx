import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, GripVertical, ImagePlus, Monitor, Plus, RotateCcw, Smartphone, Video, X } from 'lucide-react'
import { sliderCatalog, sliderHeights, sliderOrderKey, updatedSliderOrder, type ProjectSlide, type SliderSource } from '@/lib/project-slider'
import { projectClips } from '@/lib/project-media'
import { placementVideo, useSiteValue } from '@/lib/site-fields'
import { useSiteSnapshot } from '@/lib/site-cms'
import { matchesDirection, projectDirections } from '@/lib/project-placements'
import { DirectionFilter } from './DirectionFilter'
import { useInlineEditing } from './InlineField'
import { StudioVideo } from './StudioVideo'
import { useReorderDrag } from './useReorderDrag'
import './StudioGalleryEditor.css'
import './ProjectSliderEditor.css'

type Props = {
  slider: SliderSource
  items: ProjectSlide[]
  current?: string
  select?: (slug: string) => void
}

type HeightSettings = ReturnType<typeof sliderHeights>

function HeightInput({ setting, mobile, measured }: {
  setting: HeightSettings['desktop']; mobile?: boolean; measured?: number
}) {
  const { busy, changeBatch } = useInlineEditing()
  const [typing, setTyping] = useState<string>()
  const { key, min, max, value } = setting
  const label = mobile ? 'Телефон' : 'Компьютер'
  const Icon = mobile ? Smartphone : Monitor
  const current = value ?? measured

  function apply(pixels?: number) {
    const height = pixels === undefined ? undefined : String(Math.max(min, Math.min(max, Math.round(pixels))))
    if (height !== value?.toString()) changeBatch?.({ [key]: height })
  }

  return <div className="slider-height-field">
    <label htmlFor={key}>
      <Icon size={17} aria-hidden />{label}
      <span aria-hidden>{min}–{max} px</span>
    </label>
    <button type="button" disabled={busy} aria-pressed={value === undefined}
      aria-label={'Автоматическая высота · ' + label} onClick={() => apply()}>
      {value !== undefined && <RotateCcw size={14} aria-hidden />}Авто
    </button>
    <input type="range" id={key} min={min} max={max} disabled={busy}
      value={current ?? (mobile ? 420 : 800)} aria-valuetext={current ? current + ' пикс.' : 'Авто'}
      onChange={event => apply(event.currentTarget.valueAsNumber)} />
    <label className="slider-height-number">
      <input type="number" inputMode="numeric" min={min} max={max} disabled={busy}
        aria-label={'Высота в пикселях · ' + label} placeholder="Авто" value={typing ?? current ?? ''}
        onFocus={event => event.currentTarget.select()}
        onChange={event => {
          const { value: raw, valueAsNumber } = event.currentTarget
          setTyping(raw)
          if (!raw) apply()
          else if (valueAsNumber >= min && valueAsNumber <= max) apply(valueAsNumber)
        }}
        onBlur={() => {
          if (typing) apply(Number(typing))
          setTyping(undefined)
        }}
        onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} />
      <span>px</span>
    </label>
  </div>
}

function SliderHeightEditor({ settings, first, home }: { settings: HeightSettings; first?: string; home: boolean }) {
  const empty = !first
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ mobile: boolean; height: number }>()
  // Read the actual automatic height. Different sections have different crop rules.
  useEffect(() => {
    const gallery = ref.current?.closest('[data-project-slider]')?.querySelector('.company-gallery, .project-visual')
    if (!gallery) return
    const observer = new ResizeObserver(([entry]) => {
      setSize({ mobile: matchMedia('(max-width: 760px)').matches, height: Math.round(entry.contentRect.height) })
    })
    observer.observe(gallery)
    return () => observer.disconnect()
  }, [first])
  return <div className="slider-height" id="project-slider-height" ref={ref}>
    <h4>Высота слайдера</h4>
    <p>Высота общая для всех слайдов на странице. На экранах до 760 px действует настройка «Телефон».</p>
    {home && <p>Настройка меняет высоту фото и видео. Если слайд не помещается на экране, проекты идут друг под другом.</p>}
    <div className="slider-height-fields">
      <HeightInput setting={settings.desktop} measured={!empty && size && !size.mobile ? size.height : undefined} />
      <HeightInput setting={settings.mobile} mobile measured={!empty && size?.mobile ? size.height : undefined} />
    </div>
  </div>
}

function SlideThumbnail({ item }: { item: ProjectSlide }) {
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const video = placementVideo(content, item.photoKey, item.videoKey)
  return <span className="slider-thumb">
    <img src={field(item.photoKey).split('#cms=')[0]} alt="" draggable={false} loading="lazy" />
    {video && <StudioVideo video={video} thumbnail />}
  </span>
}

export function ProjectSliderEditor({ slider, items, current, select }: Props) {
  const { busy, change, choose } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [replacing, setReplacing] = useState('')
  const [direction, setDirection] = useState('')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const heading = slider === 'home' ? 'Выбранные проекты' : 'Проекты в слайдере'
  const ids = items.map(item => item.project.slug)
  const canDrag = !busy && !open && ids.length > 1
  const startDrag = useReorderDrag(canDrag, sliderOrderKey(slider), 'Проект')
  const available = sliderCatalog(slider, content).filter(item => !ids.includes(item.project.slug))
  const clips = open ? projectClips(content) : []
  const results = !open ? [] : available.filter(({ project, titleKey }) => {
    if (!matchesDirection(projectDirections(content, project), direction)) return false
    const source = 'site.content.projects.' + project.slug + '.'
    const text = [field(source + 'title'), field(source + 'category'), field(source + 'client'), field(titleKey)].join(' ')
    return text.toLowerCase().includes(query.trim().toLowerCase())
  })

  function update(order: string[], focusId?: string) {
    change(sliderOrderKey(slider), updatedSliderOrder(slider, content, order))
    // A mouse drop is already in view. Only follow the row after a button action.
    if (!focusId) return
    requestAnimationFrame(() => {
      const row = document.getElementById(focusId)
      row?.focus({ preventScroll: true })
      row?.scrollIntoView({ block: 'nearest' })
    })
  }

  function showPicker(slug = '') {
    setReplacing(slug)
    setSelected([])
    setQuery('')
    setDirection('')
    setOpen(true)
    dialog.current?.showModal()
  }

  function applySelection() {
    const extra = selected.filter(slug => available.some(item => item.project.slug === slug))
    if (busy || !extra.length || (replacing && !ids.includes(replacing))) return
    const order = replacing ? ids.map(slug => slug === replacing ? extra[0] : slug) : [...ids, ...extra]
    dialog.current?.close()
    update(order, 'slider-item-' + extra[0])
    select?.(extra[0])
  }

  function move(from: number, to: number, method: 'controls' | 'drag' = 'controls') {
    if (busy || from === to || to < 0 || to >= ids.length) return
    const order = [...ids]
    const [slug] = order.splice(from, 1)
    order.splice(to, 0, slug)
    update(order, method === 'controls' ? 'slider-item-' + slug : undefined)
  }

  function remove(i: number) {
    // Drop membership only. A later re-add restores this project's slide edits.
    const order = ids.filter(slug => slug !== ids[i])
    const next = order[i] ?? order[i - 1]
    if (ids[i] === current) select?.(next ?? '')
    update(order, next ? 'slider-item-' + next : 'slider-add')
  }

  function preview(slug: string) {
    select?.(slug)
    const panel = slider === 'home' ? document.getElementById('featured-' + slug)
      : document.querySelector('[data-project-slider] .project-carousel')
    panel?.scrollIntoView({ block: 'start' })
  }

  return <section className="sg-editor slider-editor" id="project-slider-editor" aria-label={heading}>
    <header>
      <div>
        <h3>{heading} <span>{items.length}</span></h3>
        <p role="status">{items.length
          ? <>
            {items.length > 1 && <span className="sg-drag-hint">Перетащите строку на нужное место. </span>}
            «Заменить» меняет проект вместе со ссылкой. Нажмите на миниатюру, чтобы поменять только обложку, или на название, чтобы посмотреть слайд.
          </>
          : 'Слайдер пуст и скрыт от посетителей. Добавьте первый проект из каталога.'}</p>
      </div>
      <button id="slider-add" className="sg-primary" type="button" disabled={busy || !available.length}
        onClick={() => showPicker()}>
        <Plus size={18} />{available.length ? 'Добавить проект' : 'Все проекты добавлены'}
      </button>
    </header>
    {items.length > 0 && <ol>
      {items.map((item, i) => {
        const { project, titleKey, photoKey, videoKey } = item
        const name = field(titleKey) || project.title
        const video = placementVideo(content, photoKey, videoKey)
        const MediaIcon = video ? Video : ImagePlus
        return <li key={project.slug} id={'slider-item-' + project.slug} tabIndex={-1}
          data-reorder-position={canDrag ? i : undefined}
          onPointerDown={canDrag ? event => startDrag(event, i, (from, to) => move(from, to, 'drag')) : undefined}>
          <span className="sg-num" title={canDrag ? 'Перетащите проект на нужное место' : undefined}>
            {canDrag && <GripVertical className="sg-grip" size={18} aria-hidden="true" />}
            {String(i + 1).padStart(2, '0')}
          </span>
          <div className="slider-entry" data-current={current === project.slug}>
            <button type="button" className="slider-media" disabled={busy} title="Изменить фото или видео"
              aria-label={'Изменить фото или видео — ' + name}
              onClick={() => { select?.(project.slug); choose(photoKey) }}>
              <SlideThumbnail item={item} />
              <MediaIcon size={20} className="sg-video-icon" aria-hidden />
            </button>
            <button type="button" className="slider-preview" aria-current={current === project.slug}
              aria-label={'Показать слайд — ' + name} onClick={() => preview(project.slug)}>
              {name}
            </button>
          </div>
          <div className="sg-actions" data-reorder-controls>
            <button type="button" disabled={busy || i === 0} title="Переместить выше"
              aria-label={'Переместить выше — ' + name} onClick={() => move(i, i - 1)}><ArrowUp size={17} /></button>
            <button type="button" disabled={busy || i === ids.length - 1} title="Переместить ниже"
              aria-label={'Переместить ниже — ' + name} onClick={() => move(i, i + 1)}><ArrowDown size={17} /></button>
            <button type="button" className="slider-replace" disabled={busy || !available.length}
              aria-label={'Заменить проект — ' + name} onClick={() => showPicker(project.slug)}>Заменить</button>
            <button type="button" className="sg-remove" disabled={busy}
              aria-label={'Убрать из слайдера — ' + name} onClick={() => remove(i)}>Убрать</button>
          </div>
        </li>
      })}
    </ol>}
    <SliderHeightEditor settings={sliderHeights(slider, content)} first={items[0]?.project.slug} home={slider === 'home'} />
    <dialog className="sg-dialog slider-chooser" ref={dialog} data-lenis-prevent aria-labelledby="slider-chooser-title"
      onClose={() => { setOpen(false); setReplacing(''); setSelected([]); setQuery('') }}>
      <header>
        <h3 id="slider-chooser-title">{replacing ? 'Заменить проект' : 'Выберите проекты'}</h3>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Закрыть"><X size={20} /></button>
      </header>
      <div className="slider-search">
        <input type="search" aria-label="Поиск проектов" placeholder="Название или заказчик" value={query}
          onChange={event => setQuery(event.target.value)} />
        <DirectionFilter value={direction} onChange={setDirection} />
      </div>
      <div className="slider-options">
        {results.map(item => {
          const { project } = item
          const key = 'site.content.projects.' + project.slug + '.'
          const pos = selected.indexOf(project.slug)
          const title = field(item.titleKey) || project.title
          return <button type="button" key={project.slug} aria-pressed={pos >= 0} aria-label={title} disabled={busy}
            onClick={() => setSelected(value => replacing ? [project.slug]
              : pos < 0 ? [...value, project.slug] : value.filter(id => id !== project.slug))}>
            <SlideThumbnail item={item} />
            <span>{title}<small>{field(key + 'category')}
              {clips.some(clip => clip.project?.slug === project.slug && clip.video.object) && ' · Есть видео'}</small></span>
            <span aria-hidden="true">{pos < 0 ? <Plus size={16} /> : <><Check size={14} />{pos + 1}</>}</span>
          </button>
        })}
        {open && !results.length && <p role="status">Проекты не найдены. Измените запрос.</p>}
      </div>
      <div className="slider-chooser-actions">
        <button type="button" onClick={() => dialog.current?.close()}>Отмена</button>
        <button className="sg-primary" type="button" onClick={applySelection} disabled={busy || !selected.length}>
          {replacing ? 'Заменить' : 'Добавить' + (selected.length ? ' (' + selected.length + ')' : '')}
        </button>
      </div>
    </dialog>
  </section>
}
