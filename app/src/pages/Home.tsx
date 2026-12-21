import { textField, contentField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { TextPlacement, typeKey, textStyle, readTypography } from '@/lib/typography'
import { formattedText, styledText } from '@/components/site/FormattedText'
import { RollingFact } from '@/components/site/RollingFact'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { legacyEditor, useSiteSnapshot, safeLink, textAt, photoAt } from '@/lib/site-cms'
import { Fragment, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import HomeHero from './HomeHero'
import { Link } from 'react-router'
import { ArrowDown, ArrowUp, ArrowUpRight } from 'lucide-react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import EditableText from '@/components/EditableText'
import { EditableImage, Marquee } from '@/components/site/ui'
import { CallbackDialog } from '@/components/site/LeadForm'
import { useContent } from '@/lib/content'
import { DIRECTIONS, PROJECTS } from '@/data/content'
import type { Project, StatItem } from '@/data/content'
import './Home.css'

gsap.registerPlugin(ScrollTrigger)

const homeDirectionOrder = new Map([
  'prom', 'gos', 'retail', 'zastroy', 'smb',
  'design', 'transport', 'print', 'razmesh', 'suveniry',
].map((slug, index) => [slug, index]))

const homeDirections = [...DIRECTIONS].sort((a, b) =>
  (homeDirectionOrder.get(a.slug) ?? homeDirectionOrder.size) -
  (homeDirectionOrder.get(b.slug) ?? homeDirectionOrder.size),
)

// CMS text field with ordered project slugs. An empty string explicitly hides the section.
const featuredKey = 'site.home.featured'

function FeaturedEditor({ projects }: { projects: Project[] }) {
  const { t } = useContent()
  const { change, busy } = useInlineEditing()
  const [choice, setChoice] = useState('')
  const available = PROJECTS.filter(project => !projects.includes(project))
  const title = (project: Project) => t(`projects.items.${PROJECTS.indexOf(project)}.title`) || project.title

  function update(next: Project[]) {
    change(featuredKey, next.map(project => project.slug).join(','))
  }

  function add() {
    const project = available.find(item => item.slug === choice)
    if (!project) return
    update([...projects, project])
    setChoice('')
  }

  function move(index: number, offset: number) {
    const next = [...projects]
    const [project] = next.splice(index, 1)
    next.splice(index + offset, 0, project)
    update(next)
  }

  return (
    <fieldset className="featured-editor" disabled={busy} aria-label="Подборка проектов на главной">
      <div className="featured-editor__add">
        <select aria-label="Проект из каталога" value={choice} disabled={!available.length}
          onChange={event => setChoice(event.target.value)}>
          <option value="">{available.length ? 'Выберите проект из каталога' : 'Все проекты уже в подборке'}</option>
          {available.map(project => <option key={project.slug} value={project.slug}>{title(project)}</option>)}
        </select>
        <button type="button" disabled={!choice} onClick={add}>Добавить проект</button>
      </div>
      <p role="status">{projects.length
        ? `В подборке — ${projects.length}. Убранные проекты останутся в каталоге.`
        : 'Подборка пуста. Блок скрыт от посетителей.'}</p>
      <ol>
        {projects.map((project, index) => {
          const name = title(project)
          const cover = t(`projects.items.${PROJECTS.indexOf(project)}.cover`) || project.cover
          return (
            <li key={project.slug}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <img src={cover.split('#cms=')[0]} alt="" loading="lazy" />
              <span>{name}</span>
              <div className="featured-editor__actions">
                <button type="button" aria-label={`Переместить выше — ${name}`} disabled={index === 0}
                  onClick={() => move(index, -1)}><ArrowUp size={16} /></button>
                <button type="button" aria-label={`Переместить ниже — ${name}`} disabled={index === projects.length - 1}
                  onClick={() => move(index, 1)}><ArrowDown size={16} /></button>
                <button type="button" aria-label={`Убрать из подборки — ${name}`}
                  onClick={() => update(projects.filter(item => item !== project))}>Убрать</button>
              </div>
            </li>
          )
        })}
      </ol>
    </fieldset>
  )
}

const finalTitleKeys = ['site.home.finalLine1', 'site.home.finalLine2', 'site.home.finalLine3']

function FinalTitle() {
  const field = useSiteValue()
  const { content } = useSiteSnapshot()
  const formats = finalTitleKeys.map(key => textStyle(content[typeKey(key)]))
  const editor = useInlineEditing()
  const title = useRef<HTMLHeadingElement>(null)
  const lines = finalTitleKeys.map(key => {
    const { runs } = readTypography(content[typeKey(key)])
    return Array.from(field(key).matchAll(/\S+/g), match => ({
      word: match[0],
      text: editor.active ? styledText(match[0], runs, match.index, '--fit') : formattedText(match[0], runs, match.index, '--fit'),
      linked: runs.some(run => run.format.href && run.end > match.index && run.start < match.index + match[0].length),
    }))
  })
  const items = lines.flat()
  const words = items.map(item => item.word)
  const phrase = words.join(' ')
  const staggered = lines[0].length === 1 && lines[1].length === 1 && lines[2].length === 2 &&
    words.every(word => word.length <= 10)

  // Use one fit factor for the four slots so relative sizes survive a font change.
  useLayoutEffect(() => {
    const node = title.current
    if (!node || !staggered) return
    const slots = Array.from(node.querySelectorAll<HTMLElement>('.final-step'))
    const fit = () => {
      node.style.removeProperty('--fit')
      const ratios = slots.map(slot => {
        const word = slot.firstElementChild as HTMLElement
        const widthFit = slot.clientWidth / word.offsetWidth
        return word.style.fontSize || word.querySelector('[data-text-run]') ? Math.min(widthFit, node.clientHeight * .245 / word.offsetHeight) : widthFit
      })
      node.style.setProperty('--fit', String(Math.min(1, ...ratios)))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(node)
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [staggered, phrase, content])

  if (!staggered) return (
    <h2 className="final-title">
      {editor.active
        ? finalTitleKeys.map((key, index) => (
            <Fragment key={key}>{index > 0 && ' '}{textField(key)}</Fragment>
          ))
        : lines.flatMap((line, i) => line.map(({ text }) => ({ text, style: formats[i] }))).map(({ text, style }, index) => (
            <Fragment key={index}>
              {index > 0 && ' '}
              <span className="final-word" style={style}><span>{text}</span></span>
            </Fragment>
          ))}
    </h2>
  )

  function edit(index: number) {
    if (!editor.active) return {}
    return {
      role: 'button', tabIndex: 0, 'aria-label': 'Изменить текст «' + words[index] + '»',
      onClick: () => editor.choose(finalTitleKeys[Math.min(index, 2)]),
      onKeyDown: (event: React.KeyboardEvent) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          editor.choose(finalTitleKeys[Math.min(index, 2)])
        }
      },
    }
  }

  // The first two CMS fields form the left column. The third supplies both right-hand words.
  const order = [0, 2, 1, 3]
  const linkedTitle = items.some(item => item.linked)
  return (
    <h2 ref={title} className="final-steps" aria-label={linkedTitle ? undefined : order.map(i => words[i]).join(' ')}>
      {order.map(i => (
        <span key={i} className="final-step" aria-hidden={editor.active || linkedTitle ? undefined : true}>
          <span {...edit(i)} style={stepStyle(formats[Math.min(i, 2)])}>
            <span className="pointer-events-none block">{items[i].text}</span>
          </span>
        </span>
      ))}
    </h2>
  )
}

function stepStyle(style: ReturnType<typeof textStyle>) {
  if (!style) return
  const size = String(style.fontSize)
  // Relative sizes inherit the slot's fit factor. Absolute sizes also need to fit the grid.
  const align = style.textAlign
  const marginInline = align === 'center' ? 'auto' : align === 'right' ? 'auto 0' : align ? '0 auto' : undefined
  return { ...style, marginInline, lineHeight: 1, fontSize: size.endsWith('px') ? `calc(${size} * var(--fit, 1))` : style.fontSize }
}

function enableFinalWordPush(title: HTMLElement) {
  const listeners = new AbortController()
  // Keep the hit area still while the outer slot scrolls and the inner word responds to the mouse.
  title.querySelectorAll<HTMLElement>('.final-step > span').forEach(hit => {
    const word = hit.firstElementChild as HTMLElement
    const spring = { duration: 0.48, ease: 'back.out(0.75)' }
    const moveX = gsap.quickTo(word, 'x', spring)
    const moveY = gsap.quickTo(word, 'y', spring)
    const release = gsap.delayedCall(0.11, () => {
      // Slow only the return, keeping the next pointer movement responsive.
      moveX.tween.timeScale(2 / 3)
      moveY.tween.timeScale(2 / 3)
      moveX(0)
      moveY(0)
    }).pause()
    let lastMove = 0

    hit.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || event.buttons) return
      const { movementX: dx, movementY: dy } = event
      const distance = Math.hypot(dx, dy)
      if (!distance) return
      const elapsed = gsap.utils.clamp(8, 32, event.timeStamp - lastMove)
      lastMove = event.timeStamp
      const { left, right, height } = hit.getBoundingClientRect()
      const gain = Math.min(52, height * 0.5) / (distance + elapsed * 0.45)
      const room = document.documentElement.clientWidth - right
      moveX.tween.timeScale(1)
      moveY.tween.timeScale(1)
      moveX(gsap.utils.clamp(Math.min(0, 6 - left), Math.max(0, room - 6), dx * gain))
      moveY(dy * gain * 0.72)
      release.restart(true)
    }, { passive: true, signal: listeners.signal })
  })
  return () => listeners.abort()
}

function animateFinalSteps(title: HTMLElement) {
  const section = title.parentElement!
  const slots = title.querySelectorAll<HTMLElement>('.final-step')
  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      start: 'top 93%',
      end: 'center 45%',
      scrub: 1,
      invalidateOnRefresh: true,
    },
  })

  // The upper words slow down first while the lower words are still moving into place.
  const easing = ['power2.out', 'sine.out', 'none', 'power1.in']
  slots.forEach((slot, index) => {
    const fromRight = index % 2 === 1
    const offset = () => {
      const left = title.offsetLeft + slot.offsetLeft
      const margin = fromRight ? section.clientWidth - left - slot.offsetWidth : left
      const travel = Math.min(title.clientWidth * 0.18, margin) * 1.38
      return fromRight ? travel : -travel
    }
    timeline.fromTo(slot, { x: offset }, { x: 0, duration: 1, ease: easing[index] }, 0)
  })
}

const finalTextPrefix = 'site.home.finalText.'

function FinalTextBlocks() {
  const { get } = useContent()
  const { content } = useSiteSnapshot()
  const editor = useInlineEditing()
  const dialog = useRef<HTMLDialogElement>(null)
  // Keep the original four CMS fields and skip any services the editor cleared.
  const services = (get('home.marquee') as string[]).slice(0, 4)
    .map((word, i) => ({ word, path: `home.marquee.${i}` }))
    .filter(({ word }) => word.trim())
  const ids = Object.keys(content)
    .filter(key => key.startsWith(finalTextPrefix) && /^\d+$/.test(key.slice(finalTextPrefix.length)))
    .map(key => Number(key.slice(finalTextPrefix.length)))
    .sort((a, b) => a - b)

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = String(new FormData(event.currentTarget).get('text') ?? '').trim()
    if (!text || editor.busy) return
    editor.change(finalTextPrefix + ((ids.at(-1) ?? 0) + 1), text)
    dialog.current?.close()
  }

  function remove(key?: string) {
    if (!window.confirm('Удалить этот текстовый блок с главной страницы?')) return
    if (key) {
      editor.change(key, undefined)
      editor.change(typeKey(key), undefined)
    } else services.forEach(({ path }) => {
      editor.change(contentKey(path), '')
      editor.change(typeKey(contentKey(path)), undefined)
    })
  }

  if (!editor.active && !services.length && !ids.length) return null
  return (
    <div className="final-text-blocks">
      {services.length > 0 && <div>
        <p>{services.map(({ word, path }, i) => (
          <span key={path}>{i > 0 && ' · '}{contentField(path, word)}</span>
        ))}</p>
        {editor.active && <button type="button" disabled={editor.busy} onClick={() => remove()}>Удалить текстовый блок</button>}
      </div>}
      {ids.map(id => {
        const key = finalTextPrefix + id
        if (!editor.active && !textAt(content, key, '').trim()) return null
        return (
          <div key={key}>
            <p>{textField(key, 'Текст блока')}</p>
            {editor.active && <button type="button" disabled={editor.busy} onClick={() => remove(key)}>Удалить текстовый блок</button>}
          </div>
        )
      })}
      {editor.active && <>
        <button type="button" disabled={editor.busy} onClick={() => dialog.current?.showModal()}>Добавить текстовый блок</button>
        <dialog ref={dialog} className="inline-dialog" aria-label="Новый текстовый блок" data-lenis-prevent
          onClose={event => event.currentTarget.querySelector('form')?.reset()}>
          <form onSubmit={add}>
            <h2>Новый текстовый блок</h2>
            <label>Текст
              <textarea name="text" rows={3} required maxLength={4000} placeholder="Вывески · Стеллы · Баннеры · Брендирование" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="cms-primary" disabled={editor.busy}>Добавить</button>
              <button type="button" onClick={() => dialog.current?.close()}>Отмена</button>
            </div>
          </form>
        </dialog>
      </>}
    </div>
  )
}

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
  const partners = get('home.partners') as string[]
  const { content: directions, urls } = useSiteSnapshot()
  const featuredSlugs = textAt(directions, featuredKey, (get('home.featured') as string[]).join(','))
  const featured = [...new Set(featuredSlugs.split(','))]
    .map((slug) => PROJECTS.find((project) => project.slug === slug))
    .filter((project): project is Project => Boolean(project))
  const direction = homeDirections[activeDirection] ?? homeDirections[0]!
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
  }, [featured.length, directions, inline.active])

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

      const steps = rootRef.current?.querySelector<HTMLElement>('.final-steps')
      if (steps) {
        animateFinalSteps(steps)
        if (!editing) {
          media.add('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)',
            () => enableFinalWordPush(steps))
        }
      }
      const title = rootRef.current?.querySelector('.final-title')
      const words = title?.querySelectorAll('.final-word > span')
      if (title && words?.length) {
        gsap.fromTo(words, { yPercent: 100, opacity: 0 }, {
          yPercent: 0,
          opacity: 1,
          ease: 'power2.out',
          duration: 1,
          stagger: { amount: .55 },
          scrollTrigger: { trigger: title, start: 'top 92%', end: 'center 56%', scrub: .3 },
        })
      }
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
            {homeDirections.map((item, index) => (
              <Link
                key={item.slug}
                to={safeLink(textAt(directions, `card.${item.slug}.link`, ''), `/directions/${item.slug}`)}
                className={`direction-row ${activeDirection === index ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveDirection(index)}
                onFocus={() => setActiveDirection(index)}
                data-reveal
              >
                <span><TextPlacement.Provider value="homeList">{textField(`card.${item.slug}.title`, item.menu)}</TextPlacement.Provider><sup>{textField('site.auto.row.' + item.slug, String(index + 1).padStart(2, '0'))}</sup></span>
                <ArrowUpRight />
              </Link>
            ))}
            <div className="direction-row-end" data-reveal aria-hidden="true" />
          </div>
          <div className="direction-preview" aria-hidden={inline.active ? undefined : true}>
            <SitePhoto fieldKey={`card.${direction.slug}.photo`} key={direction.slug} data-photo-cursor src={(directionPhoto?.object && urls[directionPhoto.object]) || direction.image} alt={directionPhoto?.alt ?? ''}
              style={{ objectPosition: directionPhoto ? `${directionPhoto.x}% ${directionPhoto.y}%` : undefined }} />
            <span key={direction.slug + '-number'}>{textField('site.auto.direction.' + direction.slug, String(activeDirection + 1).padStart(2, '0') + ' / ' + String(homeDirections.length).padStart(2, '0'))}</span>
          </div>
        </div>
      </section>

      {(inline.active || featured.length > 0) && <section ref={projectsRef} className={projectFlow ? 'projects-scene projects-scene--flow' : 'projects-scene'}>
        <div className="projects-head">
          <span>{textField('site.home.projectsKicker')}</span>
          <Link to="/projects">{textField('site.home.allProjects')}{' '}<ArrowUpRight /></Link>
        </div>
        {inline.active && <FeaturedEditor projects={featured} />}
        <TextPlacement.Provider value="featured">
        <div ref={trackRef} className="projects-track">
          {featured.map((project, index) => {
            const projectIndex = PROJECTS.indexOf(project)
            return (
              <article key={project.slug} className="project-panel">
                <div className="project-copy">
                  <span className="project-index">{textField('site.auto.featured.' + project.slug, String(index + 1).padStart(2, '0') + ' / ' + String(featured.length).padStart(2, '0'))}</span>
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
                    alt={t(`projects.items.${projectIndex}.title`) || project.title}
                    className="h-full w-full"
                  />
                </Link>
              </article>
            )
          })}
        </div>
        </TextPlacement.Provider>
        {!inline.active && featured.length > 1 && <div className="projects-progress"><div ref={progressRef} /></div>}
      </section>}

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
        <FinalTitle />
        <div className="final-bottom">
          <FinalTextBlocks />
          <CallbackDialog>
            <button type="button" className="final-cta" onClick={editing || inline.active ? event => event.preventDefault() : undefined}>
              <EditableText path="home.cta" as="span" value={t('home.cta')} onChange={(value) => set('home.cta', value)} editing={editing} />
              <ArrowUpRight aria-hidden />
            </button>
          </CallbackDialog>
        </div>
      </section>
    </div>
  )
}
