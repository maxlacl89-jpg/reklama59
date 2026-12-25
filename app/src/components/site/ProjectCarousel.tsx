import { useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { motion, useInView, useScroll, useTransform } from 'framer-motion'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { placementVideo, useSiteValue } from '@/lib/site-fields'
import { useSiteSnapshot } from '@/lib/site-cms'
import { isDirectionSlider, sliderHeights, sliderHeightStyle, type ProjectSlide, type SliderSource } from '@/lib/project-slider'
import { ProjectSliderEditor } from './ProjectSliderEditor'
import { useInlineEditing } from './InlineField'
import { SitePhoto } from './SitePhoto'
import { StudioVideo } from './StudioVideo'
import { AnimatedField } from './WordReveal'
import './ProjectCarousel.css'

export function CompanyPhoto({ className = '', ...photo }: ComponentProps<typeof SitePhoto>) {
  const frame = useRef<HTMLDivElement>(null)
  const { active } = useInlineEditing()
  const visible = useInView(frame, { once: true, margin: '0px 0px -3% 0px' })
  const { scrollYProgress } = useScroll({
    target: frame, offset: ['start end', 'end start'], trackContentSize: true,
  })
  const transform = useTransform(scrollYProgress, progress => {
    const height = frame.current?.clientHeight ?? 0
    const viewport = window.innerHeight
    // Allow for the part of the 20% travel visible when a short frame is fully on screen.
    const scale = Math.max(1.05, 1.01 + 0.2 * (viewport - height) / (viewport + height))
    return `translate3d(0, ${(progress - 0.5) * 20}%, 0) scale(${scale})`
  })

  return (
    <div ref={frame} className={`company-photo ${className}`} data-visible={visible || active}>
      <motion.div className="company-photo-layer" style={{ transform }}>
        <SitePhoto key={photo.src} {...photo} />
      </motion.div>
    </div>
  )
}

type Slide = ProjectSlide & {
  link: string
  details?: ReactNode
}

const number = (n: number) => String(n).padStart(2, '0')

type CarouselProps = {
  slider: Exclude<SliderSource, 'home'>
  slides: Slide[]
  label: string
}

export function ProjectCarousel({ slider, slides, label }: CarouselProps) {
  const { active } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const [picked, select] = useState('')
  const index = Math.max(0, slides.findIndex(item => item.project.slug === picked))
  const slide = slides[index]
  if (!slide && !active) return null

  function move(step: number) {
    select(slides[(index + step + slides.length) % slides.length].project.slug)
  }

  const id = slider === 'company' ? 'company-portfolio' : isDirectionSlider(slider) ? 'direction-portfolio' : 'studio-portfolio'
  const style = sliderHeightStyle(sliderHeights(slider, content))
  return <div id={id} data-project-slider style={style}>
    {active && <ProjectSliderEditor slider={slider} items={slides} current={slide?.project.slug ?? ''} select={select} />}
    {slide && <CarouselView slide={slide} index={index} total={slides.length} label={label} move={move} />}
  </div>
}

type ViewProps = {
  slide: Slide
  index: number
  total: number
  label: string
  move: (step: number) => void
}

function CarouselView({ slide, index, total, label, move }: ViewProps) {
  const field = useSiteValue()
  const { active } = useInlineEditing()
  const touch = useRef<{ x: number; y: number } | null>(null)
  const multiple = total > 1
  const title = field(slide.titleKey)
  const src = field(slide.photoKey)
  const { content } = useSiteSnapshot()
  const video = placementVideo(content, slide.photoKey, slide.videoKey)
  const caption = <AnimatedField fieldKey={slide.titleKey} fallback={title} heading />

  return <section aria-label={label} aria-roledescription="Карусель" className="project-carousel"
    onKeyDown={event => {
      if (!multiple || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        move(event.key === 'ArrowLeft' ? -1 : 1)
      }
    }}>
    <div className="company-gallery"
      onTouchStart={({ touches }) => {
        touch.current = multiple && !active && touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null
      }}
      onTouchCancel={() => { touch.current = null }}
      onTouchEnd={({ changedTouches }) => {
        if (!touch.current) return
        const dx = changedTouches[0].clientX - touch.current.x
        const dy = changedTouches[0].clientY - touch.current.y
        touch.current = null
        if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.5)) move(dx < 0 ? 1 : -1)
      }}>
      <CompanyPhoto src={src} fieldKey={active ? slide.photoKey : undefined}
        alt={title} aria-hidden={video && !active ? true : undefined} fetchPriority="high" />
      {video && <StudioVideo key={slide.videoKey} video={video} />}
      {slide.link && !active && <Link className="carousel-hit" to={slide.link} tabIndex={-1} aria-hidden="true" />}
      <div className="company-controls">
        <div aria-live="polite" aria-atomic="true">
          {multiple && <small key={slide.project.slug}>{number(index + 1)} / {number(total)}</small>}
          {slide.link && !active
            ? <Link to={slide.link} className="carousel-title"><span key={slide.titleKey}>{caption}</span><ArrowUpRight aria-hidden /></Link>
            : <span key={slide.titleKey} className="carousel-title">{caption}</span>}
        </div>
        {multiple && <>
          <button type="button" onClick={() => move(-1)} aria-label="Предыдущая работа"><ArrowLeft /></button>
          <button type="button" onClick={() => move(1)} aria-label="Следующая работа"><ArrowRight /></button>
        </>}
      </div>
    </div>
    {slide.details && <div className="carousel-details" key={slide.project.slug}>{slide.details}</div>}
  </section>
}
