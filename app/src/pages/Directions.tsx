import { blockVisible } from '@/lib/page-blocks'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { OrderedItems } from '@/components/site/OrderedItems'
import { AnimatedField } from '@/components/site/WordReveal'
import { TextPlacement } from '@/lib/typography'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { useSiteValue } from '@/lib/site-fields'
import { directionSliders, sliderItems } from '@/lib/project-slider'
import { ProjectCarousel } from '@/components/site/ProjectCarousel'
import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { EditableBlock, LeadForm, PageHeader } from '@/components/site/ui'
import { CrmForm } from '@/components/site/CrmForm'
import { crmSetting } from '@/data/crm-forms'
import { DIRECTIONS } from '@/data/content'
import { useSiteSnapshot, photoAt, safeLink, textAt } from '@/lib/site-cms'
import { useContent } from '@/lib/content'

gsap.registerPlugin(ScrollTrigger)



export default function Directions() {
  const inline = useInlineEditing()
  const { content } = useSiteSnapshot()
  const mediaValue = useSiteValue()
  const { t } = useContent()
  const copy = (key: string, fallback: string) => textAt(content, key, fallback)
  const link = (key: string, fallback: string) => safeLink(copy(key, fallback), fallback)
  const photo = (key: string, fallback: string) => {
    const image = photoAt(content, key)
    return {
      src: mediaValue(key, fallback),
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
      <PageBlocks orderKey="site.directions.blockOrder" inset>
        <Block id="intro" label="Заголовок и обложка">
          <PageHeader
            title={<AnimatedField fieldKey="hero.title" fallback="Направления" heading delay={60} />}
            text={<AnimatedField fieldKey="hero.summary" fallback="Проектируем, производим и монтируем рекламу. Оформляем предприятия, магазины и городские пространства, брендируем транспорт и размещаем рекламу." delay={180} />}
            media={{ ...photo('hero.photo', '/projects/krasnaya/1.jpg'), fieldKey: 'hero.photo' }}
            action={{ to: link('hero.link', '/contacts'), label: textField('hero.action', 'Обсудить проект') }}
          />
        </Block>
        <Block id="catalog" label="Карточки направлений">
          <EditableBlock bid="pg-directions" noPad sizeControl={false} defaultAnim="none" className="editorial-wrap editorial-section">
            <h2 className="editorial-title editorial-title--center"><AnimatedField fieldKey="catalog.title" fallback="Что мы делаем" heading /></h2>
            <div className="editorial-bento" ref={catalog}>
              <OrderedItems items={DIRECTIONS} orderKey="site.directions.order" label="Направление" id={item => item.slug}>
                {(direction, _, row) => {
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
                  return <Link {...row.props} className="editorial-service" to={link(`${field}.link`, path)}>{row.grip}{card}</Link>
                }}
              </OrderedItems>
            </div>
          </EditableBlock>
        </Block>
        <Block id="projects" label="Слайдер проектов">
          <DirectionProjects section="directions" />
        </Block>
        <Block id="callback" label="Заказать звонок">
          <LeadForm />
        </Block>
      </PageBlocks>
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

export function DirectionProjects({ section }: { section: string }) {
  const { active } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const slider = directionSliders.get(section)
  if (!slider) return null
  const items = sliderItems(slider, content)
  if (!active && !items.length) return null

  const slides = items.map(item => ({
    ...item, link: '/projects/' + item.project.slug,
    details: <>
      <p className="direction-client"><AnimatedField fieldKey={item.prefix + 'client'} fallback={field(item.prefix + 'client')} /></p>
      <p><AnimatedField fieldKey={item.prefix + 'description'} fallback={field(item.prefix + 'description')} /></p>
    </>,
  }))
  return <EditableBlock bid={`pg-dir-${slider.slug}-projects`} noPad sizeControl={false} defaultAnim="none"
    className="editorial-dark direction-projects">
    <div className="editorial-wrap">
      <h2 className="editorial-title"><AnimatedField fieldKey="site.directions.projects" heading /></h2>
    </div>
    <TextPlacement.Provider value="cases">
      <ProjectCarousel key={section} slider={slider} slides={slides} label={field('site.directions.projects')} />
    </TextPlacement.Provider>
  </EditableBlock>
}

export function DirectionDetail({ slug }: { slug: string }) {
  const field = useSiteValue()
  const process = [
    { title: field('site.directions.step1'), text: field('site.directions.step1Text') },
    { title: field('site.directions.step2'), text: field('site.directions.step2Text') },
    { title: field('site.directions.step3'), text: field('site.directions.step3Text') },
  ]
  const { editing, t } = useContent()
  const { content } = useSiteSnapshot()

  const direction = DIRECTIONS.find((item) => item.slug === slug)
  const form = crmSetting(content, slug).current
  if (!direction) {
    return <PageHeader title={<AnimatedField fieldKey="site.directions.missing" heading delay={60} />} action={{ to: '/directions', label: textField('site.directions.all') }} />
  }

  const path = `dir.${direction.slug}.image`
  const sharedPhoto = photoAt(content, `card.${slug}.photo`)

  return (
    <div>
      <PageBlocks orderKey={`site.direction.${slug}.blockOrder`} inset>
        <Block id="intro" label="Заголовок и обложка">
          <PageHeader
            back={{ to: '/directions', label: textField('site.directions.all') }}
            title={<AnimatedField fieldKey={`site.direction.${slug}.title`} fallback={direction.title} heading delay={60} />}
            text={<TextPlacement.Provider value="detail"><AnimatedField fieldKey={`card.${slug}.summary`} fallback={direction.short} delay={180} /></TextPlacement.Provider>}
            media={{
              fieldKey: `card.${slug}.photo`,
              src: field(`card.${slug}.photo`, t(path) || direction.image),
              path: editing ? path : undefined,
              alt: sharedPhoto?.alt,
              position: sharedPhoto ? `${sharedPhoto.x}% ${sharedPhoto.y}%` : undefined,
            }}
            action={{ to: form && blockVisible(content, `site.direction.${slug}.blockOrder`, 'form') ? '#lead-form' : '/contacts', label: textField('site.directions.action') }}
          />
        </Block>
        <Block id="offer" label="Услуги направления">
          <EditableBlock bid={`pg-dir-${slug}`} defaultAnim="none" noPad sizeControl={false} className="editorial-wrap editorial-section">
            <h2 className="editorial-title editorial-title--center"><AnimatedField fieldKey="site.directions.offer" heading /></h2>
            <div className="editorial-offer">
              <div className="editorial-offer__intro"><p><AnimatedField fieldKey={`site.direction.${slug}.text`} fallback={direction.text} /></p></div>
              <ul className="editorial-offer__items">
                <OrderedItems items={direction.points} orderKey={`site.direction.${slug}.pointOrder`} label="Услуга">
                  {(point, i, row) => <li {...row.props}>{row.grip} <AnimatedField fieldKey={`site.direction.${slug}.points.${i}`} fallback={point} /></li>}
                </OrderedItems>
              </ul>
            </div>
          </EditableBlock>
        </Block>
        <Block id="projects" label="Слайдер проектов">
          <DirectionProjects section={`direction-${slug}`} />
        </Block>
        <Block id="process" label="Как мы работаем">
          <section className="editorial-wrap editorial-section editorial-process">
            <h2 className="editorial-title"><AnimatedField fieldKey="site.directions.process" heading /></h2>
            <ol>
              <OrderedItems items={process} orderKey={`site.direction.${slug}.stepOrder`} label="Этап">
                {({ title, text }, i, row) => <li {...row.props}>
                  {row.grip}
                  <h3><AnimatedField fieldKey={`site.directions.step${i+1}`} fallback={title} heading /></h3>
                  <p><AnimatedField fieldKey={`site.directions.step${i+1}Text`} fallback={text} /></p>
                </li>}
              </OrderedItems>
            </ol>
            <Link className="editorial-button editorial-button--outline" to="/directions">
              <ArrowDownLeft aria-hidden="true" />{textField('site.directions.all')}</Link>
          </section>
        </Block>
        <Block id="form" label="Форма заявки">
          <DirectionForm form={form} />
        </Block>
      </PageBlocks>
    </div>
  )
}
