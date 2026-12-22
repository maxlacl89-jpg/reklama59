import { blockVisible } from '@/lib/page-blocks'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { OrderedItems, type OrderRow } from '@/components/site/OrderedItems'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Maximize2, Pencil, X } from 'lucide-react'
import { AnimatedField } from '@/components/site/WordReveal'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { CrmForm } from '@/components/site/CrmForm'
import { excursionForm } from '@/data/crm-forms'
import { tourGallery, tourKey, type Speaker, type Tour } from '@/data/excursions'
import { AddTour, TourControls, TourSpeakers } from '@/components/site/TourEditor'
import { orderedIds } from '@/lib/item-order'
import { speakerIds, tourList, tourOrderKey, type TourCardData } from '@/lib/tours'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { NotFound } from './Misc'
import './Excursions.css'

const number = (n: number) => String(n).padStart(2, '0')

function RegisterLink() {
  const { active } = useInlineEditing()
  return <a className="tour-register" href="#lead-form" onClick={event => {
    event.preventDefault()
    if (!active) document.getElementById('lead-form')?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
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

function Speakers({ ids, tour }: { ids: Speaker[]; tour?: TourCardData }) {
  const field = useSiteValue()
  const { active } = useInlineEditing()
  if (!ids.length && !active) return null
  return <section className="tour-section">
    <h2><AnimatedField fieldKey="site.excursions.speakers" heading /></h2>
    {active && tour && <TourSpeakers tour={tour} />}
    <div className="tour-speakers">
      <OrderedItems items={ids} id={id => id} label="Спикер"
        orderKey={tour ? tourKey(tour.slug) + 'speakers' : 'site.excursions.speakerOrder'}>
        {(id, _, row) => {
          const key = 'site.speaker.' + id + '.'
          return <article {...row.props}>
            <SitePhoto fieldKey={key + 'photo'} src={field(key + 'photo')} alt={field(key + 'name')} loading="lazy" />
            <div>
              {row.grip}
              <h3><AnimatedField fieldKey={key + 'name'} /></h3>
              <p>{textField(key + 'role')}</p>
              <span>{textField(key + 'company')}</span>
            </div>
          </article>
        }}
      </OrderedItems>
    </div>
    {(active || field('site.excursions.example')) && <p className="tour-example">{textField('site.excursions.example')}</p>}
  </section>
}

function Gallery({ tour }: { tour?: Tour }) {
  const field = useSiteValue()
  const { active } = useInlineEditing()
  const [index, setIndex] = useState(0)
  const { content } = useSiteSnapshot()
  const prefix = tour ? tourKey(tour.slug) : 'site.excursions.'
  const orderKey = prefix + 'galleryOrder'
  const keys = orderedIds(content, orderKey, (tour?.gallery ?? tourGallery).map((_, i) => prefix + 'gallery.' + i))
  const step = (direction: number) => setIndex(value => (value + direction + keys.length) % keys.length)
  const label = (i: number) => field('site.excursions.gallery') + ' · ' + (i + 1) + ' из ' + keys.length
  return <section className="tour-section tour-gallery">
    <h2><AnimatedField fieldKey="site.excursions.gallery" heading /></h2>
    <Dialog.Root>
      <div className="tour-photos">
        <OrderedItems items={keys} orderKey={orderKey} label="Фото" id={key => key} resolved>
          {(key, i, row) => {
            const image = <SitePhoto fieldKey={key} src={field(key)} alt={label(i)} loading="lazy" />
            return active ? <div {...row.props} className="tour-image">{image}{row.grip}</div> :
              <Dialog.Trigger key={key} className="tour-image" onClick={() => setIndex(i)} aria-label={'Открыть фото ' + (i + 1)}>
                {image}<Maximize2 size={20} aria-hidden />
              </Dialog.Trigger>
          }}
        </OrderedItems>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="tour-overlay" data-lenis-prevent>
          <Dialog.Content className="tour-viewer" aria-describedby={undefined} onKeyDown={event => {
            if (event.key === 'ArrowLeft') step(-1)
            if (event.key === 'ArrowRight') step(1)
          }}>
            <Dialog.Title aria-live="polite">{label(index)}</Dialog.Title>
            <Dialog.Close aria-label="Закрыть"><X /></Dialog.Close>
            <SitePhoto src={field(keys[index])} fieldKey={keys[index]} alt={label(index)} />
            <button type="button" onClick={() => step(-1)} aria-label="Предыдущее фото"><ArrowLeft /></button>
            <button type="button" onClick={() => step(1)} aria-label="Следующее фото"><ArrowRight /></button>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  </section>
}

export function Excursions() {
  const { active } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const all = tourList(content)
  const cards = active ? all : all.filter(tour => tour.visible)
  const ids = active ? speakerIds : speakerIds.filter(id => cards.some(tour => tour.speakers.includes(id)))
  return <div className="tours">
    <PageBlocks orderKey="site.excursions.blockOrder" frames={{ inner: nodes => <div className="editorial-wrap">{nodes}</div> }}>
      <Block id="intro" label="Заголовок и описание" frame="inner">
        <header className="tours-intro">
          <h1><AnimatedField fieldKey="site.content.excursions.heading" heading delay={60} /><sup aria-hidden>({number(cards.length)})</sup></h1>
          <div>
            <p><AnimatedField fieldKey="site.content.excursions.intro" delay={130} /></p>
            {(active || cards.length > 0) && blockVisible(content, 'site.excursions.blockOrder', 'registration') && <RegisterLink />}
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
        {(active || cards.length > 0) && <Speakers ids={ids} />}
      </Block>
      <Block id="gallery" label="Как это было" frame="inner">
        {(active || cards.length > 0) && <Gallery />}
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
  const tour = tourList(content).find(item => item.slug === slug)
  if (!tour || (!active && !tour.visible)) return <NotFound />
  const key = tour.key
  const steps = tour.steps.map((_, i) => key + 'step.' + i).filter(id => active || field(id).trim())
  const description = active || !!field(key + 'description').trim()
  return <div className="tours">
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
        <Speakers ids={tour.speakers} tour={tour} />
      </Block>
      <Block id="gallery" label="Как это было" frame="inner">
        <Gallery tour={tour} />
      </Block>
      <Block id="registration" label="Предварительная запись">
        <CrmForm form={excursionForm(content, tour.slug)} booking topic={tour.title} />
      </Block>
    </PageBlocks>
  </div>
}

