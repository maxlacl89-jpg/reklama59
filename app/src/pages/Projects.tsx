import { textField, contentField } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { useSiteValue } from '@/lib/site-fields'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import EditableText from '@/components/EditableText'
import { EditableBlock, EditableImage, PageHeader } from '@/components/site/ui'
import { PROJECTS } from '@/data/content'
import { useContent } from '@/lib/content'

export default function Projects() {
  const { t, set, editing } = useContent()

  return (
    <div>
      <PageHeader title={textField('site.projects.heading')} text={textField('site.projects.intro')} />
      <EditableBlock bid="pg-projects" noPad sizeControl={false} className="editorial-wrap pb-20 md:pb-32">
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
                    <EditableText path={`${path}.category`} as="p" value={t(`${path}.category`) || project.category} onChange={(value) => set(`${path}.category`, value)} editing={editing} />
                    <EditableText path={`${path}.title`} as="h2" value={t(`${path}.title`) || project.title} onChange={(value) => set(`${path}.title`, value)} editing={editing} />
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
      </EditableBlock>
    </div>
  )
}

export function ProjectDetail({ slug }: { slug: string }) {
  const field = useSiteValue()
  const { t, set, editing } = useContent()
  const index = PROJECTS.findIndex((project) => project.slug === slug)
  const project = PROJECTS[index]
  if (!project) {
    return <PageHeader title={textField('site.projects.missing')} action={{ to: '/projects', label: textField('site.projects.back') }} />
  }

  const path = `projects.items.${index}`
  const next = PROJECTS[(index + 1) % PROJECTS.length]
  const title = t(`${path}.title`) || project.title
  const cover = t(`${path}.cover`) || project.cover

  return (
    <div>
      <PageHeader
        back={{ to: '/projects', label: textField('site.projects.back') }}
        title={<EditableText path={`${path}.title`} value={title} onChange={(value) => set(`${path}.title`, value)} editing={editing} />}
        media={{ src: cover, path: `${path}.cover` }}
      />

      <EditableBlock bid={`pg-project-${slug}`} noPad sizeControl={false} className="editorial-wrap editorial-section">
        <div className="editorial-inquiry__layout">
          <div>
            <h2 className="editorial-title mb-5">{textField('site.projects.about')}</h2>
            <EditableText path={`${path}.text`} as="p" value={t(`${path}.text`) || project.text} onChange={(value) => set(`${path}.text`, value)} editing={editing} multiline className="editorial-copy whitespace-pre-wrap" />
          </div>
          <dl className="grid gap-5 border-y border-[#d6d8d4] py-6">
            <div>
              <dt className="text-sm text-[#50544f]">{textField('site.projects.clientLabel')}</dt>
              <dd className="mt-1 text-xl font-semibold">
                <EditableText path={`${path}.client`} value={t(`${path}.client`) || project.client} onChange={(value) => set(`${path}.client`, value)} editing={editing} />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-[#50544f]">{textField('site.projects.directionLabel')}</dt>
              <dd className="mt-1 text-xl font-semibold">
                <EditableText path={`${path}.category`} value={t(`${path}.category`) || project.category} onChange={(value) => set(`${path}.category`, value)} editing={editing} />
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

        <div className="editorial-gallery">
          {project.images.map((image, imageIndex) => (
            <SitePhoto key={image} data-photo-cursor src={field(`site.project.${slug}.images.${imageIndex}`, image)} alt={`${title} — фото ${imageIndex + 1}`} loading="lazy" decoding="async" />
          ))}
        </div>

        <Link to={`/projects/${next.slug}`} className="editorial-next">
          <span>
            <small>{textField('site.projects.next')}</small>
            <strong>{contentField(`projects.items.${(index + 1) % PROJECTS.length}.title`, next.title)}</strong>
          </span>
          <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>
        </Link>
      </EditableBlock>
    </div>
  )
}
