import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { orderedIds } from '@/lib/item-order'
import { OrderedItems } from '@/components/site/OrderedItems'
import { textField, contentField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { TextPlacement, typeKey, textStyle, readTypography } from '@/lib/typography'
import { formattedText, styledText } from '@/components/site/FormattedText'
import { RollingFact } from '@/components/site/RollingFact'
import { ProjectSliderEditor } from '@/components/site/ProjectSliderEditor'
import { StudioVideo } from '@/components/site/StudioVideo'
import { sliderHeights, sliderHeightStyle, sliderItems } from '@/lib/project-slider'
import { useIsMobile } from '@/hooks/use-mobile'
import { useReducedMotion } from '@/lib/motion'
import { contentKey, homeDirectionPhoto, homeDirections, homeDirectionOrder, orderedDirections, placementVideo, photoProject, useSiteValue } from '@/lib/site-fields'
import { legacyEditor, useSiteSnapshot, safeLink, textAt, photoAt } from '@/lib/site-cms'
import { Fragment, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import HomeHero from './HomeHero'
import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import EditableText from '@/components/EditableText'
import { EditableImage, Marquee } from '@/components/site/ui'
import { CallbackDialog } from '@/components/site/LeadForm'
import { useContent } from '@/lib/content'
import { projectPath } from '@/lib/project-catalog'
import type { StatItem } from '@/data/content'
import './Home.css'

gsap.registerPlugin(ScrollTrigger)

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

  const orderKey = 'site.home.finalOrder'
  const blocks = orderedIds(content, orderKey, [...(services.length ? ['services'] : []), ...ids.map(String)])

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = String(new FormData(event.currentTarget).get('text') ?? '').trim()
    if (!text || editor.busy) return
    editor.change(finalTextPrefix + ((ids.at(-1) ?? 0) + 1), text)
    dialog.current?.close()
  }

  function remove(key?: string) {
    if (!window.confirm('Удалить этот текстовый блок с главной страницы?')) return
    if (content[orderKey]) {
      const remaining = blocks.filter(id => id !== (key ? key.slice(finalTextPrefix.length) : 'services'))
      editor.change(orderKey, remaining.length ? remaining.join(',') : undefined)
    }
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
      <OrderedItems items={blocks} id={id => id} orderKey={orderKey} label="Текст" resolved>
        {(id, _, row) => {
          const key = id === 'services' ? undefined : finalTextPrefix + id
          if (!editor.active && key && !textAt(content, key, '').trim()) return null
          return <div {...row.props}>
            {row.grip}
            <p>{key ? textField(key, 'Текст блока') : services.map(({ word, path }, i) => (
              <span key={path}>{i > 0 && ' · '}{contentField(path, word)}</span>
            ))}</p>
            {editor.active && <button type="button" disabled={editor.busy} onClick={() => remove(key)}>Удалить текстовый блок</button>}
          </div>
        }}
      </OrderedItems>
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

function DirectionMedia({ direction }: { direction: typeof homeDirections[number] }) {
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const key = homeDirectionPhoto(direction.slug)
  const shared = `card.${direction.slug}.photo`
  const photo = photoAt(content, key) ?? photoAt(content, shared)
  const video = placementVideo(content, key)
  return <>
    <SitePhoto fieldKey={key} data-photo-cursor
      src={field(key, field(shared, direction.image).split('#cms=')[0])}
      alt={photo?.alt || direction.menu}
      style={{ objectPosition: photo ? `${photo.x}% ${photo.y}%` : undefined }} />
    {video && <StudioVideo video={video} />}
  </>
}

export default function Home() {
  const reduced = useReducedMotion()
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
  const { content: directions } = useSiteSnapshot()
  const featured = sliderItems('home', directions)
  const heights = sliderHeights('home', directions)
  const desktopHeight = heights.desktop.value ?? 0
  const directionRows = orderedDirections(directions)
  const direction = directionRows[activeDirection] ?? directionRows[0]!
  const previewKey = homeDirectionPhoto(direction.slug)
  const mobile = useIsMobile()
  const linkedProject = photoProject(photoAt(directions, previewKey)?.projectPhoto, directions)
  const previewTitle = linkedProject ? field('site.content.projects.' + linkedProject.slug + '.title') : ''
  const preview = <DirectionMedia key={direction.slug} direction={direction} />

  useLayoutEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header--home')
    const page = rootRef.current
    if (!header || !page) return
    const hero = page.querySelector('.hero-scene')
    const scenes = Array.from(page.querySelectorAll<HTMLElement>(':scope > section:not(.hero-scene), .partners-strip, .projects-scene'))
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
    const measure = () => {
      const available = window.innerHeight - 235 // panel padding above and below the slide
      setProjectFlow(window.innerWidth >= 768 &&
        (desktopHeight > available || [...captions].some(el => el.scrollHeight > available)))
    }
    const observer = new ResizeObserver(measure)
    captions.forEach(el => observer.observe(el))
    window.addEventListener('resize', measure)
    measure()
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [featured.length, directions, inline.active, desktopHeight, reduced])

  useLayoutEffect(() => {
    if (inline.active || reduced) return

    const media = gsap.matchMedia()
    const context = gsap.context(() => {
      const setupProjects = () => {
        const section = projectsRef.current
        const track = trackRef.current
        if (!section || !track || featured.length < 2) return
        const distance = () => Math.max(0, track.scrollWidth - section.clientWidth)
        const hero = rootRef.current?.querySelector('.hero-scene')
        const beforeHero = hero && (section.compareDocumentPosition(hero) & Node.DOCUMENT_POSITION_FOLLOWING)
        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: () => `+=${distance()}`,
            pin: true,
            // Refresh upstream pins before measuring the hero's scroll distance.
            refreshPriority: beforeHero ? 2 : 0,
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
          media.add('(any-hover: hover) and (any-pointer: fine)',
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
  }, [featured.length, editing, directions, projectFlow, inline.active, reduced])

  return (
    <div ref={rootRef} className="home-page">
      <PageBlocks orderKey="site.home.blockOrder">
        <Block id="hero" label="Первый экран и коллаж">
          <HomeHero />
        </Block>
        <Block id="about" label="О компании и цифры">
          <section className="about-scene">
            <div className="scene-kicker" data-reveal>{textField('site.home.aboutKicker')}</div>
            <p className="about-statement" data-reveal>{textField('site.home.statement')}</p>
            <dl className="stats-row">
              <OrderedItems items={stats} orderKey="site.home.statOrder" label="Показатель">
                {(stat, index, row) => {
                  const path = `home.missionStats.${index}`
                  if (legacyEditor) {
                    return (
                      <div key={path}>
                        <dt><EditableText path={path + '.label'} value={stat.label} onChange={value => set(path + '.label', value)} editing={editing} multiline /></dt>
                        <dd><EditableText path={path + '.value'} value={stat.value} onChange={value => set(path + '.value', value)} editing={editing} /></dd>
                      </div>
                    )
                  }
                  return <RollingFact key={path} itemProps={row.props} controls={row.grip} fieldKey={contentKey(path + '.value')} labelKey={contentKey(path + '.label')} />
                }}
              </OrderedItems>
            </dl>
          </section>
        </Block>
        <Block id="directions" label="Направления">
          <section className="directions-scene">
            <div className="scene-kicker" data-reveal>{textField('site.home.directionsKicker')}</div>
            <div className="directions-layout">
              <div className="directions-list">
                <OrderedItems items={directionRows} orderKey={homeDirectionOrder} id={item => item.slug} label="Направление" resolved>
                  {(item, index, row) => {
                    const key = homeDirectionPhoto(item.slug)
                    const project = photoProject(photoAt(directions, key)?.projectPhoto, directions)
                    const video = placementVideo(directions, key)
                    const clip = mobile && video && <div className="direction-clip" aria-hidden={inline.active ? undefined : true}>
                      <DirectionMedia direction={item} />
                    </div>
                    return <Fragment key={item.slug}>
                      <Link {...row.props}
                        to={safeLink(textAt(directions, `card.${item.slug}.link`, ''), `/directions/${item.slug}`)}
                        className={`direction-row ${activeDirection === index ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveDirection(index)}
                        onFocus={() => setActiveDirection(index)}
                        data-reveal
                      >
                        {row.grip}
                        {!project && !inline.active && clip}
                        <span><TextPlacement.Provider value="homeList">{textField(`card.${item.slug}.title`, item.menu)}</TextPlacement.Provider><sup>{textField('site.auto.row.' + item.slug, String(index + 1).padStart(2, '0'))}</sup></span>
                        <ArrowUpRight />
                      </Link>
                      {inline.active && clip}
                      {inline.active ? <button className="direction-pick" type="button" disabled={inline.busy}
                        onFocus={() => setActiveDirection(index)} onMouseEnter={() => setActiveDirection(index)}
                        onClick={() => inline.choose(key)}>
                        {video ? 'Изменить видео' : 'Выбрать проект, фото или видео'}
                        {project && ' · ' + field('site.content.projects.' + project.slug + '.title')}
                      </button> : project && <Link className="direction-mobile-project" to={'/projects/' + project.slug}>
                        {clip}{field('site.content.projects.' + project.slug + '.title')} <ArrowUpRight size={15} />
                      </Link>}
                    </Fragment>
                  }}
                </OrderedItems>
                <div className="direction-row-end" data-reveal aria-hidden="true" />
              </div>
              {!mobile && <div className="direction-preview" aria-hidden={inline.active || linkedProject ? undefined : true}>
                {linkedProject && !inline.active ? <Link to={'/projects/' + linkedProject.slug} aria-label={previewTitle}>
                  {preview}<strong>{previewTitle} <ArrowUpRight size={18} /></strong>
                </Link> : preview}
                <span key={direction.slug + '-number'}>{textField('site.auto.direction.' + direction.slug, String(activeDirection + 1).padStart(2, '0') + ' / ' + String(homeDirections.length).padStart(2, '0'))}</span>
              </div>}
            </div>
          </section>
        </Block>
        <Block id="featured" label="Выбранные проекты">
          {(inline.active || featured.length > 0) && <section ref={projectsRef} data-project-slider
            style={sliderHeightStyle(heights)} className={projectFlow ? 'projects-scene projects-scene--flow' : 'projects-scene'}>
            <div className="projects-head">
              <span>{textField('site.home.projectsKicker')}</span>
              <Link to="/projects">{textField('site.home.allProjects')}{' '}<ArrowUpRight /></Link>
            </div>
            {inline.active && <ProjectSliderEditor slider="home" items={featured} />}
            <TextPlacement.Provider value="featured">
            <div ref={trackRef} className="projects-track">
              {featured.map(({ project, photoKey, videoKey }, index) => {
                const path = projectPath(project)
                const video = placementVideo(directions, photoKey, videoKey)
                const title = t(`${path}.title`) || project.title
                return (
                  <article key={project.slug} id={'featured-' + project.slug} className="project-panel">
                    <div className="project-copy">
                      <span className="project-index">{textField('site.auto.featured.' + project.slug, String(index + 1).padStart(2, '0') + ' / ' + String(featured.length).padStart(2, '0'))}</span>
                      <EditableText path={`${path}.category`}
                        as="p"
                        value={t(`${path}.category`) || project.category}
                        onChange={(value) => set(`${path}.category`, value)}
                        editing={editing}
                        className="project-category"
                      />
                      <EditableText path={`${path}.title`}
                        as="h2"
                        value={t(`${path}.title`) || project.title}
                        onChange={(value) => set(`${path}.title`, value)}
                        editing={editing}
                      />
                      <EditableText path={`${path}.client`}
                        as="p"
                        value={t(`${path}.client`) || project.client}
                        onChange={(value) => set(`${path}.client`, value)}
                        editing={editing}
                        className="project-client"
                      />
                      <Link to={`/projects/${project.slug}`} className="project-link">{textField('site.home.projectLink')}{' '}<ArrowUpRight /></Link>
                    </div>
                    <Link to={`/projects/${project.slug}`} className="project-visual" tabIndex={editing || inline.active ? -1 : undefined}
                      onClick={event => { if (editing || inline.active) event.preventDefault() }}>
                      {legacyEditor ? <EditableImage path={`${path}.cover`}
                        src={t(`${path}.cover`) || project.cover} alt={title} className="h-full w-full" />
                        : <SitePhoto fieldKey={inline.active ? photoKey : undefined} src={field(photoKey)}
                          alt={title} data-photo-cursor className="h-full w-full object-cover" />}
                      {video && <StudioVideo video={video} />}
                    </Link>
                  </article>
                )
              })}
            </div>
            </TextPlacement.Provider>
            {!inline.active && featured.length > 1 && <div className="projects-progress"><div ref={progressRef} /></div>}
          </section>}
        </Block>
        <Block id="team" label="Команда">
          <section className="team-scene">
            <div className="team-copy" data-reveal>
              <div className="scene-kicker">{textField('site.home.teamKicker')}</div>
              <h2>{textField('site.home.teamLine1')}<br />{textField('site.home.teamLine2')}<br />{textField('site.home.teamLine3')}</h2>
              <p>{textField('site.home.teamIntro')}</p>
              <Link to="/production" className="text-link">{textField('site.home.production')}{' '}<ArrowUpRight /></Link>
            </div>
            <div className="team-photos">
              <OrderedItems items={[1, 2, 3]} orderKey="site.home.teamOrder" label="Фото">
                {(id, _, row) => {
                  const className = 'team-photo team-photo--' + (row.position + 1)
                  const image = field('site.home.teamPhoto' + id)
                  return inline.active ? <div {...row.props} className={className}>
                    <SitePhoto src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
                    {row.grip}
                  </div> : <SitePhoto data-photo-cursor src={image} alt="" data-team-photo className={className} loading="lazy" />
                }}
              </OrderedItems>
            </div>
          </section>
        </Block>
        <Block id="partners" label="Бегущая строка партнёров">
          <div className="partners-strip">
            <Marquee words={partners} dark />
          </div>
        </Block>
        <Block id="contact" label="Новый проект и звонок">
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
        </Block>
      </PageBlocks>
    </div>
  )
}
