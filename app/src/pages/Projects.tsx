import { useRef, type FormEvent } from 'react'
import { AnimatedField, AnimatedText } from '@/components/site/WordReveal'
import { RollingFact } from '@/components/site/RollingFact'
import { TextPlacement, typeKey } from '@/lib/typography'
import './MayCase.css'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { legacyEditor, photoAt, useSiteSnapshot } from '@/lib/site-cms'
import { contentKey, projectCase, projectFactList, useSiteValue } from '@/lib/site-fields'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { EditableBlock, EditableImage, PageHeader } from '@/components/site/ui'
import { PROJECTS } from '@/data/content'
import { useContent } from '@/lib/content'

export default function Projects() {
  const { t, set, editing } = useContent()

  return (
    <div>
      <PageHeader
        title={<AnimatedField fieldKey="site.projects.heading" heading delay={60} />}
        text={<AnimatedField fieldKey="site.projects.intro" delay={180} />}
      />
      <EditableBlock bid="pg-projects" noPad sizeControl={false} className="editorial-wrap pb-20 md:pb-32">
        <TextPlacement.Provider value="catalog">
        <div className="editorial-project-grid">
          {PROJECTS.map((project, index) => {
            const path = `projects.items.${index}`
            const content = (
              <>
                <EditableImage
                  path={`${path}.cover`}
                  src={t(`${path}.cover`) || project.cover}
                  className="editorial-project-card__image"
                />
                <div className="editorial-project-card__caption">
                  <div>
                    <AnimatedText path={`${path}.category`} as="p" value={t(`${path}.category`) || project.category} onChange={(value) => set(`${path}.category`, value)} editing={editing} />
                    <AnimatedText path={`${path}.title`} as="h2" value={t(`${path}.title`) || project.title} onChange={(value) => set(`${path}.title`, value)} editing={editing} />
                  </div>
                  {!editing && <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>}
                </div>
              </>
            )

            return editing
              ? <article key={project.slug} className="editorial-project-card">{content}</article>
              : <Link key={project.slug} className="editorial-project-card" to={`/projects/${project.slug}`}>{content}</Link>
          })}
        </div>
        </TextPlacement.Provider>
      </EditableBlock>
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
          {keys.map((key, index) => (
            <RollingFact key={key} fieldKey={key} labelKey={key + 'Note'} controls={editor.active && (
              <button type="button" className="may-remove-fact" disabled={editor.busy}
                aria-label={`Удалить блок с цифрами ${index + 1}`} onClick={() => removeFact(key)}>
                Удалить блок
              </button>
            )} />
          ))}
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

function ProjectGallery({ title, data }: { title: string; data: CaseData }) {
  const { images, galleryOrder, galleryPrefix } = data
  const editor = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const extra = Object.keys(content)
    .filter(key => key.startsWith(galleryPrefix) && /^\d+$/.test(key.slice(galleryPrefix.length)))
    .map(key => Number(key.slice(galleryPrefix.length)))
    .filter(index => index >= images.length && photoAt(content, galleryPrefix + index)?.object)
    .sort((a, b) => a - b)
  // An empty string marks a removed block, including a built-in example.
  const indices = [...galleryOrder, ...extra].filter(index => content[galleryPrefix + index] !== '')
  const nextIndex = extra.length ? extra[extra.length - 1] + 1 : images.length

  function removeBlock(key: string) {
    if (window.confirm('Удалить этот фотоблок из галереи?')) {
      editor.change(key, '')
    }
  }

  return (
    <>
      <div className="may-gallery">
        {indices.map((index, position) => {
          const key = galleryPrefix + index
          return (
            <figure key={key}>
              <SitePhoto fieldKey={key} src={field(key)} alt={`${title} — фото ${position + 1}`}
                data-photo-cursor loading="lazy" decoding="async" />
              {editor.active && (
                <button type="button" disabled={editor.busy} onClick={() => removeBlock(key)}
                  aria-label={`Удалить блок с фото ${position + 1}`}>
                  Удалить блок
                </button>
              )}
            </figure>
          )
        })}
      </div>
      {editor.active && (
        <button type="button" className="may-add" disabled={editor.busy}
          onClick={() => editor.choose(galleryPrefix + nextIndex)}>
          + Добавить блок с фото
        </button>
      )}
    </>
  )
}

export function ProjectDetail({ slug }: { slug: string }) {
  const field = useSiteValue()
  const { t, set, editing } = useContent()
  const index = PROJECTS.findIndex((project) => project.slug === slug)
  const project = PROJECTS[index]
  if (!project) {
    return <PageHeader title={<AnimatedField fieldKey="site.projects.missing" heading delay={60} />} action={{ to: '/projects', label: textField('site.projects.back') }} />
  }

  const path = `projects.items.${index}`
  const nextIndex = (index + 1) % PROJECTS.length
  const next = PROJECTS[nextIndex]
  const title = t(`${path}.title`) || project.title
  const data = projectCase(project)
  const cover = (legacyEditor && t(`${path}.cover`)) || field(data.coverKey)
  const nextCoverKey = projectCase(next).coverKey
  const nextCover = (legacyEditor && t(`projects.items.${nextIndex}.cover`)) || field(nextCoverKey)

  return (
    <div className="may-case">
      <div className="may-title">
        <Link to="/projects"><ArrowLeft size={18} />{textField('site.projects.back')}</Link>
        <h1>
          <AnimatedText heading delay={60} path={`${path}.title`} value={title} onChange={(value) => set(`${path}.title`, value)} editing={editing} />
        </h1>
      </div>
      <div className="may-cover">
        {editing ? (
          <EditableImage path={`${path}.cover`} src={cover} alt={title} className="h-full" />
        ) : (
          <SitePhoto fieldKey={data.coverKey} src={cover} alt={title} data-photo-cursor fetchPriority="high" />
        )}
      </div>
      <EditableBlock bid={`pg-project-${slug}`} defaultAnim="none" noPad sizeControl={false} className="editorial-wrap editorial-section">
        <div id="project-story" className="editorial-inquiry__layout">
          <div>
            <h2 className="editorial-title mb-5"><AnimatedField fieldKey="site.projects.about" heading /></h2>
            <AnimatedText path={`${path}.text`} as="p" value={t(`${path}.text`) || project.text} onChange={(value) => set(`${path}.text`, value)} editing={editing} multiline className="editorial-copy whitespace-pre-wrap" />
          </div>
          <dl className="grid gap-5 border-y border-[#d6d8d4] py-6">
            <div>
              <dt className="text-sm text-[#50544f]"><AnimatedField fieldKey="site.projects.clientLabel" /></dt>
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
                {project.tags.map((tag, i) => <span className="rounded-full bg-[#f1f2f6] px-3 py-1 text-sm" key={i}>{textField(`site.project.${slug}.tags.${i}`, tag)}</span>)}
              </dd>
            </div>
          </dl>
        </div>

        <ProjectFacts key={slug} data={data} />
        <ProjectGallery data={data} title={title} />

        <Link to={`/projects/${next.slug}`} className="editorial-next">
          <span>
            <small><AnimatedField fieldKey="site.projects.next" /></small>
            <strong><TextPlacement.Provider value="next"><AnimatedField fieldKey={contentKey(`projects.items.${nextIndex}.title`)} fallback={next.title} heading /></TextPlacement.Provider></strong>
          </span>
          <SitePhoto className="may-next" loading="lazy" src={nextCover} fieldKey={nextCoverKey} alt="" />
          <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>
        </Link>
      </EditableBlock>
    </div>
  )
}
