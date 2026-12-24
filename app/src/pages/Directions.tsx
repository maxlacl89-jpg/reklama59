import { useState } from 'react'
import { WorkSteps } from '@/components/site/WorkSteps'
import { workSteps, type Steps } from '@/lib/work-steps'
import { ArrowDown, ArrowDownRight, ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { OrderedItems } from '@/components/site/OrderedItems'
import { AnimatedField } from '@/components/site/WordReveal'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { CompanyPhoto, ProjectCarousel } from '@/components/site/ProjectCarousel'
import { EditableBlock, LeadForm, PageHeader } from '@/components/site/ui'
import { CrmForm } from '@/components/site/CrmForm'
import { crmSetting } from '@/data/crm-forms'
import PrintServices from './PrintServices'
import { printCatalog } from '@/lib/print-catalog'
import { DIRECTIONS } from '@/data/content'
import type { DirectionGuide } from '@/data/direction-guide'
import { blockVisible } from '@/lib/page-blocks'
import { jumpToSection } from '@/lib/jump-to-section'
import { orderedIds } from '@/lib/item-order'
import { TextPlacement } from '@/lib/typography'
import { useSiteValue } from '@/lib/site-fields'
import { directionSliders, sliderItems } from '@/lib/project-slider'
import { useSiteSnapshot, safeLink } from '@/lib/site-cms'
import './Directions.css'

const number = (index: number) => String(index + 1).padStart(2, '0')

export default function Directions() {
  const field = useSiteValue()
  return (
    <div className="directions-page">
      <PageBlocks orderKey="site.directions.blockOrder" inset>
        <Block id="intro" label="Заголовок и обложка">
          <header className="editorial-wrap dir-index">
            <div className="dir-index-top">
              <h1><AnimatedField fieldKey="hero.title" heading delay={60} /><sup aria-hidden>{DIRECTIONS.length}</sup></h1>
              <div>
                <p><AnimatedField fieldKey="hero.summary" delay={160} /></p>
                <Link className="dir-jump" to={safeLink(field('hero.link'), '/contacts')}>
                  {textField('hero.action')} <ArrowUpRight aria-hidden />
                </Link>
              </div>
            </div>
            <CompanyPhoto className="dir-banner" fieldKey="hero.photo" src={field('hero.photo')}
              alt="Сборка объёмных букв на производстве" fetchPriority="high" />
          </header>
        </Block>
        <Block id="catalog" label="Карточки направлений">
          <EditableBlock bid="pg-directions" noPad sizeControl={false} defaultAnim="none" className="editorial-wrap dir-section">
            <h2 className="dir-heading"><AnimatedField fieldKey="catalog.title" heading /></h2>
            <div className="dir-catalog">
              <OrderedItems items={DIRECTIONS} orderKey="site.directions.order" label="Направление" id={item => item.slug}>
                {({ slug }, _, row) => {
                  const card = 'card.' + slug
                  return <Link {...row.props} className="dir-card" to={safeLink(field(card + '.link'), '/directions/' + slug)}>
                    {row.grip}
                    <CompanyPhoto className="dir-card-image" fieldKey={card + '.photo'} src={field(card + '.photo')}
                      alt="" loading="lazy" decoding="async" />
                    <div className="dir-caption">
                      <small aria-hidden>{number(row.position)}</small>
                      <div>
                        <h3><AnimatedField fieldKey={card + '.title'} heading /></h3>
                        <p><AnimatedField fieldKey={card + '.summary'} /></p>
                      </div>
                      <ArrowUpRight aria-hidden />
                    </div>
                  </Link>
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

  if (section !== 'direction-design') {
    const slides = items.map(item => ({ ...item, link: '/projects/' + item.project.slug }))
    return <EditableBlock bid={`pg-dir-${slider.slug}-projects`} noPad sizeControl={false} defaultAnim="none"
      className="dir-showcase">
      <TextPlacement.Provider value="cases">
        <ProjectCarousel key={section} slider={slider} slides={slides} label={field('site.directions.projects')} />
      </TextPlacement.Provider>
    </EditableBlock>
  }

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

function Services({ slug, guide }: { slug: string; guide: DirectionGuide }) {
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const prefix = 'site.direction.' + slug + '.'
  const orderKey = prefix + 'pointOrder'
  const [picked, select] = useState<number>()
  const current = picked ?? Number(orderedIds(content, orderKey, guide.services.map((_, i) => String(i)))[0])

  function reveal(index: number, button: HTMLButtonElement) {
    if (current === index) return
    select(index)
    if (matchMedia('(max-width: 760px)').matches) {
      // Closing a tall service above this one can move its heading out of view.
      requestAnimationFrame(() => {
        if (button.getBoundingClientRect().top < 84) button.scrollIntoView({ block: 'start' })
      })
    }
  }

  return <EditableBlock bid={'pg-dir-' + slug} defaultAnim="none" noPad sizeControl={false} className="editorial-wrap dir-section dir-offer">
    <div className="dir-section-head">
      <h2 className="dir-heading"><AnimatedField fieldKey="site.directions.offer" heading /></h2>
      <p><AnimatedField fieldKey={prefix + 'text'} /></p>
    </div>
    <ul className="dir-services">
      <OrderedItems items={guide.services} orderKey={orderKey} label="Услуга">
        {(_, i, row) => {
          const selected = i === current
          const name = prefix + 'points.' + i
          const key = prefix + 'service.' + i
          const photo = key + '.photo'
          return <li {...row.props} className="dir-service" data-selected={selected}>
            <div className="dir-service-top">
              {row.grip || <small aria-hidden>{number(row.position)}</small>}
              <h3><AnimatedField fieldKey={name} heading /></h3>
              <button type="button" aria-label={field(name)} aria-expanded={selected} aria-disabled={selected}
                aria-controls={key} onClick={event => reveal(i, event.currentTarget)}>
                <ArrowDownRight aria-hidden />
              </button>
            </div>
            <div id={key} hidden={!selected}>
              {selected && <>
                <p>{textField(key + '.text')}</p>
                <div className="dir-service-photo" data-reorder-controls>
                  <SitePhoto fieldKey={photo} src={field(photo)} alt={field(name)} decoding="async" loading="lazy" />
                </div>
              </>}
            </div>
          </li>
        }}
      </OrderedItems>
    </ul>
  </EditableBlock>
}

function Process({ slug, list }: { slug: string; list: Steps }) {
  const prefix = 'site.direction.' + slug + '.'
  return <section className="editorial-wrap dir-section dir-process">
    <h2 className="dir-heading"><AnimatedField fieldKey="site.directions.process" heading /></h2>
    <WorkSteps list={list} />
    <div className="dir-brief">
      <h3><ArrowDownRight aria-hidden /><AnimatedField fieldKey="site.directions.brief" heading /></h3>
      <p><AnimatedField fieldKey={prefix + 'brief'} /></p>
    </div>
  </section>
}

export function DirectionDetail({ slug }: { slug: string }) {
  const { active } = useInlineEditing()
  const field = useSiteValue()
  const { content } = useSiteSnapshot()
  const direction = DIRECTIONS.find(item => item.slug === slug)
  if (!direction?.guide) {
    return <PageHeader title={<AnimatedField fieldKey="site.directions.missing" heading delay={60} />} action={{ to: '/directions', label: textField('site.directions.all') }} />
  }

  const section = 'direction-' + slug
  const prefix = 'site.direction.' + slug + '.'
  const orderKey = prefix + 'blockOrder'
  const photo = 'card.' + slug + '.photo'
  const slider = directionSliders.get(section)
  const showProjects = blockVisible(content, orderKey, 'projects') && slider && sliderItems(slider, content).length > 0
  const steps = workSteps(content, slug)
  const showForm = blockVisible(content, orderKey, 'form')
  const emptyPrint = slug === 'print' && !active && !printCatalog(content).length

  return (
    <div className="directions-page" data-direction={slug}>
      <PageBlocks orderKey={orderKey} inset>
        <Block id="intro" label="Заголовок и обложка">
          <header className="editorial-wrap dir-hero">
            <div className="dir-intro">
              <Link className="dir-back" to="/directions"><ArrowLeft aria-hidden />{textField('site.directions.all')}</Link>
              <div>
                <h1><AnimatedField fieldKey={prefix + 'title'} heading delay={60} /></h1>
                <p><TextPlacement.Provider value="detail">
                  <AnimatedField fieldKey={'card.' + slug + '.summary'} delay={160} />
                </TextPlacement.Provider></p>
              </div>
              <div className="dir-actions">
                {showForm ? <a className="editorial-button" href="#lead-form" onClick={jumpToSection}>
                  {textField('site.directions.action')} <ArrowDownRight aria-hidden />
                </a> : <Link className="editorial-button" to="/contacts">
                  {textField('site.directions.action')} <ArrowUpRight aria-hidden />
                </Link>}
                {slug === 'print' && !emptyPrint && blockVisible(content, orderKey, 'offer') && <a className="dir-jump" href="#print-types" onClick={jumpToSection}>
                  {textField('site.direction.print.types')} <ArrowDown aria-hidden />
                </a>}
                {showProjects && <a className="dir-jump" href="#direction-portfolio" onClick={jumpToSection}>
                  {textField('site.directions.portfolioLink')} <ArrowDown aria-hidden />
                </a>}
              </div>
            </div>
            <CompanyPhoto className="dir-cover" fieldKey={photo} src={field(photo)} alt={field(prefix + 'title')} fetchPriority="high" />
          </header>
        </Block>
        <Block id="offer" label="Услуги направления" empty={emptyPrint}>
          {slug === 'print' ? <PrintServices /> : <Services key={slug} slug={slug} guide={direction.guide} />}
        </Block>
        <Block id="projects" label="Слайдер проектов">
          <DirectionProjects section={section} />
        </Block>
        <Block id="process" label="Как мы работаем" empty={!steps.steps.some(s => !s.hidden && !s.removed)}>
          <Process key={slug} slug={slug} list={steps} />
        </Block>
        <Block id="form" label="Форма заявки">
          <DirectionForm form={crmSetting(content, slug).current} />
        </Block>
      </PageBlocks>
    </div>
  )
}
