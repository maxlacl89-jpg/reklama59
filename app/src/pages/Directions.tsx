import { AnimatedField } from '@/components/site/WordReveal'
import { TextPlacement } from '@/lib/typography'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { EditableBlock, LeadForm, PageHeader } from '@/components/site/ui'
import { CrmForm } from '@/components/site/CrmForm'
import { crmSetting } from '@/data/crm-forms'
import { DIRECTIONS, PROJECTS } from '@/data/content'
import { useSiteSnapshot, photoAt, safeLink, textAt } from '@/lib/site-cms'
import { useContent } from '@/lib/content'

gsap.registerPlugin(ScrollTrigger)



export default function Directions() {
  const inline = useInlineEditing()
  const { content, urls } = useSiteSnapshot()
  const { t } = useContent()
  const copy = (key: string, fallback: string) => textAt(content, key, fallback)
  const link = (key: string, fallback: string) => safeLink(copy(key, fallback), fallback)
  const photo = (key: string, fallback: string) => {
    const image = photoAt(content, key)
    return {
      src: (image?.object && urls[image.object]) || fallback,
      alt: image?.alt ?? '',
      position: image ? `${image.x}% ${image.y}%` : undefined,
    }
  }
  const catalog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (inline.active || !catalog.current) return
    const cards = [...catalog.current.querySelectorAll('.editorial-service')]
    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      cards.forEach((card, index) => {
        gsap.from(card, {
          y: 30,
          scale: 0.975,
          opacity: 0.2,
          duration: 0.75,
          delay: (index % 2) * 0.07,
          ease: 'power3.out',
          clearProps: 'opacity,transform',
          scrollTrigger: { trigger: card, start: 'top 94%', once: true },
        })
      })
    })

    return () => media.revert()
  }, [content, inline.active])

  return (
    <div>
      <PageHeader
        title={<AnimatedField fieldKey="hero.title" fallback="Направления" heading delay={60} />}
        text={<AnimatedField fieldKey="hero.summary" fallback="Проектируем, производим и монтируем рекламу. Оформляем предприятия, магазины и городские пространства, брендируем транспорт и размещаем рекламу." delay={180} />}
        media={{ ...photo('hero.photo', '/projects/krasnaya/1.jpg'), fieldKey: 'hero.photo' }}
        action={{ to: link('hero.link', '/contacts'), label: textField('hero.action', 'Обсудить проект') }}
      />
      <EditableBlock bid="pg-directions" noPad sizeControl={false} defaultAnim="none" className="editorial-wrap editorial-section">
        <h2 className="editorial-title editorial-title--center"><AnimatedField fieldKey="catalog.title" fallback="Что мы делаем" heading /></h2>
        <div className="editorial-bento" ref={catalog}>
          {DIRECTIONS.map((direction) => {
            const field = `card.${direction.slug}`
            const path = `/directions/${direction.slug}`
            const image = photo(`${field}.photo`, t(`dir.${direction.slug}.image`) || direction.image)
            const card = <>
              <div className="editorial-service__caption">
                <div>
                  <h3><AnimatedField fieldKey={`${field}.title`} fallback={direction.menu} heading /></h3>
                  <p><AnimatedField fieldKey={`${field}.summary`} fallback={direction.short} /></p>
                </div>
                <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>
              </div>
              <div className="editorial-service__image">
                <SitePhoto fieldKey={field + ".photo"} data-photo-cursor src={image.src} alt={image.alt} style={{ objectPosition: image.position }} loading="lazy" decoding="async" />
              </div>
            </>
            return <Link key={direction.slug} className="editorial-service" to={link(`${field}.link`, path)}>{card}</Link>
          })}
        </div>
      </EditableBlock>
      <LeadForm />
    </div>
  )
}

export function DirectionForm({ form }: { form: ReturnType<typeof crmSetting>['current'] }) {
  const inline = useInlineEditing()
  if (form) return <CrmForm form={form} />
  return <>
    {inline.active && <div className="crm-connect">
      <button type="button" disabled={inline.busy} onClick={inline.openCrm}>Подключить CRM-форму</button>
    </div>}
    <LeadForm />
  </>
}

export function DirectionDetail({ slug }: { slug: string }) {
  const inline = useInlineEditing()
  const field = useSiteValue()
  const process = [
    { title: field('site.directions.step1'), text: field('site.directions.step1Text') },
    { title: field('site.directions.step2'), text: field('site.directions.step2Text') },
    { title: field('site.directions.step3'), text: field('site.directions.step3Text') },
  ]
  const { editing, t } = useContent()
  const { content, urls } = useSiteSnapshot()
  const caseStack = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (inline.active || editing || !caseStack.current) return
    const cards = [...caseStack.current.querySelectorAll<HTMLElement>('.editorial-case')]
    const markers = [...caseStack.current.querySelectorAll('.editorial-cases__marker')]
    if (cards.length < 2) return

    const media = gsap.matchMedia()
    media.add('(min-width: 900px) and (min-height: 760px) and (prefers-reduced-motion: no-preference)', () => {
      const stack = caseStack.current!
      const check = () => {
        const fits = cards.every(card => card.offsetHeight < window.innerHeight * 0.83)
        stack.dataset.stack = String(fits)
      }
      const observer = new ResizeObserver(check)
      cards.forEach(card => observer.observe(card))
      window.addEventListener('resize', check)
      check()
      cards.slice(0, -1).forEach((card, index) => {
        gsap.to(card, {
          scale: () => stack.dataset.stack === 'true' ? 0.94 : 1,
          opacity: () => stack.dataset.stack === 'true' ? 0.62 : 1,
          ease: 'none',
          scrollTrigger: {
            trigger: markers[index + 1],
            start: 'top 78%',
            end: () => `top ${getComputedStyle(card).top}`,
            scrub: true, invalidateOnRefresh: true,
          },
        })
      })
      return () => { observer.disconnect(); window.removeEventListener('resize', check) }
    })

    return () => media.revert()
  }, [editing, slug, inline.active])

  const direction = DIRECTIONS.find((item) => item.slug === slug)
  const form = crmSetting(content, slug).current
  if (!direction) {
    return <PageHeader title={<AnimatedField fieldKey="site.directions.missing" heading delay={60} />} action={{ to: '/directions', label: textField('site.directions.all') }} />
  }

  const path = `dir.${direction.slug}.image`
  const sharedPhoto = photoAt(content, `card.${slug}.photo`)
  const sharedSrc = sharedPhoto?.object ? urls[sharedPhoto.object] : undefined
  const projects = PROJECTS.map((project, index) => ({ project, index }))
    .filter(({ project }) => direction.projectSlugs.includes(project.slug))

  return (
    <div>
      <PageHeader
        back={{ to: '/directions', label: textField('site.directions.all') }}
        title={<AnimatedField fieldKey={`site.direction.${slug}.title`} fallback={direction.title} heading delay={60} />}
        text={<TextPlacement.Provider value="detail"><AnimatedField fieldKey={`card.${slug}.summary`} fallback={direction.short} delay={180} /></TextPlacement.Provider>}
        media={{
          fieldKey: `card.${slug}.photo`,
          src: sharedSrc || t(path) || direction.image,
          path: editing ? path : undefined,
          alt: sharedPhoto?.alt,
          position: sharedPhoto ? `${sharedPhoto.x}% ${sharedPhoto.y}%` : undefined,
        }}
        action={{ to: form ? '#lead-form' : '/contacts', label: textField('site.directions.action') }}
      />

      <EditableBlock bid={`pg-dir-${slug}`} defaultAnim="none" noPad sizeControl={false} className="editorial-wrap editorial-section">
        <h2 className="editorial-title editorial-title--center"><AnimatedField fieldKey="site.directions.offer" heading /></h2>
        <div className="editorial-offer">
          <div className="editorial-offer__intro"><p><AnimatedField fieldKey={`site.direction.${slug}.text`} fallback={direction.text} /></p></div>
          <ul className="editorial-offer__items">
            {direction.points.map((point, i) => <li key={i}><AnimatedField fieldKey={`site.direction.${slug}.points.${i}`} fallback={point} /></li>)}
          </ul>
        </div>
      </EditableBlock>

      {projects.length > 0 && (
        <EditableBlock bid={`pg-dir-${slug}-projects`} noPad sizeControl={false} defaultAnim="none" className="editorial-dark editorial-section">
          <div className="editorial-wrap">
            <h2 className="editorial-title"><AnimatedField fieldKey="site.directions.projects" heading /></h2>
            <TextPlacement.Provider value="cases">
            <div className="editorial-cases" ref={caseStack} data-stack={!inline.active && !editing && projects.length > 1}>
              {projects.flatMap(({ project, index }, row) => [
                <span key={project.slug + "-marker"} className="editorial-cases__marker" style={{ gridRow: row + 1 }} aria-hidden="true" />,
                <Link key={project.slug} to={`/projects/${project.slug}`} className="editorial-case" style={{ gridRow: row + 1 }}>
                  <div className="editorial-case__caption">
                    <div>
                      <p className="editorial-case__client"><AnimatedField fieldKey={contentKey(`projects.items.${index}.client`)} fallback={project.client} /></p>
                      <h3><AnimatedField fieldKey={contentKey(`projects.items.${index}.title`)} fallback={project.title} heading /></h3>
                      <p><AnimatedField fieldKey={contentKey(`projects.items.${index}.text`)} fallback={project.text} /></p>
                    </div>
                    <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>
                  </div>
                  <div className="editorial-case__image">
                    <SitePhoto data-photo-cursor src={t(`projects.items.${index}.cover`) || project.cover} alt="" loading="lazy" decoding="async" />
                  </div>
                </Link>,
              ])}
            </div>
            </TextPlacement.Provider>
          </div>
        </EditableBlock>
      )}

      <section className="editorial-wrap editorial-section editorial-process">
        <h2 className="editorial-title"><AnimatedField fieldKey="site.directions.process" heading /></h2>
        <ol>
          {process.map(({ title, text }, i) => (
            <li key={i}>
              <h3><AnimatedField fieldKey={`site.directions.step${i+1}`} fallback={title} heading /></h3>
              <p><AnimatedField fieldKey={`site.directions.step${i+1}Text`} fallback={text} /></p>
            </li>
          ))}
        </ol>
        <Link className="editorial-button editorial-button--outline" to="/directions">
          <ArrowDownLeft aria-hidden="true" />{textField('site.directions.all')}</Link>
      </section>

      <DirectionForm form={form} />
    </div>
  )
}
