import { blockVisible } from '@/lib/page-blocks'
import { jumpToSection } from '@/lib/jump-to-section'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { OrderedItems, type OrderRow } from '@/components/site/OrderedItems'
import { Link, useParams } from 'react-router'
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Pencil } from 'lucide-react'
import { AnimatedField } from '@/components/site/WordReveal'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { CrmForm } from '@/components/site/CrmForm'
import { excursionForm } from '@/data/crm-forms'
import { speakers } from '@/data/excursions'
import { AddTour, TourControls } from '@/components/site/TourEditor'
import { SpeakerEditor } from '@/components/site/SpeakerEditor'
import { TourGallery } from '@/components/site/TourGallery'
import { speakerInitials, speakerOrder, speakerOverview, speakerPrefix, tourList, tourOrderKey, visibleSpeakers, type TourCardData } from '@/lib/tours'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { NotFound } from './Misc'
import './Excursions.css'

const number = (n: number) => String(n).padStart(2, '0')

function RegisterLink({ className = 'tour-register' }: { className?: string }) {
  const { active } = useInlineEditing()
  return <a className={className} href="#lead-form" onClick={event => {
    if (active) event.preventDefault()
    else jumpToSection(event)
  }}>{textField('site.excursions.signUp')} <ArrowDownRight aria-hidden size={20} /></a>
}

function TourCard({ cards, index, row }: { cards: TourCardData[]; index: number; row: OrderRow }) {
  const field = useSiteValue()
  const { active } = useInlineEditing()
  const tour = cards[index]
  const key = tour.key
  // Fill the grid with pairs and triples, including after a card gets hidden.
  const wide = cards.length % 3 === 1 ? 4 : cards.length % 3 === 2 ? 2 : 0
  return <article {...row.props} className="tour-card" data-wide={index < wide} id={'tour-card-' + tour.slug}
    tabIndex={active ? -1 : undefined} data-hidden={active && !tour.visible}>
    {active && <TourControls cards={cards} position={index} grip={row.grip} />}
    <div className="tour-image">
      <SitePhoto fieldKey={key + 'cover'} src={field(key + 'cover')} alt={field(key + 'title')} loading={index < 2 ? 'eager' : 'lazy'} />
    </div>
    <div className="tour-caption">
      <span className="tour-index" aria-hidden>{number(index + 1)}</span>
      <h2><AnimatedField fieldKey={key + 'title'} heading /></h2>
      <Link to={'/excursions/' + tour.slug} className="tour-open" data-editing={active}
        aria-label={'Программа экскурсии «' + field(key + 'title') + '»'}>
        <ArrowUpRight aria-hidden />
      </Link>
      {(active || field(key + 'summary').trim()) && <p><AnimatedField fieldKey={key + 'summary'} delay={90} /></p>}
    </div>
  </article>
}

function Speakers({ cards, tour }: { cards: TourCardData[]; tour?: TourCardData }) {
  const field = useSiteValue()
  const { active, choose } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const assigned = tour?.speakers ?? speakerOverview(content, cards).ids
  const ids = visibleSpeakers(content, assigned)
  if (!ids.length && !active) return null
  const note = field('site.excursions.example')
  const hasExample = ids.some(id => Object.entries(speakers).some(([key, profile]) =>
    id === key && profile.name === field(speakerPrefix(id) + 'name')))
  const showNote = note && (hasExample || note !== 'Спикеры и фотографии приведены для примера.')
  return <section className="tour-section" id="tour-speakers">
    <h2><AnimatedField fieldKey={tour ? 'site.excursions.leaders' : 'site.excursions.speakers'} heading /></h2>
    {active && <SpeakerEditor ids={assigned} cards={cards} tour={tour} />}
    {!ids.length && <p className="tour-example">
      {assigned.length ? 'Все выбранные спикеры скрыты.' : 'Никто не выбран.'} Блок не виден посетителям.
    </p>}
    <div className="tour-speakers">
      <OrderedItems items={ids} allIds={assigned} id={id => id} label="Спикер" resolved
        orderKey={tour ? tour.key + 'speakers' : speakerOrder}>
        {(id, _, row) => {
          const key = speakerPrefix(id)
          const name = field(key + 'name')
          const photo = field(key + 'photo')
          return <article {...row.props}>
            <div className="speaker-person">
              {photo ? <SitePhoto fieldKey={key + 'photo'} src={photo} alt={name} loading="lazy" />
                : active ? <button type="button" className="speaker-initials" onClick={() => choose(key + 'photo')}
                  aria-label={'Добавить портрет · ' + name}>+ Фото</button>
                : <span className="speaker-initials" aria-hidden>{speakerInitials(name)}</span>}
              <div>
                {row.tools}
                <h3><AnimatedField fieldKey={key + 'name'} /></h3>
                {(active || field(key + 'role')) && <p>{textField(key + 'role')}</p>}
                {(active || field(key + 'company')) && <div className="speaker-company">{textField(key + 'company')}</div>}
              </div>
            </div>
          </article>
        }}
      </OrderedItems>
    </div>
    {!!ids.length && (showNote || (active && !note)) && <p className="tour-example">{textField('site.excursions.example')}</p>}
  </section>
}

export function Excursions() {
  const { active } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const all = tourList(content)
  const cards = active ? all : all.filter(tour => tour.visible)
  return <div className="tours">
    <PageBlocks orderKey="site.excursions.blockOrder" inset frames={{ inner: nodes => <div className="editorial-wrap">{nodes}</div> }}>
      <Block id="intro" label="Заголовок и описание" frame="inner">
        <header className="editorial-hero tours-intro">
          <div className="editorial-hero__content">
            <h1><AnimatedField fieldKey="site.content.excursions.heading" heading delay={60} /></h1>
            <p className="editorial-hero__summary"><AnimatedField fieldKey="site.content.excursions.intro" delay={130} /></p>
            {(active || cards.length > 0) && blockVisible(content, 'site.excursions.blockOrder', 'registration') && <RegisterLink className="editorial-button" />}
          </div>
        </header>
      </Block>
      <Block id="list" label="Карточки экскурсий" frame="inner">
        {active && <AddTour cards={cards} />}
        {!cards.length && <p className="tour-empty">{textField('site.excursions.empty')}</p>}
        <div className="tour-list">
          <OrderedItems items={cards} id={tour => tour.slug} orderKey={tourOrderKey} label="Экскурсия" resolved>
            {(_, index, row) => <TourCard cards={cards} index={index} row={row} />}
          </OrderedItems>
        </div>
      </Block>
      <Block id="speakers" label="Спикеры" frame="inner">
        <Speakers cards={all} />
      </Block>
      <Block id="gallery" label="Как это было" frame="inner">
        <TourGallery />
      </Block>
      <Block id="registration" label="Предварительная запись">
        {(active || cards.length > 0) && <CrmForm form={excursionForm(content)} booking />}
      </Block>
    </PageBlocks>
  </div>
}

export function ExcursionPage() {
  const { slug } = useParams()
  const field = useSiteValue()
  const { active, busy, choose } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const cards = tourList(content)
  const tour = cards.find(item => item.slug === slug)
  if (!tour || (!active && !tour.visible)) return <NotFound />
  const key = tour.key
  const steps = tour.steps.map((_, i) => key + 'step.' + i).filter(id => active || field(id).trim())
  const description = active || !!field(key + 'description').trim()
  return <div className="tours tours-detail">
    <PageBlocks orderKey={key + 'blockOrder'} frames={{ inner: nodes => <div className="editorial-wrap">{nodes}</div> }}>
      <Block id="intro" label="Название и обложка" frame="inner">
        <Link to="/excursions" className="tour-back"><ArrowLeft size={18} aria-hidden />
          {active ? field('site.excursions.back') || 'Все экскурсии' : textField('site.excursions.back')}
        </Link>
        {active && <button type="button" className="tour-back-edit" aria-label="Изменить подпись возврата" disabled={busy}
          onClick={() => choose('site.excursions.back')}><Pencil size={15} aria-hidden /></button>}
        {active && !tour.visible && <span className="tour-hidden-note">Скрыта от посетителей</span>}
        <header className="tour-intro">
          <div>
            <h1><AnimatedField fieldKey={key + 'title'} heading delay={60} /></h1>
            {(active || field(key + 'summary').trim()) && <p><AnimatedField fieldKey={key + 'summary'} delay={130} /></p>}
            {blockVisible(content, key + 'blockOrder', 'registration') && <RegisterLink />}
          </div>
          <div className="tour-image">
            <SitePhoto fieldKey={key + 'cover'} src={field(key + 'cover')} alt={field(key + 'title')} />
          </div>
        </header>
      </Block>
      <Block id="program" label="Программа экскурсии" frame="inner">
        {(description || steps.length > 0) && <section className="tour-section tour-program">
          <h2><AnimatedField fieldKey="site.excursions.pointsHeading" heading /></h2>
          {description && <p><AnimatedField fieldKey={key + 'description'} /></p>}
          {steps.length > 0 && <ol>
            <OrderedItems items={steps} id={id => id} orderKey={key + 'stepOrder'} label="Этап">
              {(id, _, row) => <li {...row.props}>
                {row.grip || <span className="tour-index" aria-hidden>{number(row.position + 1)}</span>}
                <p><AnimatedField fieldKey={id} /></p>
              </li>}
            </OrderedItems>
          </ol>}
        </section>}
      </Block>
      <Block id="speakers" label="Спикеры" frame="inner">
        <Speakers cards={cards} tour={tour} />
      </Block>
      <Block id="gallery" label="Как это было" frame="inner">
        <TourGallery key={tour.slug} tour={tour} />
      </Block>
      <Block id="registration" label="Предварительная запись">
        <CrmForm form={excursionForm(content, tour.slug)} booking topic={tour.title} />
      </Block>
    </PageBlocks>
  </div>
}

