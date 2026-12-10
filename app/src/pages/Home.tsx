import { textField, contentField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { useSiteValue } from '@/lib/site-fields'
import { useSiteSnapshot, safeLink, textAt, photoAt } from '@/lib/site-cms'
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUpRight, Plus } from 'lucide-react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import EditableText from '@/components/EditableText'
import { EditableImage, Marquee } from '@/components/site/ui'
import { useContent } from '@/lib/content'
import { DIRECTIONS, PROJECTS } from '@/data/content'
import type { StatItem } from '@/data/content'
import './Home.css'

gsap.registerPlugin(ScrollTrigger)

type HeroTile = {
  src: string
  alt: string
  path?: string
  active?: boolean
  muted?: boolean
}

function getHeroTitleLines(text: string): string[] {
  const sourceLines = text.split('.').map((line) => line.trim()).filter(Boolean)
  const words = sourceLines.join(' ').split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['']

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

export default function Home() {
  const field = useSiteValue()
  const HERO_TILES: readonly HeroTile[] = [
    { path: 'home.heroImg1', src: '/projects/may9/1.jpg', alt: field('site.home.victoryAlt'), active: true },
    { src: field('site.home.cityPhoto'), alt: field('site.home.cityAlt') },
    { path: 'home.heroImg2', src: '/projects/ohara/1.jpg', alt: field('site.home.restaurantAlt'), muted: true },
    { path: 'home.heroImg3', src: '/projects/blogers/1.jpg', alt: field('site.home.festivalAlt'), muted: true },
    { src: field('site.home.stelePhoto'), alt: field('site.home.steleAlt') },
    { src: field('site.home.arenaPhoto'), alt: field('site.home.arenaAlt') },
    { src: field('site.home.housingPhoto'), alt: field('site.home.housingAlt') },
  ] as const
  const { t, set, editing, get } = useContent()
  const inline = useInlineEditing()
  const rootRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const projectsRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const [activeDirection, setActiveDirection] = useState(0)

  const stats = get('home.stats') as StatItem[]
  const marqueeWords = get('home.marquee') as string[]
  const partners = get('home.partners') as string[]
  const featuredSlugs = get('home.featured') as string[]
  const featured = featuredSlugs
    .map((slug) => PROJECTS.find((project) => project.slug === slug))
    .filter((project): project is (typeof PROJECTS)[number] => Boolean(project))
  const heroTitle = t('home.title')
  const titleLines = getHeroTitleLines(heroTitle)
  const longestLine = Math.max(1, ...titleLines.map((line) => line.length))
  const desktopBaseSize = [7.2, 6.3, 5.65, 4.9][titleLines.length - 1] ?? 4.9
  const mobileBaseSize = [14, 12.5, 11.2, 9.8][titleLines.length - 1] ?? 9.8
  const heroTypeStyle = {
    '--hero-font-size': `${Math.min(desktopBaseSize, 100 / longestLine)}vw`,
    '--hero-font-size-mobile': `${Math.min(mobileBaseSize, 150 / longestLine)}vw`,
  } as CSSProperties
  const { content: directions, urls } = useSiteSnapshot()
  const direction = DIRECTIONS[activeDirection] ?? DIRECTIONS[0]!
  const directionPhoto = photoAt(directions, `card.${direction.slug}.photo`)

  const [projectFlow, setProjectFlow] = useState(false)
  useLayoutEffect(() => {
    const captions = projectsRef.current?.querySelectorAll<HTMLElement>('.project-copy')
    if (!captions) return
    const measure = () => setProjectFlow(window.innerWidth >= 768 &&
      [...captions].some(el => el.scrollHeight > window.innerHeight - 235))
    const observer = new ResizeObserver(measure)
    captions.forEach(el => observer.observe(el))
    window.addEventListener('resize', measure)
    measure()
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [featured.length, directions])

  useLayoutEffect(() => {
    if (inline.active || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const header = document.querySelector('.site-header--home')
    const setHeaderDark = (dark: boolean) => header?.classList.toggle('is-dark', dark)
    const media = gsap.matchMedia()
    const context = gsap.context(() => {
      const setupHero = (mobile: boolean) => {
        const hero = heroRef.current
        if (!hero || hero.classList.contains('hero-scene--long')) return
        const tiles = gsap.utils.toArray<HTMLElement>('.hero-tile', hero)
        const active = hero.querySelector<HTMLElement>('.hero-tile--active')
        const stackWidth = () => mobile ? window.innerWidth * 0.8 : Math.min(window.innerWidth * 0.36, 520)
        const stackHeight = () => mobile ? window.innerHeight * 0.44 : Math.min(window.innerHeight * 0.38, 370)
        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: () => `+=${mobile ? 1350 : 2200}`,
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => setHeaderDark(self.progress > 0.55),
          },
        })

        timeline
          .to('.hero-meta', { opacity: 0, duration: 0.16 }, 0)
          .to('.hero-copy__line', {
            xPercent: (index) => index % 2 === 0 ? -135 : 135,
            opacity: 0,
            duration: 0.28,
            ease: 'power2.inOut',
          }, 0)

        tiles.forEach((tile, index) => {
          timeline.to(tile, {
            left: '50%',
            top: '50%',
            xPercent: -50,
            yPercent: -50,
            width: stackWidth,
            height: stackHeight,
            rotation: mobile ? (index - 3) * 1.5 : (index - 3) * 2.2,
            duration: 0.44,
            ease: 'power3.inOut',
          }, 0.03 + index * 0.015)
        })

        timeline
          .to('.hero-copy', { opacity: 0, duration: 0.16 }, 0.48)
          .to(tiles.filter((tile) => tile !== active), { opacity: 0, scale: 0.88, duration: 0.18 }, 0.5)
          .to(active, {
            width: '100vw',
            height: '100svh',
            rotation: 0,
            duration: 0.38,
            ease: 'power2.inOut',
          }, 0.54)
          .to('.hero-scroll-note', { opacity: 0, duration: 0.15 }, 0.46)
          .to('.hero-bottom', { opacity: 0, duration: 0.15 }, 0.5)
          .to('.hero-tile__tag', { opacity: 0, duration: 0.15 }, 0.5)
      }

      const setupProjects = () => {
        const section = projectsRef.current
        const track = trackRef.current
        if (!section || !track || featured.length < 2) return
        const distance = () => Math.max(0, track.scrollWidth - section.clientWidth)
        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        })
        timeline
          .to(track, { x: () => -distance(), ease: 'none', duration: 1 }, 0)
          .fromTo(progressRef.current, { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: 1 }, 0)
      }

      media.add('(min-width: 768px)', () => {
        setupHero(false)
        if (!projectFlow) setupProjects()
      })
      media.add('(max-width: 767px)', () => setupHero(true))

      const headerThemes = [
        ['.about-scene', true],
        ['.directions-scene', false],
        ['.projects-scene', true],
        ['.team-scene', true],
        ['.final-scene', true],
      ] as const
      headerThemes.forEach(([selector, dark]) => {
        ScrollTrigger.create({
          trigger: selector,
          start: 'top 72px',
          end: 'bottom 72px',
          onEnter: () => setHeaderDark(dark),
          onEnterBack: () => setHeaderDark(dark),
        })
      })

      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
        gsap.fromTo(element, { y: 90, opacity: 0 }, {
          y: 0,
          opacity: 1,
          ease: 'none',
          scrollTrigger: { trigger: element, start: 'top 92%', end: 'top 48%', scrub: 0.8 },
        })
      })

      gsap.utils.toArray<HTMLElement>('[data-team-photo]').forEach((photo, index) => {
        gsap.fromTo(photo, { y: 170 + index * 45, rotation: index === 1 ? 14 : -14 }, {
          y: 0,
          rotation: index === 1 ? 5 : -5,
          ease: 'none',
          scrollTrigger: { trigger: '.team-scene', start: 'top 85%', end: 'bottom 35%', scrub: 1 },
        })
      })

      gsap.utils.toArray<HTMLElement>('.final-line').forEach((line, index) => {
        gsap.fromTo(line, { xPercent: index === 1 ? 18 : -18 }, {
          xPercent: 0,
          ease: 'none',
          scrollTrigger: { trigger: '.final-scene', start: 'top 85%', end: 'center 45%', scrub: 1 },
        })
      })
    }, rootRef)

    const refresh = window.setTimeout(() => ScrollTrigger.refresh(), 250)
    return () => {
      window.clearTimeout(refresh)
      media.revert()
      context.revert()
      header?.classList.remove('is-dark')
    }
  }, [featured.length, editing, heroTitle, directions, projectFlow, inline.active])

  return (
    <div ref={rootRef} className="home-page">
      <section ref={heroRef} className={`hero-scene${heroTitle.length > 110 ? ' hero-scene--long' : ''}`} aria-label={field('site.home.heroLabel')}>
        <div className="hero-meta hero-meta--left">{textField('site.home.design')}<br />{textField('site.home.production')}<br />{textField('site.home.installation')}</div>
        <div className="hero-meta hero-meta--right">{textField('site.home.startProject')}{' '}<ArrowUpRight /></div>

        <h1 className="hero-copy" style={heroTypeStyle}>
          {editing || inline.active ? (
            <EditableText path={'home.title'}
              as="span"
              value={heroTitle}
              onChange={(value) => set('home.title', value)}
              editing={editing}
              className="block text-center"
            />
          ) : (
            titleLines.map((line, index) => (
              <span key={`${line}-${index}`} className="hero-copy__line">{line}</span>
            ))
          )}
        </h1>

        <div className="hero-media">
          {HERO_TILES.map((tile, index) => (
            <div
              key={`${tile.src}-${index}`}
              className={`hero-tile hero-tile--${index + 1} ${tile.active ? 'hero-tile--active' : ''} ${tile.muted ? 'hero-tile--muted' : ''}`}
              style={{ '--rotation': `${index % 2 === 0 ? -2 + index * 0.35 : 2 - index * 0.2}deg` } as CSSProperties}
            >
              {tile.path ? (
                <EditableImage path={tile.path} src={t(tile.path)} alt={tile.alt} className="h-full w-full" />
              ) : (
                <SitePhoto data-photo-cursor src={tile.src} alt={tile.alt} className="h-full w-full object-cover" />
              )}
              {index === 0 && <span className="hero-tile__tag">{textField('site.home.locationTag')}</span>}
              {index === 2 && (
                <span className="hero-tile__tags"><i>{textField('site.home.print')}</i><i>{textField('site.home.design')}</i><i>{textField('site.home.installation')}</i></span>
              )}
            </div>
          ))}
        </div>

        <div className="hero-bottom hero-bottom--left">{textField('site.home.latitude')}<br />{textField('site.home.longitude')}</div>
        <div className="hero-bottom hero-bottom--center">{textField('site.home.experience')}<br />{textField('site.home.years')}</div>
        <div className="hero-bottom hero-bottom--right hero-scroll-note">{textField('site.home.scroll')}<br />{textField('site.home.timecode')}</div>
        <ArrowDown className="hero-arrow" strokeWidth={1.4} />
      </section>

      <section className="about-scene">
        <div className="scene-kicker" data-reveal>{textField('site.home.aboutKicker')}</div>
        <p className="about-statement" data-reveal>{textField('site.home.statement')}</p>
        <div className="about-description" data-reveal>
          <EditableText path={'home.subtitle'}
            as="p"
            value={t('home.subtitle')}
            onChange={(value) => set('home.subtitle', value)}
            editing={editing}
            multiline
          />
          <Link to="/company" className="text-link">{textField('site.home.aboutLink')}{' '}<ArrowUpRight /></Link>
        </div>
        <div className="stats-row" data-reveal>
          {stats.map((stat, index) => (
            <div key={index} className="stat-cell">
              <strong><EditableText path={`home.stats.${index}.value`} as="span" value={stat.value} onChange={(value) => set(`home.stats.${index}.value`, value)} editing={editing} /></strong>
              <EditableText path={`home.stats.${index}.label`} as="span" value={stat.label} onChange={(value) => set(`home.stats.${index}.label`, value)} editing={editing} multiline />
            </div>
          ))}
        </div>
      </section>

      <section className="directions-scene">
        <div className="scene-kicker" data-reveal>{textField('site.home.directionsKicker')}</div>
        <div className="directions-layout">
          <div className="directions-list">
            {DIRECTIONS.map((item, index) => (
              <Link
                key={item.slug}
                to={safeLink(textAt(directions, `card.${item.slug}.link`, ''), `/directions/${item.slug}`)}
                className={`direction-row ${activeDirection === index ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveDirection(index)}
                onFocus={() => setActiveDirection(index)}
                data-reveal
              >
                <span>{textField(`card.${item.slug}.title`, item.menu)}<sup>{String(index + 1).padStart(2, '0')}</sup></span>
                <ArrowUpRight />
              </Link>
            ))}
            <div className="direction-row-end" data-reveal aria-hidden="true" />
          </div>
          <div className="direction-preview" aria-hidden={inline.active ? undefined : true}>
            <SitePhoto fieldKey={`card.${direction.slug}.photo`} key={direction.slug} data-photo-cursor src={(directionPhoto?.object && urls[directionPhoto.object]) || direction.image} alt={directionPhoto?.alt ?? ''}
              style={{ objectPosition: directionPhoto ? `${directionPhoto.x}% ${directionPhoto.y}%` : undefined }} />
            <span>{String(activeDirection + 1).padStart(2, '0')} / {String(DIRECTIONS.length).padStart(2, '0')}</span>
          </div>
        </div>
      </section>

      <section ref={projectsRef} className={projectFlow ? 'projects-scene projects-scene--flow' : 'projects-scene'}>
        <div className="projects-head">
          <span>{textField('site.home.projectsKicker')}</span>
          <Link to="/projects">{textField('site.home.allProjects')}{' '}<ArrowUpRight /></Link>
        </div>
        <div ref={trackRef} className="projects-track">
          {featured.map((project, index) => {
            const projectIndex = PROJECTS.indexOf(project)
            return (
              <article key={project.slug} className="project-panel">
                <div className="project-copy">
                  <span className="project-index">{String(index + 1).padStart(2, '0')} / {String(featured.length).padStart(2, '0')}</span>
                  <EditableText path={`projects.items.${projectIndex}.category`}
                    as="p"
                    value={t(`projects.items.${projectIndex}.category`) || project.category}
                    onChange={(value) => set(`projects.items.${projectIndex}.category`, value)}
                    editing={editing}
                    className="project-category"
                  />
                  <EditableText path={`projects.items.${projectIndex}.title`}
                    as="h2"
                    value={t(`projects.items.${projectIndex}.title`) || project.title}
                    onChange={(value) => set(`projects.items.${projectIndex}.title`, value)}
                    editing={editing}
                  />
                  <EditableText path={`projects.items.${projectIndex}.client`}
                    as="p"
                    value={t(`projects.items.${projectIndex}.client`) || project.client}
                    onChange={(value) => set(`projects.items.${projectIndex}.client`, value)}
                    editing={editing}
                    className="project-client"
                  />
                  <Link to={`/projects/${project.slug}`} className="project-link">{textField('site.home.projectLink')}{' '}<ArrowUpRight /></Link>
                </div>
                <Link to={`/projects/${project.slug}`} className="project-visual" tabIndex={editing ? -1 : undefined} onClick={(event) => editing && event.preventDefault()}>
                  <EditableImage
                    path={`projects.items.${projectIndex}.cover`}
                    src={t(`projects.items.${projectIndex}.cover`) || project.cover}
                    alt={project.title}
                    className="h-full w-full"
                  />
                  <span className="project-plus"><Plus /></span>
                </Link>
              </article>
            )
          })}
        </div>
        <div className="projects-progress"><div ref={progressRef} /></div>
      </section>

      <section className="team-scene">
        <div className="team-copy" data-reveal>
          <div className="scene-kicker">{textField('site.home.teamKicker')}</div>
          <h2>{textField('site.home.teamLine1')}<br />{textField('site.home.teamLine2')}<br />{textField('site.home.teamLine3')}</h2>
          <p>{textField('site.home.teamIntro')}</p>
          <Link to="/production" className="text-link">{textField('site.home.production')}{' '}<ArrowUpRight /></Link>
        </div>
        <div className="team-photos" aria-hidden={inline.active ? undefined : true}>
          {[field('site.home.teamPhoto1'), field('site.home.teamPhoto2'), field('site.home.teamPhoto3')].map((image, index) => (
            <SitePhoto key={image} data-photo-cursor src={image} alt="" data-team-photo className={`team-photo team-photo--${index + 1}`} loading="lazy" />
          ))}
        </div>
      </section>

      <div className="partners-strip">
        <Marquee words={partners} dark />
      </div>

      <section className="final-scene">
        <div className="scene-kicker">{textField('site.home.finalKicker')}</div>
        <div className="final-title">
          <span className="final-line">{textField('site.home.finalLine1')}</span>
          <span className="final-line">{textField('site.home.finalLine2')}</span>
          <span className="final-line">{textField('site.home.finalLine3')}</span>
        </div>
        <p>{marqueeWords.slice(0, 4).map((word,i) => <span key={i}>{i > 0 && ' · '}{contentField(`home.marquee.${i}`, word)}</span>)}</p>
        <Link to="/contacts" className="final-cta">
          <EditableText path={'home.cta'} as="span" value={t('home.cta')} onChange={(value) => set('home.cta', value)} editing={editing} />
          <ArrowUpRight />
        </Link>
      </section>
    </div>
  )
}
