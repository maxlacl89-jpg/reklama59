import { blockVisible } from '@/lib/page-blocks'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { OrderedItems } from '@/components/site/OrderedItems'
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type SyntheticEvent } from 'react'
import * as Select from '@radix-ui/react-select'
import { AnimatedField, AnimatedText } from '@/components/site/WordReveal'
import { RollingFact } from '@/components/site/RollingFact'
import { TextPlacement, typeKey } from '@/lib/typography'
import { useReorderDrag } from '@/components/site/useReorderDrag'
import './MayCase.css'
import './Projects.css'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { StudioVideo } from '@/components/site/StudioVideo'
import { StudioMotion } from '@/components/site/StudioMotion'
import { projectPreviewVideo } from '@/lib/studio-gallery'
import { legacyEditor, photoAt, useSiteSnapshot } from '@/lib/site-cms'
import { contentKey, mediaVideoKey, projectCase, projectFactList, projectGallery, useSiteValue } from '@/lib/site-fields'
import { currentGalleryCover, galleryCover } from '@/lib/project-media'
import { galleryRows, gallerySpacing, setGalleryMode, setGalleryRow, type GalleryRow } from '@/lib/gallery-rows'
import { ChevronDown, ChevronUp, SlidersHorizontal, X, ArrowDown, ArrowLeft, ArrowUp, ArrowUpRight, Check, GripVertical, Trash2, Columns2, RectangleHorizontal, LayoutGrid, ImageIcon, MoveHorizontal, MoveVertical, RotateCcw } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { EditableBlock, EditableImage, PageHeader } from '@/components/site/ui'
import { directionOptions, projectDirections } from '@/lib/project-placements'
import { orderedIds, projectCatalog, projectGroupKey } from '@/lib/item-order'
import type { Project } from '@/data/content'
import { customSlug, projectBySlug, projectPath, projectState } from '@/lib/project-catalog'
import { ProjectManager } from '@/components/site/ProjectManager'
import { ProjectTags } from '@/components/site/ProjectTags'
import { useContent } from '@/lib/content'

function ProjectGrid({ concepts, shown, search }: { concepts: boolean; shown: Set<string>; search: string }) {
  const { t, set, editing } = useContent()
  const { active } = useInlineEditing()
  const { content: catalog } = useSiteSnapshot()
  const field = useSiteValue()
  const group = projectCatalog(catalog, true).filter(project => !!project.concept === concepts)
  return (
    <div className="editorial-project-grid">
      <OrderedItems items={group.filter(project => shown.has(project.slug))}
        resolved allIds={group.map(p => p.slug)}
        orderKey={projectGroupKey(concepts)} label={concepts ? 'Концепт' : 'Проект'} id={project => project.slug}>
        {(project, _, row) => {
          const path = projectPath(project)
          const key = contentKey(`${path}.cover`)
          const cover = t(`${path}.cover`) || field(key, project.cover)
          const video = !editing && projectPreviewVideo(catalog, project)
          const content = (
            <>
              {video ? <div className="relative editorial-project-card__image">
                <SitePhoto fieldKey={key} src={cover} alt="" loading="lazy" />
                <StudioVideo video={video} />
              </div> : <EditableImage path={`${path}.cover`} src={cover} alt="" className="editorial-project-card__image" />}
              <div className="editorial-project-card__caption">
                <div>
                  <AnimatedText path={`${path}.category`} as="p" value={t(`${path}.category`) || project.category} onChange={(value) => set(`${path}.category`, value)} editing={editing} />
                  <AnimatedText path={`${path}.title`} as="h2" value={t(`${path}.title`) || project.title} onChange={(value) => set(`${path}.title`, value)} editing={editing} />
                </div>
                {active ? <Link className="editorial-arrow" aria-label={'Открыть проект «' + project.title + '»'} to={'/projects/' + project.slug + search}>
                  <ArrowUpRight aria-hidden="true" /></Link> : !editing && <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>}
              </div>
            </>
          )

          return editing || active
            ? <article {...row.props} className="editorial-project-card">{row.tools}{content}</article>
            : <Link key={project.slug} className="editorial-project-card" to={`/projects/${project.slug}${search}`}>{content}</Link>
        }}
      </OrderedItems>
    </div>
  )
}

export default function Projects() {
  const { content } = useSiteSnapshot()
  const { active } = useInlineEditing()
  const [params, setParams] = useSearchParams()
  const orderKey = 'site.projects.blockOrder'
  const blocks = orderedIds(content, orderKey, ['projects', 'concepts']).filter(id => blockVisible(content, orderKey, id))
  const available = projectCatalog(content).filter(p => blocks.includes(p.concept ? 'concepts' : 'projects'))
    .map(p => ({ p, ids: projectDirections(content, p) }))
  const options = directionOptions(content).map(d => ({
    ...d, count: available.filter(row => row.ids.includes(d.slug)).length,
  })).filter(d => d.count)
  const filter = options.find(d => d.slug === params.get('direction'))
  const results = available.filter(row => !filter || row.ids.includes(filter.slug))
  const shown = new Set(results.map(row => row.p.slug))
  const showConcepts = results.some(row => row.p.concept)
  const showCases = results.some(row => !row.p.concept)
  const search = filter ? '?direction=' + filter.slug : ''
  function choose(slug: string) {
    const next = new URLSearchParams(params)
    if (slug) next.set('direction', slug)
    else next.delete('direction')
    setParams(next, { replace: true, preventScrollReset: true })
  }
  const allDirections = { slug: 'all', name: 'Все направления', count: available.length }
  const filters = options.length > 0 && <div className="projects-filter">
    <div className="projects-filter__controls">
      <Select.Root value={filter?.slug ?? allDirections.slug} onValueChange={slug => choose(slug === allDirections.slug ? '' : slug)}>
        <Select.Trigger className="projects-filter__trigger" data-filtered={!!filter} aria-label="Направление проекта">
          <SlidersHorizontal size={17} aria-hidden />
          <Select.Value>{filter?.name ?? allDirections.name}</Select.Value>
          <Select.Icon asChild><ChevronDown size={17} aria-hidden /></Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content className="projects-filter-menu" position="popper" align="start" sideOffset={8}
            collisionPadding={{ top: 82, bottom: active ? 80 : 16, left: 16, right: 16 }}>
            <Select.ScrollUpButton className="projects-filter-menu__scroll"><ChevronUp size={17} aria-hidden /></Select.ScrollUpButton>
            <Select.Viewport data-lenis-prevent>
              {[allDirections, ...options].map(({ slug, name, count }) => (
                <Select.Item className="projects-filter-menu__item" value={slug} key={slug} textValue={name}>
                  <Select.ItemText>{name}</Select.ItemText>
                  <Select.ItemIndicator><Check size={17} strokeWidth={2.25} aria-hidden /></Select.ItemIndicator>
                  <span className="projects-filter-menu__count">{count}</span>
                </Select.Item>
              ))}
            </Select.Viewport>
            <Select.ScrollDownButton className="projects-filter-menu__scroll"><ChevronDown size={17} aria-hidden /></Select.ScrollDownButton>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      {filter && <button className="projects-filter__clear" type="button" onClick={() => choose('')} aria-label="Сбросить направление"><X size={17} /></button>}
    </div>
    <p role="status">Проектов <span>{results.length}{filter && ' из ' + available.length}</span></p>
  </div>
  return (
    <div>
      {active && <ProjectManager />}
      <PageBlocks orderKey="site.projects.blockOrder" inset frames={{
        catalog: nodes => (
          <EditableBlock bid="pg-projects" noPad sizeControl={false} className="editorial-wrap pb-20 md:pb-32">
            <TextPlacement.Provider value="catalog">{nodes}</TextPlacement.Provider>
          </EditableBlock>
        ),
      }}>
        <Block id="intro" label="Заголовок и описание">
          <PageHeader
            title={<AnimatedField fieldKey="site.projects.heading" heading delay={60} />}
            text={<AnimatedField fieldKey="site.projects.intro" delay={180} />}
            action={showConcepts ? { to: search + '#studio-projects', label: textField('site.projects.conceptsLink') } : undefined}
          />
        </Block>
        <Block id="projects" label="Реализованные проекты" frame="catalog">
          {blocks[0] === 'projects' && filters}
          {active && showCases && <p className="cms-order-note scroll-mt-28" id="catalog-order">
            Перетащите проект за обложку или номер на нужное место. Проекты и концепты студии упорядочиваются отдельно.
          </p>}
          {showCases && <ProjectGrid concepts={false} shown={shown} search={search} />}
        </Block>
        <Block id="concepts" label="Концепты студии" frame="catalog">
          {blocks[0] === 'concepts' && filters}
          {showConcepts && <h2 className={'editorial-title mb-10 scroll-mt-24' + (showCases && blocks[0] === 'projects' ? ' mt-24' : '')} id="studio-projects">
            <AnimatedField fieldKey="site.projects.concepts" heading />
          </h2>}
          {showConcepts && <ProjectGrid concepts shown={shown} search={search} />}
        </Block>
      </PageBlocks>
    </div>
  )
}

type CaseData = ReturnType<typeof projectCase>

function ProjectFacts({ data }: { data: CaseData }) {
  const editor = useInlineEditing()
  const { content } = useSiteSnapshot()
  const { keys, nextKey } = projectFactList(data, content)
  const dialog = useRef<HTMLDialogElement>(null)

  function addFact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = String(form.get('value') ?? '').trim()
    const label = String(form.get('label') ?? '').trim()
    if (!value || !label || editor.busy) return
    editor.change(nextKey, value)
    editor.change(nextKey + 'Note', label)
    dialog.current?.close()
  }

  function removeFact(key: string) {
    if (!window.confirm('Удалить этот блок с цифрами и его подпись?')) return
    if (content[data.factOrderKey]) {
      const remaining = keys.filter(id => id !== key)
      editor.change(data.factOrderKey, remaining.length ? remaining.join(',') : undefined)
    }
    if (data.facts.some(fact => fact.key === key)) editor.change(key + '.hidden', '1')
    editor.change(key, undefined)
    editor.change(key + 'Note', undefined)
    editor.change(typeKey(key), undefined)
    editor.change(typeKey(key + 'Note'), undefined)
  }

  return (
    <>
      {keys.length > 0 && (
        <dl className="may-facts">
          <OrderedItems items={keys} orderKey={data.factOrderKey} label="Показатель" id={key => key} resolved>
            {(key, index, row) => <RollingFact itemProps={row.props} fieldKey={key} labelKey={key + 'Note'} controls={editor.active && <>
              {row.tools}
              <button type="button" className="may-remove-fact" disabled={editor.busy}
                aria-label={`Удалить блок с цифрами ${index + 1}`} onClick={() => removeFact(key)}>
                Удалить блок
              </button>
            </>} />}
          </OrderedItems>
        </dl>
      )}
      {editor.active && (
        <>
          <button type="button" className="may-add may-add-fact" disabled={editor.busy}
            onClick={() => dialog.current?.showModal()}>
            + Добавить блок с цифрами
          </button>
          <dialog ref={dialog} className="inline-dialog" aria-label="Новый блок с цифрами" data-lenis-prevent
            onClose={event => event.currentTarget.querySelector('form')?.reset()}>
            <form onSubmit={addFact}>
              <h2>Новый блок с цифрами</h2>
              <label>Значение
                <input name="value" required pattern=".*\S.*" maxLength={4000} placeholder="Например, 12 м" />
              </label>
              <label>Подпись
                <input name="label" required pattern=".*\S.*" maxLength={4000} placeholder="Например, Длина стены" />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="cms-primary" disabled={editor.busy}>Добавить</button>
                <button type="button" onClick={() => dialog.current?.close()}>Отмена</button>
              </div>
            </form>
          </dialog>
        </>
      )}
    </>
  )
}

// Read the actual image, including old uploads and linked project photos.
// A replacement at the same gallery position must not inherit the previous crop.
function usePhotoRatios() {
  const [ratios, setRatios] = useState<Record<string, number>>({})
  function measure({ currentTarget: image }: SyntheticEvent<HTMLImageElement>) {
    const src = image.getAttribute('src')
    if (!src || !image.naturalWidth || !image.naturalHeight) return
    const ratio = image.naturalWidth / image.naturalHeight
    setRatios(known => known[src] === ratio ? known : { ...known, [src]: ratio })
  }
  return { measure, ratios }
}

const galleryModes = [
  ['auto', 'Авто', LayoutGrid], ['one', 'По одной', RectangleHorizontal], ['two', 'По две', Columns2],
] as const

function GallerySpacing({ spacing }: { spacing: ReturnType<typeof gallerySpacing> }) {
  const editor = useInlineEditing()
  const [width, setWidth] = useState(() => window.innerWidth)
  const [cleared, setCleared] = useState<keyof typeof spacing>()
  useEffect(() => {
    const resize = () => setWidth(window.innerWidth)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  // Match the automatic CSS gaps without saving viewport-specific defaults.
  const automatic = Math.round(Math.max(18, Math.min(54, width * .03)))
  function control(axis: keyof typeof spacing, label: string, Icon: typeof MoveVertical) {
    const { key, max, value } = spacing[axis]
    const fallback = axis === 'column' && width <= 760 ? 10 : automatic
    const current = value ?? fallback
    function update(input: string) {
      if (input !== '') setCleared(undefined)
      const pixels = Math.min(max, Math.max(0, Math.round(Number(input))))
      editor.changeBatch?.({ [key]: input === '' ? undefined : String(pixels) })
    }
    return <div className="gallery-gap-control">
      <label htmlFor={key}><Icon size={16} aria-hidden />{label}</label>
      <button type="button" disabled={editor.busy || value === undefined} onClick={() => update('')}
        aria-label={'Вернуть автоматическое расстояние ' + label.toLowerCase()} title="Вернуть автоматическое расстояние">
        {value !== undefined && <RotateCcw size={13} aria-hidden />}Авто
      </button>
      <input id={key} type="range" min={0} max={max} value={current} disabled={editor.busy}
        aria-valuetext={current + ' пикс.'} onChange={event => update(event.currentTarget.value)} />
      <label className="gallery-gap-value">
        <input type="number" inputMode="numeric" min={0} max={max} disabled={editor.busy}
          aria-label={label + ' в пикселях'} value={cleared === axis ? '' : current}
          onFocus={event => event.currentTarget.select()} onBlur={() => setCleared(undefined)}
          onChange={event => {
            if (event.currentTarget.value === '') setCleared(axis)
            update(event.currentTarget.value)
          }} />
        px
      </label>
    </div>
  }
  return <div className="gallery-spacing">
    {control('row', 'Между рядами', MoveVertical)}
    {control('column', 'Между фото в ряду', MoveHorizontal)}
  </div>
}

function ProjectGallery({ title, data, motion }: { title: string; data: CaseData; motion?: Project['motion'] }) {
  const { galleryPrefix } = data
  const editor = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const { indices, nextIndex } = projectGallery(data, content)
  const { ratios, measure } = usePhotoRatios()
  const items = indices.map(index => {
    const key = galleryPrefix + index
    const src = field(key).split('#cms=')[0]
    const video = photoAt(content, mediaVideoKey(key))
    const ratio = video ? 16 / 9 : ratios[src] ?? 16 / 9
    return { index, key, src, video, ratio, portrait: ratio < 1 }
  })
  const gallery = galleryRows(content, galleryPrefix, items)
  const spacing = gallerySpacing(content, galleryPrefix)
  const gapStyle = {
    '--gallery-row-gap': spacing.row.value === undefined ? undefined : spacing.row.value + 'px',
    '--gallery-column-gap': spacing.column.value === undefined ? undefined : spacing.column.value + 'px',
  } as CSSProperties
  const coverIndex = editor.active ? currentGalleryCover(content, data, indices) : undefined
  const canDrag = editor.active && !editor.busy && indices.length > 1
  const startDrag = useReorderDrag(canDrag, data.galleryOrderKey, 'Блок')

  function move(from: number, to: number, method: 'controls' | 'drag' = 'controls') {
    if (editor.busy || from === to || to < 0 || to >= indices.length) return
    const order = [...indices]
    const [id] = order.splice(from, 1)
    order.splice(to, 0, id)
    editor.change(data.galleryOrderKey, order.join(','))
    if (method === 'drag') return
    requestAnimationFrame(() => {
      const row = document.getElementById(galleryPrefix + id)
      row?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      if (row && !row.contains(document.activeElement)) row.querySelector('select')?.focus({ preventScroll: true })
    })
  }

  function makeCover(key: string) {
    const cover = galleryCover(content, key)
    if (!cover || editor.busy) return
    const isClip = cover.motion || photoAt(content, mediaVideoKey(key))
    if (!isClip) editor.change(data.coverKey, cover)
    editor.change(mediaVideoKey(data.coverKey), isClip ? cover : undefined)
  }

  function removeBlock(key: string) {
    if (window.confirm('Удалить этот блок из галереи?')) {
      editor.change(key, '')
      editor.change(mediaVideoKey(key), undefined)
      editor.change(key + '.layout', undefined)
      if (content[data.galleryOrderKey]) {
        const order = indices.filter(id => galleryPrefix + id !== key)
        editor.change(data.galleryOrderKey, order.length ? order.join(',') : undefined)
      }
    }
  }

  function renderItem(position: number, layout: GalleryRow['layout']) {
    const { index, key, src, video, ratio } = items[position]
    const poster = src || field(data.coverKey).split('#cms=')[0]
    const linked = photoAt(content, key)?.openProject
    const isCover = index === coverIndex
    const number = position + 1
    const media = <>
      {!video && index === 0 && motion && !src.split('#')[0] ? (
        <StudioMotion variant={motion} title={title} photoKey={key} />
      ) : (
        <SitePhoto fieldKey={key} src={poster} onLoad={measure} alt={video?.alt || `${title} — ${position + 1}`}
          draggable={canDrag ? false : undefined} data-photo-cursor loading="lazy" decoding="async" />
      )}
      {video && <StudioVideo video={video} controls={!editor.active && !linked} poster={poster} />}
    </>
    return (
      <figure key={key} data-layout={layout} data-reorder-position={canDrag ? position : undefined}
        style={layout === 'full' ? { aspectRatio: ratio } : undefined}
        onPointerDown={canDrag ? event => startDrag(event, position, (from, to) => move(from, to, 'drag')) : undefined}>
        {layout === 'paired' ? <div className="gallery-frame" style={{ aspectRatio: ratio }}>{media}</div> : media}
        {canDrag && <span className="gallery-grip" title="Перетащите блок на нужное место" aria-hidden="true">
          <GripVertical size={19} />
        </span>}
        {editor.active && (
          <figcaption className="gallery-tools" data-reorder-controls id={key} aria-label={`Блок галереи ${number} из ${indices.length}`}>
            <select value={position} disabled={editor.busy || indices.length === 1}
              aria-label={`Позиция блока ${number}`} title="Переместить на позицию"
              onChange={event => move(position, Number(event.target.value))}>
              {indices.map((_, i) => <option value={i} key={i}>{i + 1}</option>)}
            </select>
            <button type="button" disabled={editor.busy || position === 0} title="Переместить выше"
              aria-label={`Переместить блок ${number} выше`} onClick={() => move(position, position - 1)}>
              <ArrowUp size={17} />
            </button>
            <button type="button" disabled={editor.busy || number === indices.length} title="Переместить ниже"
              aria-label={`Переместить блок ${number} ниже`} onClick={() => move(position, position + 1)}>
              <ArrowDown size={17} />
            </button>
            <button type="button" className="gallery-cover" aria-pressed={isCover} title={isCover ? 'Обложка' : 'Сделать обложкой'}
              disabled={editor.busy || isCover} onClick={() => makeCover(key)}
              aria-label={isCover ? `Обложка проекта · блок ${number}` : `Сделать обложкой блок ${number}`}>
              {isCover ? <><Check size={16} /><span>Обложка</span></> : <><ImageIcon size={16} /><span>Сделать обложкой</span></>}
            </button>
            <button type="button" className="gallery-remove" disabled={editor.busy} title="Удалить блок"
              aria-label={`Удалить блок галереи ${number}`} onClick={() => removeBlock(key)}>
              <Trash2 size={16} />
            </button>
          </figcaption>
        )}
      </figure>
    )
  }

  return (
    <>
      {editor.active && <div className="gallery-presets" id="project-gallery-layout">
        <div>
          <strong>Расположение фото</strong>
          <p>{gallery.custom ? 'Выбор режима заменит настройки отдельных рядов.' : 'Выберите режим для всей галереи или настройте каждый ряд ниже.'}</p>
        </div>
        <div role="group" aria-label="Расположение во всей галерее">
          {galleryModes.map(([mode, label, Icon]) => <button key={mode} type="button" disabled={editor.busy}
            aria-pressed={!gallery.custom && mode === gallery.preset}
            onClick={() => editor.changeBatch?.(setGalleryMode(gallery, mode))}>
            <Icon size={17} aria-hidden />{label}
          </button>)}
        </div>
        <GallerySpacing spacing={spacing} />
      </div>}
      <div className="may-gallery" data-reorder-list="" style={gapStyle}>
        {gallery.rows.flatMap(({ start, size, layout }, i) => {
          const buttons = editor.active && (
            <div className="gallery-row-tools" key={'row-' + start} role="group" aria-label={'Ряд ' + (i + 1)}>
              <span>Ряд {String(i + 1).padStart(2, '0')}</span>
              <button type="button" disabled={editor.busy} aria-pressed={layout === 'full'}
                onClick={() => layout !== 'full' && editor.changeBatch?.(setGalleryRow(gallery, i, 'one'))}>
                <RectangleHorizontal size={16} aria-hidden />На всю ширину
              </button>
              <button type="button" disabled={editor.busy || items.length < 2}
                aria-pressed={layout === 'paired'}
                title={size === 2 ? 'Оставить рядом' : start + 1 < items.length ? 'Объединить со следующим фото' : 'Объединить с предыдущим фото'}
                onClick={() => layout !== 'paired' && editor.changeBatch?.(setGalleryRow(gallery, i, 'two'))}>
                <Columns2 size={16} aria-hidden />Две в ряд
              </button>
            </div>
          )
          const first = renderItem(start, layout)
          if (size === 1) return [buttons, first]
          const second = renderItem(start + 1, layout)
          if (layout !== 'paired') return [buttons, first, second]
          const columns = items.slice(start, start + 2).map(item => 'minmax(0, ' + item.ratio * 100 + 'fr)').join(' ')
          return [buttons, <div key={'pair-' + start} className="gallery-pair" style={{ gridTemplateColumns: columns }}>
            {first}{second}
          </div>]
        })}
      </div>
      {editor.active && (
        <button type="button" className="may-add" disabled={editor.busy}
          onClick={() => editor.choose(galleryPrefix + nextIndex)}>
          + Добавить блок с фото или видео
        </button>
      )}
    </>
  )
}

export function ProjectDetail({ slug }: { slug: string }) {
  const field = useSiteValue()
  const { ratios, measure } = usePhotoRatios()
  const { active } = useInlineEditing()
  const { t, set, editing } = useContent()
  const { content } = useSiteSnapshot()
  const [params] = useSearchParams()
  const direction = directionOptions(content).find(d => d.slug === params.get('direction'))?.slug
  const search = direction ? '?direction=' + direction : ''
  const project = projectBySlug(content, slug)
  const state = projectState(content, slug)
  if (!project || state === 'deleted' || (state === 'hidden' && !active)) {
    return <PageHeader title={<AnimatedField fieldKey="site.projects.missing" heading delay={60} />} action={{ to: '/projects', label: textField('site.projects.back') }} />
  }

  const path = projectPath(project)
  const catalog = projectCatalog(content).filter(p => !direction || (projectDirections(content, p).includes(direction)
    && blockVisible(content, 'site.projects.blockOrder', p.concept ? 'concepts' : 'projects')))
  const position = catalog.findIndex(item => item.slug === slug)
  const next = catalog[(position + 1) % catalog.length] ?? project
  const nextPath = projectPath(next)
  const title = t(`${path}.title`) || project.title
  const data = projectCase(project)
  const cover = (legacyEditor && t(`${path}.cover`)) || field(data.coverKey)
  const nextCoverKey = projectCase(next).coverKey
  const nextCover = (legacyEditor && t(`${nextPath}.cover`)) || field(nextCoverKey)
  const coverVideo = !editing && photoAt(content, mediaVideoKey(data.coverKey))
  const nextVideo = !editing && projectPreviewVideo(content, next)

  return (
    <div className="may-case">
      <PageBlocks orderKey={`site.project.${slug}.blockOrder`} inset frames={{
        body: nodes => (
          <EditableBlock bid={`pg-project-${slug}`} defaultAnim="none" noPad sizeControl={false} className="editorial-wrap editorial-section">
            {nodes}
          </EditableBlock>
        ),
      }}>
        <Block id="intro" label="Название проекта">
          <div className="may-title">
            <Link to={'/projects' + search}><ArrowLeft size={18} />{textField('site.projects.back')}</Link>
            {state === 'hidden' && <p className="text-sm text-neutral-500">Проект скрыт от посетителей</p>}
            <h1>
              <AnimatedText heading delay={60} path={`${path}.title`} value={title} onChange={(value) => set(`${path}.title`, value)} editing={editing} />
            </h1>
          </div>
        </Block>
        <Block id="cover" label="Обложка">
          <div className="may-cover" data-layout={!coverVideo && ratios[cover.split('#cms=')[0]] < 1 ? 'single' : 'wide'}>
            {editing ? (
              <EditableImage path={`${path}.cover`} src={cover} alt={title} className="h-full" />
            ) : (
              <SitePhoto fieldKey={data.coverKey} src={cover} onLoad={measure} alt={title} data-photo-cursor fetchPriority="high" />
            )}
            {coverVideo && <StudioVideo video={coverVideo} controls={!active} poster={cover.split('#cms=')[0]} />}
          </div>
        </Block>
        <Block id="description" label="О проекте и заказчик" frame="body">
          <div id="project-story" className="editorial-inquiry__layout">
            <div>
              <h2 className="editorial-title mb-5"><AnimatedField fieldKey="site.projects.about" heading /></h2>
              <AnimatedText path={`${path}.text`} as="p" value={t(`${path}.text`) || project.text} onChange={(value) => set(`${path}.text`, value)} editing={editing} multiline className="editorial-copy whitespace-pre-wrap" />
            </div>
            <dl className="grid gap-5 border-y border-[#d6d8d4] py-6">
              {(active || !customSlug.test(slug) || project.client) && <div>
                <dt className="text-sm text-[#50544f]"><AnimatedField fieldKey={project.concept ? 'site.projects.studioLabel' : 'site.projects.clientLabel'} /></dt>
                <dd className="mt-1 text-xl font-semibold">
                  <AnimatedText path={`${path}.client`} value={t(`${path}.client`) || project.client} onChange={(value) => set(`${path}.client`, value)} editing={editing} />
                </dd>
              </div>}
              <div>
                <dt className="text-sm text-[#50544f]"><AnimatedField fieldKey="site.projects.directionLabel" /></dt>
                <dd className="mt-1 text-xl font-semibold">
                  <AnimatedText path={`${path}.category`} value={t(`${path}.category`) || project.category} onChange={(value) => set(`${path}.category`, value)} editing={editing} />
                </dd>
              </div>
              <ProjectTags key={slug} project={project} />
            </dl>
          </div>
        </Block>
        <Block id="facts" label="Цифры проекта" frame="body">
          <ProjectFacts key={slug} data={data} />
        </Block>
        <Block id="gallery" label="Галерея фото и видео" frame="body">
          <ProjectGallery key={slug} data={data} title={title} motion={project.motion} />
        </Block>
        <Block id="next" label="Следующий проект" frame="body">
          {next.slug !== slug && <Link to={`/projects/${next.slug}${search}`} className="editorial-next">
            <span>
              <small><AnimatedField fieldKey="site.projects.next" /></small>
              <strong><TextPlacement.Provider value="next"><AnimatedField fieldKey={contentKey(`${nextPath}.title`)} fallback={next.title} heading /></TextPlacement.Provider></strong>
            </span>
            {nextVideo ? <span className="may-next relative overflow-hidden">
              <SitePhoto className="h-full w-full object-cover" loading="lazy" src={nextCover} fieldKey={nextCoverKey} alt="" />
              <StudioVideo video={nextVideo} />
            </span> : <SitePhoto className="may-next" loading="lazy" src={nextCover} fieldKey={nextCoverKey} alt="" />}
            <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>
          </Link>}
        </Block>
      </PageBlocks>
    </div>
  )
}
