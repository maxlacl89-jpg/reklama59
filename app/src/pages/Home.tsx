import { textField, contentField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { RollingFact } from '@/components/site/RollingFact'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { legacyEditor, useSiteSnapshot, safeLink, textAt, photoAt } from '@/lib/site-cms'
import { useLayoutEffect, useRef, useState } from 'react'
import HomeHero from './HomeHero'
import { Link } from 'react-router'
import { ArrowUpRight, Plus } from 'lucide-react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import EditableText from '@/components/EditableText'
import { EditableImage, Marquee } from '@/components/site/ui'
import { useContent } from '@/lib/content'
import { DIRECTIONS, PROJECTS } from '@/data/content'
import type { StatItem } from '@/data/content'
import './Home.css'

gsap.registerPlugin(ScrollTrigger)

export default function Home() {
  const field = useSiteValue()
  const { t, set, editing, get } = useContent()
  const inline = useInlineEditing()
  const rootRef = useRef<HTMLDivElement>(null)
  const projectsRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const [activeDirection, setActiveDirection] = useState(0)

  const stats = get('home.missionStats') as StatItem[]
  const marqueeWords = get('home.marquee') as string[]
  const partners = get('home.partners') as string[]
  const featuredSlugs = get('home.featured') as string[]
  const featured = featuredSlugs
    .map((slug) => PROJECTS.find((project) => project.slug === slug))
    .filter((project): project is (typeof PROJECTS)[number] => Boolean(project))
  const { content: directions, urls } = useSiteSnapshot()
  const direction = DIRECTIONS[activeDirection] ?? DIRECTIONS[0]!
  const directionPhoto = photoAt(directions, `card.${direction.slug}.photo`)

  useLayoutEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header--home')
    const page = rootRef.current
    if (!header || !page) return
    const hero = page.querySelector('.hero-scene')
    const scenes = Array.from(page.querySelectorAll<HTMLElement>(':scope > section:not(.hero-scene), .projects-scene'))
    const update = () => {
      const current = scenes.find(section => {
        const { top, bottom } = section.getBoundingClientRect()
        return top <= 54 && bottom > 54
      })
      const dark = current ? !current.classList.contains('directions-scene')
        : hero?.classList.contains('is-expanding') || (hero?.getBoundingClientRect().bottom ?? 0) <= 54
      header.classList.toggle('is-dark', dark)
    }
    const observer = new MutationObserver(update)
    if (hero) observer.observe(hero, { attributes: true, attributeFilter: ['class'] })
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    update()
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      header.classList.remove('is-dark')
    }
  }, [inline.active, directions])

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

    const media = gsap.matchMedia()
    const context = gsap.context(() => {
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
        if (!projectFlow) setupProjects()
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
    }
  }, [featured.length, editing, directions, projectFlow, inline.active])

  return (
    <div ref={rootRef} className="home-page">
      <HomeHero />

      <section className="about-scene">
        <div className="scene-kicker" data-reveal>{textField('site.home.aboutKicker')}</div>
        <p className="about-statement" data-reveal>{textField('site.home.statement')}</p>
        <dl className="stats-row">
          {stats.map((stat, index) => {
            const path = `home.missionStats.${index}`
            if (legacyEditor) {
              return (
                <div key={path}>
                  <dt><EditableText path={path + '.label'} value={stat.label} onChange={value => set(path + '.label', value)} editing={editing} multiline /></dt>
                  <dd><EditableText path={path + '.value'} value={stat.value} onChange={value => set(path + '.value', value)} editing={editing} /></dd>
                </div>
              )
            }
            return <RollingFact key={path} fieldKey={contentKey(path + '.value')} labelKey={contentKey(path + '.label')} />
          })}
        </dl>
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
