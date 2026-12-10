import { Fragment, useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { EditableBlock, LeadForm, PageHeader } from '@/components/site/ui'
import { DIRECTIONS, PROJECTS } from '@/data/content'
import EditableText from '@/components/EditableText'
import { useDirectionsPublished, photoAt, safeLink, textAt } from '@/lib/directions-cms'
import type { DirectionsContent } from '@/lib/directions-cms'
import { DirectionsEditor } from './DirectionsEditor'
import { useContent } from '@/lib/content'

gsap.registerPlugin(ScrollTrigger)

const contact = { to: '/contacts', label: 'Обсудить проект' }

const process = [
  { title: 'Обсуждаем задачу', text: 'Уточняем, где будет использоваться реклама, что необходимо изготовить и какие требования есть к месту размещения.' },
  { title: 'Готовим решение', text: 'Разрабатываем макет, выбираем материалы и определяем, как изготовить и установить конструкцию.' },
  { title: 'Изготавливаем и монтируем', text: 'Выпускаем продукцию на своём производстве. Для проектов с монтажом подключаем штатную бригаду.' },
]

export default function Directions() {
  return <DirectionsEditor>{(view) => <DirectionsCatalog {...view} />}</DirectionsEditor>
}

function DirectionsCatalog({ content, urls, update }: {
  content: DirectionsContent
  urls: Record<string, string>
  update?: (field: string, value: string) => void
}) {
  const { editing, t } = useContent()
  const editingPage = Boolean(update)
  const copy = (key: string, fallback: string) => {
    const value = textAt(content, key, fallback)
    return update ? <EditableText value={value} editing live placeholder="Введите текст" onChange={(next) => { if (next !== value) update(key, next) }} /> : value
  }
  const link = (key: string, fallback: string) => safeLink(textAt(content, key, fallback), fallback)
  const linkInput = (key: string, fallback: string) => update && (
    <label className="block text-sm">Ссылка <input className="border px-1" value={textAt(content, key, fallback)}
      onChange={(event) => update(key, event.target.value)} /></label>
  )
  const photo = (key: string, fallback: string) => {
    const image = photoAt(content, key)
    return {
      src: (image?.object && urls[image.object]) || fallback,
      alt: image?.alt ?? '',
      position: image ? `${image.x}% ${image.y}%` : undefined,
    }
  }
  const catalog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (editing || editingPage || !catalog.current) return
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
  }, [editing, editingPage])

  return (
    <div>
      <PageHeader
        title={copy('hero.title', 'Направления')}
        text={copy('hero.summary', 'Проектируем, производим и монтируем рекламу. Оформляем предприятия, магазины и городские пространства, брендируем транспорт и размещаем рекламу.')}
        media={photo('hero.photo', '/projects/krasnaya/1.jpg')}
        action={{ to: link('hero.link', contact.to), label: copy('hero.action', contact.label), editing: editingPage }}
      />
      {editingPage && <div className="editorial-wrap py-3">{linkInput('hero.link', contact.to)}</div>}
      <EditableBlock bid="pg-directions" noPad sizeControl={false} defaultAnim="none" className="editorial-wrap editorial-section">
        <h2 className="editorial-title editorial-title--center">{copy('catalog.title', 'Что мы делаем')}</h2>
        <div className="editorial-bento" ref={catalog}>
          {DIRECTIONS.map((direction) => {
            const field = `card.${direction.slug}`
            const path = `/directions/${direction.slug}`
            const image = photo(`${field}.photo`, t(`dir.${direction.slug}.image`) || direction.image)
            const card = <>
              <div className="editorial-service__caption">
                <div>
                  <h3>{copy(`${field}.title`, direction.menu)}</h3>
                  <p>{copy(`${field}.summary`, direction.short)}</p>
                  {linkInput(`${field}.link`, path)}
                </div>
                <span className="editorial-arrow"><ArrowUpRight aria-hidden="true" /></span>
              </div>
              <div className="editorial-service__image">
                <img data-photo-cursor src={image.src} alt={image.alt} style={{ objectPosition: image.position }} loading="lazy" decoding="async" />
              </div>
            </>
            return editingPage
              ? <div key={direction.slug} className="editorial-service">{card}</div>
              : <Link key={direction.slug} className="editorial-service" to={link(`${field}.link`, path)}>{card}</Link>
          })}
        </div>
      </EditableBlock>
      <LeadForm compact copy={(field, fallback) => copy(`form.${field}`, fallback)}
        copyValue={(field, fallback) => textAt(content, `form.${field}`, fallback)} editingCopy={editingPage} />
      {update && <details className="editorial-wrap py-4">
        <summary>Подсказки и сообщения формы</summary>
        {[
          ['namePlaceholder', 'Подсказка к имени', 'Иван'],
          ['phonePlaceholder', 'Подсказка к телефону', '+7 (___) ___-__-__'],
          ['nameError', 'Ошибка имени', 'Укажите имя'],
          ['phoneError', 'Ошибка телефона', 'Укажите корректный телефон'],
          ['subject', 'Тема письма', 'Заявка на звонок с сайта Реклама59'],
        ].map(([field, label, fallback]) => (
          <label key={field} className="flex flex-wrap gap-2 py-1">{label}
            <input className="border px-1" value={textAt(content, `form.${field}`, fallback)}
              onChange={(event) => update(`form.${field}`, event.target.value)} />
          </label>
        ))}
      </details>}
    </div>
  )
}

export function DirectionDetail({ slug }: { slug: string }) {
  const { editing, t } = useContent()
  const { content, urls } = useDirectionsPublished()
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
  const sharedPhoto = photoAt(content, `card.${slug}.photo`)
  const sharedSrc = sharedPhoto?.object ? urls[sharedPhoto.object] : undefined
  const projects = PROJECTS.map((project, index) => ({ project, index }))
    .filter(({ project }) => direction.projectSlugs.includes(project.slug))

  return (
    <div>
      <PageHeader
        back={{ to: '/directions', label: 'Все направления' }}
        title={direction.title}
        text={textAt(content, `card.${slug}.summary`, direction.short)}
        media={{
          src: sharedSrc || t(path) || direction.image,
          path: editing ? path : undefined,
          alt: sharedPhoto?.alt,
          position: sharedPhoto ? `${sharedPhoto.x}% ${sharedPhoto.y}%` : undefined,
        }}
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
