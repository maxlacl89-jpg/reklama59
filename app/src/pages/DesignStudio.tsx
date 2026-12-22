import { blockVisible } from '@/lib/page-blocks'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { orderedSlugs } from '@/lib/item-order'
import { OrderedItems } from '@/components/site/OrderedItems'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowDown, ArrowDownRight, ArrowLeft, ArrowUpRight } from 'lucide-react'
import { useReducedMotion } from 'framer-motion'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { AnimatedField } from '@/components/site/WordReveal'
import { StudioGalleryEditor } from '@/components/site/StudioGalleryEditor'
import { StudioVideo } from '@/components/site/StudioVideo'
import { ProjectCarousel } from '@/components/site/ProjectCarousel'
import { studioGallery, workDisplay, type StudioWork } from '@/lib/studio-gallery'
import { crmSetting } from '@/data/crm-forms'
import { studioPath, studioServices, type StudioService } from '@/data/studio'
import { sliderItems, type ProjectSlide } from '@/lib/project-slider'
import { safeLink, useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { TextPlacement } from '@/lib/typography'
import { DirectionForm, DirectionProjects } from './Directions'
import { NotFound } from './Misc'
import './DesignStudio.css'

function jumpToSection(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return
  const section = document.getElementById(event.currentTarget.hash.slice(1))
  if (!section) return
  event.preventDefault()
  section.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}

function StudioImage({ service, index, small, eager }: {
  service: StudioService; index: number; small?: boolean; eager?: boolean
}) {
  const field = useSiteValue()
  const key = service.prefix + 'image' + index
  const src = field(key)
  const original = '/brand/studio/' + service.examples[index].image
  const usePreview = small && src.split('#')[0] === original + '.jpg'
  return <SitePhoto fieldKey={key} src={usePreview ? original + '-sm.jpg' : src}
    alt={field(service.prefix + 'caption' + index)} loading={eager ? 'eager' : 'lazy'} decoding="async" />
}

function WorkCard({ work, eager }: { work: StudioWork; eager: boolean }) {
  const field = useSiteValue()
  const { title, src } = workDisplay(work, field)
  const alt = work.source && !work.customPhoto && work.source.labelKey !== work.source.titleKey ? field(work.source.labelKey) : ''
  return <Link className="studio-tile" data-studio-work={work.id} to={work.path} draggable={false}>
    <SitePhoto src={src} alt={alt} aria-hidden={work.video ? true : undefined} loading={eager ? 'eager' : 'lazy'} decoding="async" />
    {work.video && <StudioVideo video={work.video} />}
    <div className="studio-tile-caption">
      <div>
        <small>{textField(work.kind === 'cases' ? 'site.studio.project' : 'site.studio.example')}</small>
        <span>{textField(work.key + 'title', title)}</span>
      </div>
      <ArrowUpRight aria-hidden strokeWidth={1.5} />
    </div>
  </Link>
}

function WorkStrip({ works, row }: { works: StudioWork[]; row: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const still = reduced || works.length < 4

  useLayoutEffect(() => {
    if (!ref.current || still) return
    const strip = ref.current
    const cards = Array.from(strip.querySelectorAll<HTMLElement>('.studio-tile'))
    const speed = row % 2 ? -.52 : .6
    let shift = 0
    let widths: number[], gap: number, total: number, origin: number, rowOffset: number
    let pointer: number | null = null
    let start = 0
    let dragged = false

    function draw() {
      const travel = (rowOffset - window.scrollY) * speed
      let position = origin + shift + travel
      cards.forEach((card, i) => {
        const w = widths[i]
        // Wrap once the trailing edge clears the left side. No duplicated links or editor fields.
        const x = ((position + w) % total + total) % total - w
        card.style.transform = `translate3d(${x}px,0,0)`
        position += w + gap
      })
    }
    function measure() {
      widths = cards.map(card => card.offsetWidth)
      gap = parseFloat(getComputedStyle(strip).columnGap)
      rowOffset = row * (strip.offsetHeight + gap)
      total = widths.reduce((sum, w) => sum + w + gap, 0)
      origin = (strip.clientWidth - widths[1]) / 2 - widths[0] - gap
      draw()
    }
    function begin(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0) return
      pointer = event.pointerId
      start = event.clientX
      dragged = false
    }
    function move(event: PointerEvent) {
      if (event.pointerId !== pointer) return
      if (!event.buttons) return end(event)
      const delta = event.clientX - start
      if (!dragged && Math.abs(delta) < 6) return
      if (!dragged) {
        strip.setPointerCapture(pointer)
        strip.dataset.dragging = 'true'
        dragged = true
      }
      shift += delta
      start = event.clientX
      draw()
    }
    function end(event: PointerEvent) {
      if (pointer !== event.pointerId) return
      pointer = null
      delete strip.dataset.dragging
    }
    function click(event: MouseEvent) {
      if (dragged && event.detail) event.preventDefault()
      dragged = false
    }
    function focus(event: FocusEvent) {
      const card = event.target
      if (!(card instanceof HTMLElement) || !card.matches('.studio-tile:focus-visible')) return
      const rect = card.getBoundingClientRect()
      shift += strip.clientWidth / 2 - rect.left - rect.width / 2
      draw()
    }
    const observer = new ResizeObserver(measure)
    observer.observe(strip)
    measure()
    window.addEventListener('scroll', draw, { passive: true })
    strip.addEventListener('pointerdown', begin)
    strip.addEventListener('pointermove', move)
    strip.addEventListener('pointerup', end)
    strip.addEventListener('pointercancel', end)
    strip.addEventListener('click', click, true)
    strip.addEventListener('focusin', focus)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', draw)
      strip.removeEventListener('pointerdown', begin)
      strip.removeEventListener('pointermove', move)
      strip.removeEventListener('pointerup', end)
      strip.removeEventListener('pointercancel', end)
      strip.removeEventListener('click', click, true)
      strip.removeEventListener('focusin', focus)
      cards.forEach(card => card.style.removeProperty('transform'))
    }
  }, [still, row, works.length])

  return <div ref={ref} className="studio-strip" data-still={still} data-count={works.length} data-reverse={row % 2 === 1}>
    <TextPlacement.Provider value="studioTile">
      {works.map(work => <WorkCard key={work.id} work={work} eager={row === 0} />)}
    </TextPlacement.Provider>
  </div>
}

function StudioShowcase() {
  const { content } = useSiteSnapshot()
  const { active } = useInlineEditing()
  const showcase = useRef<HTMLElement>(null)
  const gallery = studioGallery(content)
  useLayoutEffect(() => {
    if (!active) return
    const area = showcase.current
    const tools = document.querySelector('.inline-tools')
    if (!area || !tools) return
    const observer = new ResizeObserver(() => {
      area.style.setProperty('--studio-tools', tools.getBoundingClientRect().height + 'px')
    })
    observer.observe(tools)
    return () => { observer.disconnect(); area.style.removeProperty('--studio-tools') }
  }, [active])
  return <section className="studio-showcase" ref={showcase}>
    {active ? <StudioGalleryEditor works={gallery} /> : gallery.length > 0 && <StudioWall gallery={gallery} />}
  </section>
}

function StudioWall({ gallery }: { gallery: StudioWork[] }) {
  return <div className="studio-wall" id="studio-wall">
    {Array.from({ length: Math.ceil(gallery.length / 4) }, (_, row) => {
      const items = gallery.slice(row * 4, row * 4 + 4)
      return <WorkStrip key={items.map(item => item.id).join(',')} row={row} works={items} />
    })}
  </div>
}

const serviceOrderKey = 'site.studio.serviceOrder'

function WorkIndex() {
  const { content } = useSiteSnapshot()
  const services = orderedSlugs(content, serviceOrderKey, studioServices)
  const [picked, setPicked] = useState(services[0])
  return <section id="studio-works" className="studio-index">
    <div className="studio-intro">
      <h2>
        <span><AnimatedField fieldKey="site.studio.firstLook" heading /></span>{' '}
        <span><AnimatedField fieldKey="site.studio.thenRead" heading delay={150} /></span>
      </h2>
      <p><AnimatedField fieldKey="site.direction.design.text" delay={260} /></p>
    </div>
    <div className="studio-selector">
      <div className="studio-rows">
        <OrderedItems items={services} id={service => service.slug} orderKey={serviceOrderKey} label="Вид работ" resolved>
          {(service, i, row) => <Link {...row.props} to={service.path}
            data-selected={service === picked} onPointerEnter={() => setPicked(service)} onFocus={() => setPicked(service)}>
            {row.grip || <span className="studio-count" aria-hidden>0{i + 1}</span>}
            <div className="studio-thumb"><StudioImage service={service} index={0} small /></div>
            <h3><AnimatedField fieldKey={service.titleKey} heading /></h3>
            <ArrowUpRight aria-hidden strokeWidth={1.4} />
          </Link>}
        </OrderedItems>
      </div>
      <Link to={picked.path} className="studio-preview" key={picked.slug} tabIndex={-1}>
        <StudioImage service={picked} index={0} />
      </Link>
    </div>
    <div className="studio-more-links">
      <Link to="/directions" className="studio-jump"><ArrowLeft size={17} />{textField('site.directions.all')}</Link>
      <Link to="/projects" className="studio-jump">{textField('site.studio.projects')}<ArrowUpRight size={17} /></Link>
    </div>
  </section>
}

function Example({ service, index }: { service: StudioService; index: number }) {
  return <figure className="studio-example">
    <div><StudioImage service={service} index={index} eager={index === 0} /></div>
    <figcaption>{textField('site.studio.example')} · {textField(service.prefix + 'caption' + index)}</figcaption>
  </figure>
}

function ServicePortfolio({ service, items }: { service: StudioService; items: ProjectSlide[] }) {
  const field = useSiteValue()
  const slides = items.map(item => ({
    ...item,
    link: safeLink(field(item.prefix + 'link').trim(), ''),
    details: <>
      <p className="studio-format">
        {textField(item.project.concept ? 'site.studio.example' : 'site.studio.project')} · {textField(item.prefix + 'format', field(item.prefix + 'format'))}
      </p>
      <p><AnimatedField fieldKey={item.prefix + 'description'} fallback={field(item.prefix + 'description')} /></p>
    </>,
  }))
  return <div className="studio-portfolio">
    <h2><AnimatedField fieldKey="site.studio.portfolio" heading /></h2>
    <ProjectCarousel slider={service} label={field('site.studio.portfolio')} slides={slides} />
  </div>
}

function ServiceStory({ service }: { service: StudioService }) {
  const { content } = useSiteSnapshot()
  const { active } = useInlineEditing()
  const items = sliderItems(service, content)
  const showPortfolio = (active || items.length > 0) && blockVisible(content, service.prefix + 'blockOrder', 'portfolio')
  const showForm = blockVisible(content, service.prefix + 'blockOrder', 'form')
  const showWork = blockVisible(content, 'site.direction.design.blockOrder', 'work')
  const services = orderedSlugs(content, serviceOrderKey, studioServices)
  const i = services.indexOf(service)
  const next = services[(i + 1) % services.length]
  return (
    <PageBlocks orderKey={service.prefix + 'blockOrder'} frames={{
      story: nodes => <div className="studio"><article className="studio-story">{nodes}</article></div>,
    }}>
      <Block id="intro" label="Название и описание услуги" frame="story">
        <Link className="studio-jump" to={showWork ? studioPath + '#studio-works' : studioPath}><ArrowLeft size={18} />{textField('site.studio.back')}</Link>
        <div className="studio-spread">
          <div>
            <TextPlacement.Provider value="detail">
              <p className="studio-tag">{textField('site.studio.name')} {textField('site.studio.brand')} / 0{i + 1}</p>
              <h1><AnimatedField fieldKey={service.titleKey} heading /></h1>
            </TextPlacement.Provider>
            <h2>{textField('site.studio.what')}</h2>
            <p><AnimatedField fieldKey={service.prefix + 'what'} /></p>
            <div className="studio-story-actions">
              {showForm && <a href="#lead-form" className="studio-action" onClick={jumpToSection}>{textField('site.directions.action')}<ArrowDownRight aria-hidden /></a>}
              {showPortfolio && <TextPlacement.Provider value="studioJump">
                <a href="#studio-portfolio" className="studio-jump" onClick={jumpToSection}>
                  {textField('site.studio.portfolio')}<ArrowDown size={17} aria-hidden />
                </a>
              </TextPlacement.Provider>}
            </div>
          </div>
          <Example service={service} index={0} />
        </div>
      </Block>
      <Block id="benefits" label="Когда нужна услуга" frame="story">
        <div className="studio-spread studio-more">
          <Example service={service} index={1} />
          <div>
            <OrderedItems items={['why', 'when'] as const} id={key => key} orderKey={service.prefix + 'questionOrder'} label="Раздел">
              {(question, _, row) => <div {...row.props}>
                {row.grip}
                <h2><AnimatedField fieldKey={'site.studio.' + question} heading /></h2>
                <p><AnimatedField fieldKey={service.prefix + question} /></p>
              </div>}
            </OrderedItems>
          </div>
        </div>
      </Block>
      <Block id="portfolio" label="Примеры работ" frame="story">
        {showPortfolio && <ServicePortfolio key={service.slug} service={service} items={items} />}
      </Block>
      <Block id="next" label="Следующий вид работ" frame="story">
        <Link className="studio-next" to={next.path}>
          <span className="studio-tag">{textField('site.studio.next')}</span>
          <span>{textField(next.titleKey)}</span><ArrowUpRight strokeWidth={1.4} aria-hidden />
        </Link>
      </Block>
      <Block id="form" label="Форма заявки">
        <DirectionForm form={crmSetting(content, 'design').current} />
      </Block>
    </PageBlocks>
  )
}

export default function DesignStudio() {
  const { service } = useParams()
  const { content } = useSiteSnapshot()
  const selected = studioServices.find(item => item.slug === service)
  if (service && !selected) return <NotFound />
  if (selected) return <ServiceStory service={selected} />
  return (
    <PageBlocks orderKey="site.direction.design.blockOrder" frames={{ studio: nodes => <div className="studio">{nodes}</div> }}>
      <Block id="intro" label="Название студии" frame="studio">
        <div className="studio-showcase">
          <div className="studio-hero">
            <div className="studio-center">
              <p>{textField('site.direction.design.title')}</p>
              <h1>{textField('site.studio.name')} {textField('site.studio.brand')}</h1>
              {blockVisible(content, 'site.direction.design.blockOrder', 'work') &&
                <a className="studio-jump" href="#studio-works" onClick={jumpToSection}>
                  {textField('site.studio.work')} <ArrowDown size={16} strokeWidth={1.6} aria-hidden />
                </a>}
            </div>
          </div>
        </div>
      </Block>
      <Block id="gallery" label="Галерея студии" frame="studio">
        <StudioShowcase />
      </Block>
      <Block id="work" label="Виды работ" frame="studio">
        <WorkIndex />
      </Block>
      <Block id="projects" label="Слайдер проектов" frame="studio">
        <DirectionProjects section="direction-design" />
      </Block>
      <Block id="form" label="Форма заявки">
        <DirectionForm form={crmSetting(content, 'design').current} />
      </Block>
    </PageBlocks>
  )
}
