import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { useReducedMotion } from 'framer-motion'
import { ArrowDown } from 'lucide-react'
import { gsap } from 'gsap'
import { animateHero, tileStyle } from './homeHeroMotion'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { EditableImage } from '@/components/site/ui'
import EditableText from '@/components/EditableText'
import { useContent } from '@/lib/content'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { PROJECTS } from '@/data/content'
import './HomeHero.css'

function getHeroTitleLines(text: string): string[] {
  const sourceLines = text.split('.').map((line) => line.trim()).filter(Boolean)
  const words = sourceLines.join(' ').split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['']
  if (sourceLines.length === 4) return sourceLines
  if (words.length === 4) return words

  if (words.length > 40) return [words.join(' ')]
  const totalLength = words.join(' ').length
  const automaticCount = totalLength > 70 ? 4 : totalLength > 42 ? 3 : totalLength > 18 ? 2 : 1
  const lineCount = Math.min(words.length, 4, Math.max(sourceLines.length, automaticCount))
  if (lineCount === 1) return [words.join(' ')]

  const target = totalLength / lineCount
  const costs = Array.from({ length: lineCount + 1 }, () => Array<number>(words.length + 1).fill(Infinity))
  const cuts = Array.from({ length: lineCount + 1 }, () => Array<number>(words.length + 1).fill(0))
  costs[0]![0] = 0

  for (let count = 1; count <= lineCount; count += 1) {
    for (let end = 1; end <= words.length; end += 1) {
      for (let start = count - 1; start < end; start += 1) {
        const lineLength = words.slice(start, end).join(' ').length
        const cost = costs[count - 1]![start]! + (lineLength - target) ** 2
        if (cost < costs[count]![end]!) {
          costs[count]![end] = cost
          cuts[count]![end] = start
        }
      }
    }
  }

  const lines: string[] = []
  let end = words.length
  for (let count = lineCount; count > 0; count -= 1) {
    const start = cuts[count]![end]!
    lines.unshift(words.slice(start, end).join(' '))
    end = start
  }
  return lines
}

const cards = [
  { slug: 'may9', key: 'home.heroImg1', alt: 'victoryAlt' },
  { slug: 'permperiod', key: 'site.home.cityPhoto', alt: 'cityAlt' },
  { slug: 'ohara', key: 'home.heroImg2', alt: 'restaurantAlt' },
  { slug: 'blogers', key: 'home.heroImg3', alt: 'festivalAlt' },
  { slug: 'sibur', key: 'site.home.stelePhoto', alt: 'steleAlt' },
  { slug: 'krasnaya', key: 'site.home.arenaPhoto', alt: 'arenaAlt' },
  { slug: 'domschastya', key: 'site.home.housingPhoto', alt: 'housingAlt' },
  { slug: 'goodlife', key: 'site.home.detailPhoto', alt: 'detailAlt' },
].map(card => ({ ...card, projectIndex: PROJECTS.findIndex(p => p.slug === card.slug) }))

// Keep the clock local to this label instead of rendering the whole collage on every frame.
function Timecode({ running }: { running: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node || !running) return
    const start = performance.now()
    const pair = (n: number) => String(Math.floor(n) % 60).padStart(2, '0')
    const timer = window.setInterval(() => {
      const t = (performance.now() - start) / 1000
      node.textContent = `[ ${pair(t / 3600)}:${pair(t / 60)}:${pair(t)}:${pair(t * 25 % 25)} ]`
    }, 80)
    return () => window.clearInterval(timer)
  }, [running])
  return <span aria-hidden="true" ref={ref}>[ 00:00:00:00 ]</span>
}

export default function HomeHero() {
  const { t, set, editing } = useContent()
  const field = useSiteValue()
  const inline = useInlineEditing()
  const editable = editing || inline.active
  const reduce = useReducedMotion()
  const hero = useRef<HTMLElement>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [preview, setPreview] = useState(1)
  const [gathering, setGathering] = useState(false)
  const title = t('home.title')
  const lines = getHeroTitleLines(title)
  const positions = lines.length === 4 ? ['top', 'left', 'right', 'bottom'] :
    lines.length === 3 ? ['left', 'right', 'bottom'] : ['top', 'bottom']
  const longest = Math.max(1, ...lines.map(line => line.length))
  const sideLength = Math.max(1, ...lines.map((line, i) => ['left', 'right'].includes(positions[i]) ? line.length : 0))
  const long = title.length > 110 || longest > 27
  const quiet = editable || reduce || long
  const images = cards.map(card => ({
    ...card,
    src: card.key.startsWith('home.') ? t(card.key) : field(card.key),
    client: t(`projects.items.${card.projectIndex}.client`),
    name: t(`projects.items.${card.projectIndex}.title`) || field('site.home.' + card.alt),
  }))
  const focus = images[hovered ?? preview]

  useLayoutEffect(() => {
    const node = hero.current
    if (!node || quiet) return
    const media = gsap.matchMedia(node)
    const ctx = gsap.context(() => {
      media.add({ mobile: '(max-width: 767px) and (max-aspect-ratio: 7/10)', all: 'all' }, context =>
        animateHero(node, !!context.conditions?.mobile, setGathering))
    }, node)
    return () => { media.revert(); ctx.revert() }
  }, [quiet, title])

  useEffect(() => {
    if (quiet || gathering || hovered !== null) return
    const timer = window.setInterval(() => setPreview(i => (i + 1) % cards.length), 2400)
    return () => window.clearInterval(timer)
  }, [quiet, gathering, hovered])

  const style = {
    '--hero-size': Math.min(4.75, 74 / longest, 32 / sideLength) + 'vw',
    '--hero-mobile-size': Math.min(9.4, ...lines.map((line, i) =>
      positions[i] === 'bottom' ? 9.4 : 66 / Math.max(1, line.length))) + 'vw',
    '--bottom-size': Math.min(9.4, 83 / Math.max(1, lines.at(-1)?.length ?? 0)) + 'vw',
  } as CSSProperties

  return (
    <section ref={hero} className={`hero-scene${long ? ' hero-scene--long' : ''}`}
      data-gathering={!quiet && gathering} data-editable={editable} aria-label={field('site.home.heroLabel')}>
      <h1 className="hero-copy" style={style} aria-label={editable ? undefined : title}>
        {editable ? (
          <EditableText path="home.title" as="span" value={title} onChange={value => set('home.title', value)}
            editing={editing} className="block text-center" />
        ) : <>
          {lines.map((line, i) => (
            <span className={'hero-copy__line hero-copy__line--' + positions[i]} key={i} aria-hidden="true">
              <span className="hero-copy__rise" style={{ animationDelay: .24 + i * .095 + 's' }}>{line}</span>
            </span>
          ))}
          {!long && <span className="hero-window" aria-hidden="true">
            <img key={focus.slug} src={focus.src.split('#cms=')[0]} alt="" />
          </span>}
        </>}
      </h1>
      <div className="hero-media">
        {images.map(({ src, slug, name, key, alt }, i) => {
          const path = key.startsWith('home.')
          const photo = (
            <div className="hero-drift">
              <div className="hero-frame">
                {editing && path ? <EditableImage path={key} src={src} className="h-full w-full" /> : (
                  <SitePhoto fieldKey={path ? contentKey(key) : key} src={src} alt={field('site.home.' + alt)}
                    fetchPriority={i < 2 ? 'high' : 'auto'} draggable={false} />
                )}
                {i === 0 && <span className="hero-tile__badge">{textField('site.home.locationTag')}</span>}
                {i === 2 && <span className="hero-tile__tags">
                  <i>{textField('site.home.print')}</i><i>{textField('site.home.design')}</i><i>{textField('site.home.installation')}</i>
                </span>}
              </div>
              {!editable && <span className="hero-tile__caption">{name}</span>}
            </div>
          )
          const props = {
            className: 'hero-tile hero-tile--' + (i + 1),
            style: tileStyle(i),
          }
          return editable ? <div {...props} key={key}>{photo}</div> : (
            <Link {...props} key={key} aria-label={name} to={'/projects/' + slug}
              tabIndex={gathering && i !== 0 ? -1 : undefined}
              onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(i)} onBlur={() => setHovered(null)}>
              {photo}
            </Link>
          )
        })}
      </div>
      <div className="hero-bottom">
        <div>{textField('site.home.latitude')}<br />{textField('site.home.longitude')}</div>
        <div>{textField('site.home.experience')}<br />{textField('site.home.years')}</div>
        <div className="hero-time">
          <span>{hovered !== null && !gathering && !editable ? (focus.client || focus.name) : <>{textField('site.home.scroll')} <ArrowDown size={12} /></>}</span>
          {quiet ? textField('site.home.timecode') : <Timecode running={!gathering} />}
        </div>
      </div>
    </section>
  )
}
