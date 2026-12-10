import { Fragment, useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { EditableBlock, LeadForm, PageHeader } from '@/components/site/ui'
import { DIRECTIONS, PROJECTS } from '@/data/content'
import { useContent } from '@/lib/content'

gsap.registerPlugin(ScrollTrigger)

const contact = { to: '/contacts', label: 'Обсудить проект' }

const process = [
  { title: 'Обсуждаем задачу', text: 'Уточняем, где будет использоваться реклама, что необходимо изготовить и какие требования есть к месту размещения.' },
  { title: 'Готовим решение', text: 'Разрабатываем макет, выбираем материалы и определяем, как изготовить и установить конструкцию.' },
  { title: 'Изготавливаем и монтируем', text: 'Выпускаем продукцию на своём производстве. Для проектов с монтажом подключаем штатную бригаду.' },
]

export default function Directions() {
  const { editing, t } = useContent()
  const catalog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (editing || !catalog.current) return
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
  }, [editing])

  return (
    <div>
      <PageHeader
        title="Направления"
        text="Проектируем, производим и монтируем рекламу. Оформляем предприятия, магазины и городские пространства, брендируем транспорт и размещаем рекламу."
        media={{ src: '/projects/krasnaya/1.jpg' }}
        action={contact}
      />
      <EditableBlock bid="pg-directions" noPad sizeControl={false} defaultAnim="none" className="editorial-wrap editorial-section">
        <h2 className="editorial-title editorial-title--center">Что мы делаем</h2>
        <div className="editorial-bento" ref={catalog}>
          {DIRECTIONS.map((direction) => (
            <Link key={direction.slug} className="editorial-service" to={`/directions/${direction.slug}`}>
              <div className="editorial-service__caption">
                <div>
                  <h3>{direction.menu}</h3>
                  <p>{direction.short}</p>
                </div>
                <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>
              </div>
              <div className="editorial-service__image">
                <img data-photo-cursor src={t(`dir.${direction.slug}.image`) || direction.image} alt="" loading="lazy" decoding="async" />
              </div>
            </Link>
          ))}
        </div>
      </EditableBlock>
      <LeadForm compact />
    </div>
  )
}

export function DirectionDetail({ slug }: { slug: string }) {
  const { editing, t } = useContent()
  const caseStack = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (editing || !caseStack.current) return
    const cards = [...caseStack.current.querySelectorAll<HTMLElement>('.editorial-case')]
    const markers = [...caseStack.current.querySelectorAll('.editorial-cases__marker')]
    if (cards.length < 2) return

    const media = gsap.matchMedia()
    media.add('(min-width: 900px) and (min-height: 760px) and (prefers-reduced-motion: no-preference)', () => {
      cards.slice(0, -1).forEach((card, index) => {
        gsap.to(card, {
          scale: 0.94,
          opacity: 0.62,
          ease: 'none',
          scrollTrigger: {
            trigger: markers[index + 1],
            start: 'top 78%',
            end: () => `top ${getComputedStyle(card).top}`,
            scrub: true,
          },
        })
      })
    })

    return () => media.revert()
  }, [editing, slug])

  const direction = DIRECTIONS.find((item) => item.slug === slug)
  if (!direction) {
    return <PageHeader title="Направление не найдено" action={{ to: '/directions', label: 'Все направления' }} />
  }

  const path = `dir.${direction.slug}.image`
  const projects = PROJECTS.map((project, index) => ({ project, index }))
    .filter(({ project }) => direction.projectSlugs.includes(project.slug))

  return (
    <div>
      <PageHeader
        back={{ to: '/directions', label: 'Все направления' }}
        title={direction.title}
        text={direction.short}
        media={{ src: t(path) || direction.image, path }}
        action={contact}
      />

      <EditableBlock bid={`pg-dir-${slug}`} noPad sizeControl={false} className="editorial-wrap editorial-section">
        <h2 className="editorial-title editorial-title--center">Что мы делаем</h2>
        <div className="editorial-offer">
          <div className="editorial-offer__intro"><p>{direction.text}</p></div>
          <ul className="editorial-offer__items">
            {direction.points.map((point) => <li key={point}>{point}</li>)}
          </ul>
        </div>
      </EditableBlock>

      {projects.length > 0 && (
        <EditableBlock bid={`pg-dir-${slug}-projects`} noPad sizeControl={false} defaultAnim="none" className="editorial-dark editorial-section">
          <div className="editorial-wrap">
            <h2 className="editorial-title">Избранные проекты</h2>
            <div className="editorial-cases" ref={caseStack} data-stack={!editing && projects.length > 1}>
              {projects.map(({ project, index }, row) => (
                <Fragment key={project.slug}>
                  <span className="editorial-cases__marker" style={{ gridRow: row + 1 }} aria-hidden="true" />
                  <Link to={`/projects/${project.slug}`} className="editorial-case" style={{ gridRow: row + 1 }}>
                    <div className="editorial-case__caption">
                      <div>
                        <p className="editorial-case__client">{t(`projects.items.${index}.client`) || project.client}</p>
                        <h3>{t(`projects.items.${index}.title`) || project.title}</h3>
                        <p>{t(`projects.items.${index}.text`) || project.text}</p>
                      </div>
                      <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>
                    </div>
                    <div className="editorial-case__image">
                      <img data-photo-cursor src={t(`projects.items.${index}.cover`) || project.cover} alt="" loading="lazy" decoding="async" />
                    </div>
                  </Link>
                </Fragment>
              ))}
            </div>
          </div>
        </EditableBlock>
      )}

      <LeadForm />

      <section className="editorial-wrap editorial-section editorial-process">
        <h2 className="editorial-title">Как мы работаем</h2>
        <ol>
          {process.map(({ title, text }) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <Link className="editorial-button editorial-button--outline" to="/directions">
          <ArrowDownLeft aria-hidden="true" /> Все направления
        </Link>
      </section>
    </div>
  )
}
