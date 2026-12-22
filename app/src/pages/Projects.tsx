import { blockVisible } from '@/lib/page-blocks'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { OrderedItems } from '@/components/site/OrderedItems'
import { useRef, type FormEvent } from 'react'
import { AnimatedField, AnimatedText } from '@/components/site/WordReveal'
import { RollingFact } from '@/components/site/RollingFact'
import { TextPlacement, typeKey } from '@/lib/typography'
import { useReorderDrag } from '@/components/site/useReorderDrag'
import './MayCase.css'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { StudioVideo } from '@/components/site/StudioVideo'
import { StudioMotion } from '@/components/site/StudioMotion'
import { projectPreviewVideo } from '@/lib/studio-gallery'
import { legacyEditor, photoAt, useSiteSnapshot } from '@/lib/site-cms'
import { contentKey, mediaVideoKey, projectCase, projectFactList, projectGallery, useSiteValue } from '@/lib/site-fields'
import { currentGalleryCover, galleryCover } from '@/lib/project-media'
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpRight, Check, GripVertical, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { EditableBlock, EditableImage, PageHeader } from '@/components/site/ui'
import { projectCatalog, projectGroupKey } from '@/lib/item-order'
import { PROJECTS } from '@/data/content'
import { useContent } from '@/lib/content'

function ProjectGrid({ concepts }: { concepts: boolean }) {
  const { t, set, editing } = useContent()
  const { active } = useInlineEditing()
  const { content: catalog } = useSiteSnapshot()
  return (
    <div className="editorial-project-grid">
      <OrderedItems items={PROJECTS.filter(project => !!project.concept === concepts)}
        orderKey={projectGroupKey(concepts)} label={concepts ? 'Концепт' : 'Проект'} id={project => project.slug}>
        {(project, _, row) => {
          const index = PROJECTS.indexOf(project)
          const path = `projects.items.${index}`
          const cover = t(`${path}.cover`) || project.cover
          const key = contentKey(`${path}.cover`)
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
                {active ? <Link className="editorial-arrow" aria-label={'Открыть проект «' + project.title + '»'} to={'/projects/' + project.slug}>
                  <ArrowUpRight aria-hidden="true" /></Link> : !editing && <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>}
              </div>
            </>
          )

          return editing || active
            ? <article {...row.props} className="editorial-project-card">{row.tools}{content}</article>
            : <Link key={project.slug} className="editorial-project-card" to={`/projects/${project.slug}`}>{content}</Link>
        }}
      </OrderedItems>
    </div>
  )
}

export default function Projects() {
  const showConcepts = blockVisible(useSiteSnapshot().content, 'site.projects.blockOrder', 'concepts')
  const { active } = useInlineEditing()
  return (
    <div>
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
            action={showConcepts ? { to: '#studio-projects', label: textField('site.projects.conceptsLink') } : undefined}
          />
        </Block>
        <Block id="projects" label="Реализованные проекты" frame="catalog">
          {active && <p className="cms-order-note scroll-mt-28" id="catalog-order">
            Перетащите проект за обложку или номер на нужное место. Проекты и концепты студии упорядочиваются отдельно.
          </p>}
          <ProjectGrid concepts={false} />
        </Block>
        <Block id="concepts" label="Концепты студии" frame="catalog">
          <h2 className="editorial-title mt-24 mb-10 scroll-mt-24" id="studio-projects">
            <AnimatedField fieldKey="site.projects.concepts" heading />
          </h2>
          <ProjectGrid concepts />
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

function ProjectGallery({ title, data, motion }: { title: string; data: CaseData; motion?: typeof PROJECTS[number]['motion'] }) {
  const { galleryPrefix } = data
  const editor = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const { indices, nextIndex } = projectGallery(data, content)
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
      if (content[data.galleryOrderKey]) {
        const order = indices.filter(id => galleryPrefix + id !== key)
        editor.change(data.galleryOrderKey, order.length ? order.join(',') : undefined)
      }
    }
  }

  return (
    <>
      <div className="may-gallery">
        {indices.map((index, position) => {
          const key = galleryPrefix + index
          const src = field(key)
          const video = photoAt(content, mediaVideoKey(key))
          const poster = src.split('#cms=')[0] || field(data.coverKey).split('#cms=')[0]
          const linked = photoAt(content, key)?.openProject
          const isCover = index === coverIndex
          const number = position + 1
          return (
            <figure key={key} data-reorder-position={canDrag ? position : undefined}
              onPointerDown={canDrag ? event => startDrag(event, position, (from, to) => move(from, to, 'drag')) : undefined}>
              {!video && index === 0 && motion && !src.split('#')[0] ? (
                <StudioMotion variant={motion} title={title} photoKey={key} />
              ) : (
                <SitePhoto fieldKey={key} src={poster} alt={video?.alt || `${title} — ${position + 1}`}
                  draggable={canDrag ? false : undefined} data-photo-cursor loading="lazy" decoding="async" />
              )}
              {video && <StudioVideo video={video} controls={!editor.active && !linked} poster={poster} />}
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
                  <button type="button" className="gallery-cover" aria-pressed={isCover}
                    disabled={editor.busy || isCover} onClick={() => makeCover(key)}
                    aria-label={isCover ? `Обложка проекта · блок ${number}` : `Сделать обложкой блок ${number}`}>
                    {isCover ? <><Check size={16} /> Обложка</> : 'Сделать обложкой'}
                  </button>
                  <button type="button" className="gallery-remove" disabled={editor.busy} title="Удалить блок"
                    aria-label={`Удалить блок галереи ${number}`} onClick={() => removeBlock(key)}>
                    <Trash2 size={16} />
                  </button>
                </figcaption>
              )}
            </figure>
          )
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
  const { active } = useInlineEditing()
  const { t, set, editing } = useContent()
  const { content } = useSiteSnapshot()
  const index = PROJECTS.findIndex((project) => project.slug === slug)
  const project = PROJECTS[index]
  if (!project) {
    return <PageHeader title={<AnimatedField fieldKey="site.projects.missing" heading delay={60} />} action={{ to: '/projects', label: textField('site.projects.back') }} />
  }

  const path = `projects.items.${index}`
  const catalog = projectCatalog(content)
  const next = catalog[(catalog.indexOf(project) + 1) % catalog.length]
  const nextIndex = PROJECTS.indexOf(next)
  const title = t(`${path}.title`) || project.title
  const data = projectCase(project)
  const cover = (legacyEditor && t(`${path}.cover`)) || field(data.coverKey)
  const nextCoverKey = projectCase(next).coverKey
  const nextCover = (legacyEditor && t(`projects.items.${nextIndex}.cover`)) || field(nextCoverKey)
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
            <Link to="/projects"><ArrowLeft size={18} />{textField('site.projects.back')}</Link>
            <h1>
              <AnimatedText heading delay={60} path={`${path}.title`} value={title} onChange={(value) => set(`${path}.title`, value)} editing={editing} />
            </h1>
          </div>
        </Block>
        <Block id="cover" label="Обложка">
          <div className="may-cover">
            {editing ? (
              <EditableImage path={`${path}.cover`} src={cover} alt={title} className="h-full" />
            ) : (
              <SitePhoto fieldKey={data.coverKey} src={cover} alt={title} data-photo-cursor fetchPriority="high" />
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
              <div>
                <dt className="text-sm text-[#50544f]"><AnimatedField fieldKey={project.concept ? 'site.projects.studioLabel' : 'site.projects.clientLabel'} /></dt>
                <dd className="mt-1 text-xl font-semibold">
                  <AnimatedText path={`${path}.client`} value={t(`${path}.client`) || project.client} onChange={(value) => set(`${path}.client`, value)} editing={editing} />
                </dd>
              </div>
              <div>
                <dt className="text-sm text-[#50544f]"><AnimatedField fieldKey="site.projects.directionLabel" /></dt>
                <dd className="mt-1 text-xl font-semibold">
                  <AnimatedText path={`${path}.category`} value={t(`${path}.category`) || project.category} onChange={(value) => set(`${path}.category`, value)} editing={editing} />
                </dd>
              </div>
              <div>
                <dt className="sr-only">{textField('site.projects.workLabel')}</dt>
                <dd className="flex flex-wrap gap-2">
                  <OrderedItems items={project.tags} orderKey={`site.project.${slug}.tagOrder`} label="Вид работ">
                    {(tag, i, row) => <span {...row.props} className="rounded-full bg-[#f1f2f6] px-3 py-1 text-sm">{row.grip} {textField(`site.project.${slug}.tags.${i}`, tag)}</span>}
                  </OrderedItems>
                </dd>
              </div>
            </dl>
          </div>
        </Block>
        <Block id="facts" label="Цифры проекта" frame="body">
          <ProjectFacts key={slug} data={data} />
        </Block>
        <Block id="gallery" label="Галерея фото и видео" frame="body">
          <ProjectGallery data={data} title={title} motion={project.motion} />
        </Block>
        <Block id="next" label="Следующий проект" frame="body">
          <Link to={`/projects/${next.slug}`} className="editorial-next">
            <span>
              <small><AnimatedField fieldKey="site.projects.next" /></small>
              <strong><TextPlacement.Provider value="next"><AnimatedField fieldKey={contentKey(`projects.items.${nextIndex}.title`)} fallback={next.title} heading /></TextPlacement.Provider></strong>
            </span>
            {nextVideo ? <span className="may-next relative overflow-hidden">
              <SitePhoto className="h-full w-full object-cover" loading="lazy" src={nextCover} fieldKey={nextCoverKey} alt="" />
              <StudioVideo video={nextVideo} />
            </span> : <SitePhoto className="may-next" loading="lazy" src={nextCover} fieldKey={nextCoverKey} alt="" />}
            <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>
          </Link>
        </Block>
      </PageBlocks>
    </div>
  )
}
