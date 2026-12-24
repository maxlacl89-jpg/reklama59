import { OrderedItems } from '@/components/site/OrderedItems'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { useReducedMotion } from 'framer-motion'
import { ArrowDown } from 'lucide-react'
import { gsap } from 'gsap'
import { animateHero, tileStyle } from './homeHeroMotion'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { StudioVideo } from '@/components/site/StudioVideo'
import { EditableImage } from '@/components/site/ui'
import EditableText from '@/components/EditableText'
import { useContent } from '@/lib/content'
import { useSiteSnapshot } from '@/lib/site-cms'
import { projectPrefix, projectState, visibleProjects } from '@/lib/project-catalog'
import { projectPreviewVideo } from '@/lib/studio-gallery'
import { contentKey, fields, heroCards, heroOrder, orderedHero, heroPlacement, placementVideo, useSiteValue } from '@/lib/site-fields'
import { useTextStyle } from '@/lib/typography'
import { formattedText } from '@/components/site/FormattedText'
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

// Keep the clock local to this label instead of rendering the whole collage on every frame.
function Timecode({ running }: { running: boolean }) {
  const { style, runs } = useTextStyle('site.home.timecode')
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node || !running) return
    const startedAt = performance.now()
    const pair = (n: number) => String(Math.floor(n) % 60).padStart(2, '0')
    const timer = window.setInterval(() => {
      const t = (performance.now() - startedAt) / 1000
      const text = `[ ${pair(t / 3600)}:${pair(t / 60)}:${pair(t)}:${pair(t * 25 % 25)} ]`
      let start = 0
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
      for (let part = walker.nextNode(); part; part = walker.nextNode()) {
        const end = start + (part.textContent?.length ?? 0)
        part.textContent = text.slice(start, end)
        start = end
      }
    }, 80)
    return () => window.clearInterval(timer)
  }, [running])
  return <span aria-hidden="true" style={style} ref={ref}>{formattedText('[ 00:00:00:00 ]', runs)}</span>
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
  const [covered, setCovered] = useState(false)
  const mirror = useRef<HTMLCanvasElement>(null)
  const title = t('home.title')
  const { style: titleStyle, runs, raw } = useTextStyle(contentKey('home.title'))
  const linkedTitle = runs.some(run => run.format.href)
  const lines = getHeroTitleLines(title)
  // The layout balances words and removes the dots separating the source lines.
  const words = title.matchAll(/[^.\s]+/g)
  const rendered = lines.map(line => !runs.length ? line : line.split(/(\s+)/).map((part, i) =>
    i % 2 ? part : formattedText(part, runs, words.next().value?.index ?? 0, '--copy-fit')))
  const positions = lines.length === 4 ? ['top', 'left', 'right', 'bottom'] :
    lines.length === 3 ? ['left', 'right', 'bottom'] : ['top', 'bottom']
  const longest = Math.max(1, ...lines.map(line => line.length))
  const sideLength = Math.max(1, ...lines.map((line, i) => ['left', 'right'].includes(positions[i]) ? line.length : 0))
  const long = title.length > 110 || longest > 27
  const quiet = editable || reduce || long
  const { content } = useSiteSnapshot()
  const cards = orderedHero(content)
  const replacements = visibleProjects(content)
  const images = cards.map((card, index) => {
    const { project, photoKey, hoverKey } = heroPlacement(card, content)
    if (projectState(content, project.slug) !== 'visible') {
      // Preserve the eight positions required by the collage animation.
      const other = replacements.find(p => p.slug === card.slug) ?? replacements[index % replacements.length]
      const prefix = other && projectPrefix(other.slug)
      return {
        ...card, hoverKey: 'site.home.hover.fallback.' + (other?.slug ?? card.slug), photoKey,
        slug: other?.slug ?? '', video: projectPreviewVideo(content, other),
        src: other ? field(prefix + 'cover') : '/brand/company-workshop.png',
        client: other ? field(prefix + 'client') : '', name: other ? field(prefix + 'title') : 'Все проекты',
      }
    }
    const source = projectPrefix(project.slug)
    return {
      ...card, hoverKey, photoKey, slug: project.slug,
      video: placementVideo(content, photoKey),
      src: card.key.startsWith('home.') ? t(card.key) : field(photoKey),
      client: field(source + 'client', project.client),
      name: field(source + 'title', project.title) || field('site.home.' + card.alt),
    }
  })
  const focus = images[hovered ?? preview]
  const formatted = Boolean(runs.length || titleStyle?.fontSize || titleStyle?.fontFamily || titleStyle?.fontWeight || titleStyle?.fontStyle || titleStyle?.letterSpacing)

  // Measure the actual typeface before the collage moves. Keep both side words clear of the photos.
  useLayoutEffect(() => {
    const node = hero.current?.querySelector<HTMLElement>('.hero-copy')
    if (!node || editable || long || !formatted) return
    const words = Array.from(node.querySelectorAll<HTMLElement>('.hero-copy__line'))
    const mobile = window.matchMedia('(max-width: 767px) and (max-aspect-ratio: 7/10)')
    const fit = () => {
      node.style.removeProperty('--copy-fit')
      const ratios = words.map(word => {
        const side = word.matches('.hero-copy__line--left,.hero-copy__line--right')
        const available = mobile.matches ? (side ? .58 : .8) : (side ? .245 : .57)
        return node.clientWidth * available / Math.max(1, word.offsetWidth)
      })
      node.style.setProperty('--copy-fit', String(Math.min(1, ...ratios)))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(node)
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      node.style.removeProperty('--copy-fit')
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [editable, long, title, formatted, raw])

  useLayoutEffect(() => {
    const node = hero.current
    if (!node || quiet) return
    const media = gsap.matchMedia(node)
    const ctx = gsap.context(() => {
      media.add({ mobile: '(max-width: 767px) and (max-aspect-ratio: 7/10)', all: 'all' }, context =>
        animateHero(node, !!context.conditions?.mobile, setGathering, setCovered))
    }, node)
    return () => { media.revert(); ctx.revert() }
  }, [quiet, title])

  useEffect(() => {
    if (quiet || gathering || hovered !== null) return
    const timer = window.setInterval(() => setPreview(i => (i + 1) % heroCards.length), 2400)
    return () => window.clearInterval(timer)
  }, [quiet, gathering, hovered])

  function heroSize(base: number, limit: number) {
    const size = String(titleStyle?.fontSize)
    const factor = size.endsWith('%') ? parseFloat(size) / 100 : 1
    const requested = size.endsWith('px') ? `min(${size}, ${limit}vw)` : Math.min(base * factor, limit) + 'vw'
    return formatted ? `calc(${requested} * var(--copy-fit, 1))` : requested
  }
  const style = {
    ...(!editable && titleStyle),
    fontSize: !editable && long ? titleStyle?.fontSize : undefined,
    lineHeight: !editable && typeof titleStyle?.lineHeight === 'number' ? titleStyle.lineHeight : undefined,
    '--hero-size': heroSize(4.75, Math.min(74 / longest, 32 / sideLength)),
    '--hero-mobile-size': heroSize(9.4, Math.min(...lines.map((line, i) =>
      positions[i] === 'bottom' ? 100 : 66 / Math.max(1, line.length)))),
    '--bottom-size': heroSize(9.4, 83 / Math.max(1, lines.at(-1)?.length ?? 0)),
  } as CSSProperties

  return (
    <section ref={hero} className={`hero-scene${long ? ' hero-scene--long' : ''}`}
      data-gathering={!quiet && gathering} data-editable={editable} aria-label={field('site.home.heroLabel')}>
      <h1 className="hero-copy" style={style} data-aligned={titleStyle?.textAlign} aria-label={editable || linkedTitle ? undefined : title}>
        {editable ? (
          <EditableText path="home.title" as="span" value={title} onChange={value => set('home.title', value)}
            editing={editing} className="block text-center" />
        ) : <>
          {rendered.map((line, i) => (
            <span className={'hero-copy__line hero-copy__line--' + positions[i]} key={i} aria-hidden={linkedTitle ? undefined : true}>
              <span className="hero-copy__rise" style={{ animationDelay: .24 + i * .095 + 's' }}>{line}</span>
            </span>
          ))}
          {!long && <span className="hero-window" aria-hidden="true">
            <img key={focus.key} src={focus.src.split('#cms=')[0]} alt="" />
            {focus.video?.motion ? <StudioVideo video={focus.video} /> : focus.video && !reduce && <canvas key={focus.key + '-mirror'} ref={mirror}
              style={{ objectPosition: focus.video.x + '% ' + focus.video.y + '%' }} />}
          </span>}
        </>}
      </h1>
      <div className="hero-media">
        <OrderedItems items={images} id={(_, i) => cards[i].slug} orderKey={heroOrder} label="Кадр" resolved>
          {({ src, slug, name, key, alt, hoverKey, photoKey, video }, i, row) => {
            const path = key.startsWith('home.')
            const photo = (
              <div className="hero-drift">
                <div className="hero-frame">
                  {editing && path ? <EditableImage path={key} src={src} className="h-full w-full" /> : (
                    <SitePhoto fieldKey={photoKey} src={src} alt={slug === cards[i].slug ? field('site.home.' + alt) : name}
                      fetchPriority={i < 2 ? 'high' : 'auto'} draggable={false} />
                  )}
                  {video && <StudioVideo video={video} paused={covered && i !== 0}
                    mirror={focus.key === key && !quiet && !covered ? mirror : undefined} />}
                  {i === 0 && <span className="hero-tile__badge">{textField('site.home.locationTag')}</span>}
                  {i === 2 && <span className="hero-tile__tags">
                    <i>{textField('site.home.print')}</i><i>{textField('site.home.design')}</i><i>{textField('site.home.installation')}</i>
                  </span>}
                </div>
                {!editable && <span className="hero-tile__caption">{textField(hoverKey + '.title', name)}</span>}
              </div>
            )
            const props = {
              className: 'hero-tile hero-tile--' + (i + 1),
              style: tileStyle(i),
            }
            return editable ? <div {...props} {...row.props} key={key}>{photo}{row.grip}</div> : (
              <Link {...props} key={key} aria-label={name} to={slug ? '/projects/' + slug : '/projects'}
                tabIndex={gathering && i !== 0 ? -1 : undefined}
                onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(i)} onBlur={() => setHovered(null)}>
                {photo}
              </Link>
            )
          }}
        </OrderedItems>
      </div>
      <div className="hero-bottom">
        <div>{textField('site.home.latitude')}<br />{textField('site.home.longitude')}</div>
        <div>{textField('site.home.experience')}<br />{textField('site.home.years')}</div>
        <div className="hero-time">
          <span>{hovered !== null && !gathering && !editable ? textField(focus.hoverKey + '.client', focus.client || focus.name) : <>{textField('site.home.scroll')} <ArrowDown size={12} /></>}</span>
          {quiet || field('site.home.timecode') !== fields['site.home.timecode'].value
            ? textField('site.home.timecode') : <Timecode running={!gathering} />}
        </div>
      </div>
    </section>
  )
}
