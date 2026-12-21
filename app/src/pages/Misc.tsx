import { useRef } from 'react'
import { AnimatedField, AnimatedText } from '@/components/site/WordReveal'
import type { CareerFormHandle } from '@/components/site/LeadForm'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { careerVacancies, type CareerVacancy } from '@/lib/vacancies'
import { AddVacancy, VacancyControls } from '@/components/site/VacancyEditor'
import { useSiteSnapshot } from '@/lib/site-cms'
import { Link } from 'react-router'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Copy, Mail, Phone } from 'lucide-react'
import { SitePhoto } from '@/components/site/SitePhoto'
import { toast } from 'sonner'
import './Contacts.css'
import { useContent } from '@/lib/content'
import { EditableBlock, LeadForm, PageHeader } from '@/components/site/ui'

/* ===================== ЭКСКУРСИИ ===================== */

export function Excursions() {
  const { t, set, editing, get } = useContent()
  const points = get('excursions.points') as string[]

  return (
    <div className="editorial-body">
      <PageHeader
        title={<AnimatedField fieldKey={contentKey('excursions.heading')} heading delay={60} />}
        text={<AnimatedField fieldKey={contentKey('excursions.intro')} delay={180} />}
        media={{ src: t('excursions.image'), path: 'excursions.image' }}
        action={{ to: '/contacts', label: textField('site.excursions.signUp') }}
      />
      <EditableBlock bid="pg-excursions" noPad sizeControl={false} defaultAnim="none" className="editorial-wrap editorial-section">
        <h2 className="editorial-title editorial-title--center"><AnimatedField fieldKey="site.excursions.pointsHeading" heading /></h2>
        <div className="grid gap-8 md:grid-cols-[1.3fr_1fr]">
          <div>
            <ul className="mt-6 grid gap-4">
              {points.map((p, i) => (
                <li key={i} className="editorial-body__panel px-5 py-5 md:px-7">
                  <AnimatedText path={`excursions.points.${i}`} as="span" value={p} onChange={(v) => set(`excursions.points.${i}`, v)} editing={editing} multiline className="text-lg font-semibold leading-tight tracking-tight" />
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="rounded-3xl bg-[#111311] p-8 text-white">
              <h3 className="text-3xl font-semibold tracking-tight"><AnimatedField fieldKey="site.excursions.bookingHeading" heading /></h3>
              <AnimatedText path={'excursions.note'}
                as="p"
                value={t('excursions.note')}
                onChange={(v) => set('excursions.note', v)}
                editing={editing}
                multiline
                className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/70"
              />
              <Link to="/contacts" className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#1813F1] px-6 py-3.5 text-xs font-bold tracking-wider transition-colors hover:bg-[#100DC9]">{textField('site.excursions.signUp')}{' '}<ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </EditableBlock>
      <div className="border-t border-[#E4E4E0]">
        <LeadForm compact />
      </div>
    </div>
  )
}

/* ===================== КАРЬЕРА ===================== */

const careerButton = 'inline-flex items-center gap-2 cursor-pointer rounded-full bg-[#16150F] px-5 py-3 text-xs font-bold tracking-wider text-white transition-colors hover:bg-[#1813F1]'

function VacancyActions({ vacancy, onCall }: { vacancy: CareerVacancy; onCall: () => void }) {
  const field = useSiteValue()
  const inline = useInlineEditing()
  const { editing, set } = useContent()
  const path = vacancy.path + '.applyUrl'
  const url = vacancy.archived ? undefined : vacancy.href
  const label = (key: string) => field(key) + ' — ' + vacancy.title
  const apply = <>{textField('site.career.apply')}<ArrowUpRight size={15} aria-hidden /></>
  return <div className="flex w-full flex-wrap items-center gap-x-5 gap-y-2">
    {url && (inline.active || editing
      ? <span className={careerButton} data-no-text-link>{apply}</span>
      : <a className={careerButton} href={url} target="_blank" rel="noopener noreferrer"
          aria-label={label('site.career.apply') + ' (в новой вкладке)'}>{apply}</a>)}
    <button type="button" aria-controls="lead-form" aria-label={label('site.career.callback')} onClick={onCall}
      className={url ? 'cursor-pointer py-3 text-sm font-semibold underline underline-offset-4 hover:text-[#1813F1]' : careerButton}>
      {textField('site.career.callback')}
    </button>
    {inline.active && <button type="button" disabled={inline.busy} onClick={() => inline.choose(contentKey(path))}
      className="cursor-pointer py-3 text-sm font-semibold text-[#1813F1] hover:underline">
      {vacancy.href ? 'Изменить ссылку' : '+ Добавить ссылку на вакансию'}
    </button>}
    {editing && <label className="w-full text-sm">Ссылка на вакансию
      <input className="mt-1 w-full rounded-lg border bg-white p-2" inputMode="url" placeholder="https://hh.ru/vacancy/…"
        value={vacancy.applyUrl ?? ''} onChange={event => set(path, event.target.value)} />
      {vacancy.applyUrl?.trim() && !url && <span role="alert">Укажите прямую HTTPS-ссылку на вакансию.</span>}
    </label>}
  </div>
}

export function Career() {
  const field = useSiteValue()
  const careerForm = useRef<CareerFormHandle>(null)
  const { set, editing, content, pushItem, removeAt } = useContent()
  const inline = useInlineEditing()
  const snapshot = useSiteSnapshot()
  const cards = careerVacancies(snapshot.content, content.career.items, snapshot.hhJobs)
  const items = inline.active || editing ? cards : cards.filter(v => v.visible)

  return (
    <div className="editorial-body">
      <PageHeader
        title={<AnimatedField fieldKey={contentKey('career.heading')} heading delay={60} />}
        text={<AnimatedField fieldKey={contentKey('career.intro')} delay={180} />}
      />
      {(items.length > 0 || inline.active || editing) && <EditableBlock bid="pg-career" noPad sizeControl={false} defaultAnim="none" className="editorial-wrap pb-20 md:pb-32">
        {inline.active && <AddVacancy cards={cards} />}
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((v, position) => {
            const i = v.id
            const wide = position === 0 && items.length % 2 === 1
            return <div key={i} id={'vacancy-' + i} tabIndex={inline.active ? -1 : undefined}
              className={'vacancy-card' + (wide ? ' md:col-span-2' : '')} data-hidden={!v.visible || undefined}>
              <div className="editorial-body__panel relative flex h-full flex-col items-start justify-between gap-6 px-6 py-7 md:px-9 md:py-10">
                {inline.active && <VacancyControls cards={cards} position={position} />}
                <div className="min-w-0 max-w-2xl">
                  <AnimatedText path={`career.items.${i}.title`} as="h2" value={v.title} onChange={(val) => set(`career.items.${i}.title`, val)} editing={editing} className="text-2xl font-semibold leading-tight tracking-tight md:text-3xl" />
                  <AnimatedText path={`career.items.${i}.text`} as="p" value={v.text} onChange={(val) => set(`career.items.${i}.text`, val)} editing={editing} multiline className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-[#50544f]" />
                </div>
                <VacancyActions vacancy={v} onCall={() => careerForm.current?.apply(v.title)} />
                {editing && (
                  <button onClick={() => removeAt('career.items', Number(i))} className="absolute right-3 top-3 cursor-pointer text-xs font-bold text-[#F44B43] hover:underline">Удалить</button>
                )}
              </div>
            </div>
          })}
        </div>
        {editing && (
          <button onClick={() => pushItem('career.items', { title: field('site.career.newTitle'), text: field('site.career.newText') })} className="mt-6 cursor-pointer rounded-full border border-dashed border-[#16150F]/30 px-6 py-3 text-sm font-bold tracking-wider text-[#16150F]/60 hover:border-[#1813F1] hover:text-[#1813F1]">
            + Добавить вакансию
          </button>
        )}
      </EditableBlock>}
      <LeadForm careerRef={careerForm} />
    </div>
  )
}

/* ===================== КОНТАКТЫ ===================== */

const YANDEX_ORG_ID = '30679927296'

export function Contacts() {
  const field = useSiteValue()
  const { t, set, editing } = useContent()
  const { active } = useInlineEditing()
  const editingPage = active || editing
  const mapUrl = 'https://yandex.ru/maps/org/' + YANDEX_ORG_ID + '/'
  const links = {
    phone: 'tel:' + t('contacts.phone').replace(/[^+\d]/g, ''),
    email: 'mailto:' + t('contacts.email'),
    address: mapUrl,
    hours: undefined,
  }
  async function copyContact(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.success('Скопировано')
    } catch { toast.error('Не удалось скопировать. Выделите текст вручную.') }
  }

  function detail(key: keyof typeof links, delay: number) {
    const href = links[key]
    const path = 'contacts.' + key
    const value = t(path)
    const Icon = key === 'phone' ? Phone : key === 'email' ? Mail : null
    const displayValue = key === 'address' && !editingPage
      ? value.replace(/(^|\s)(с\.|ул\.|д\.) /gu, '$1$2\u00a0') : value
    const text = <AnimatedText as="span" path={path} value={displayValue}
      onChange={v => set(path, v)} editing={editing} delay={delay + 50} />
    return <div className={'contacts-line contacts-' + key}>
      <dt>
        <AnimatedField fieldKey={'site.contacts.' + key + 'Label'} delay={delay} />
        {key === 'phone' && (
          <a className="contacts-action" href="#lead-form" onClick={event => {
            if (editingPage) { event.preventDefault(); return }
            if (event.ctrlKey || event.metaKey || event.shiftKey) return
            event.preventDefault()
            document.getElementById('lead-form')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
            if (matchMedia('(pointer: fine)').matches) document.getElementById('lead-phone')?.focus({ preventScroll: true })
          }}>{textField('site.contacts.callback')} <ArrowDownRight aria-hidden size={16} /></a>
        )}
      </dt>
      <dd className={Icon ? 'contacts-pill' : undefined}>
        {href && !editingPage ? (
          <a href={href}>
            {text}
            {Icon && <span className="contacts-direct"><Icon size={20} strokeWidth={1.7} aria-hidden /></span>}
          </a>
        ) : text}
        {!editingPage && Icon && (
          <button type="button" onClick={() => void copyContact(value)} aria-label={'Скопировать ' + value} title="Скопировать">
            <Copy size={19} strokeWidth={1.7} aria-hidden />
          </button>
        )}
      </dd>
    </div>
  }

  return (
    <div className="contacts-page editorial-dark">
      <EditableBlock bid="pg-contacts" noPad sizeControl={false} defaultAnim="none" className="contacts-wrap">
        <header className="contacts-intro">
          <h1 className="contacts-title">
            <AnimatedField fieldKey="site.contacts.invite" heading delay={60} />{' '}
            <AnimatedField fieldKey="site.contacts.project" heading delay={200} />
          </h1>
        </header>
        <div className="contacts-hero">
          <div className="contacts-photo">
            <SitePhoto fieldKey="site.contacts.photo" src={field('site.contacts.photo')}
              alt="Сборка объёмной буквы в мастерской" fetchPriority="high" />
          </div>
          <div className="contacts-details">
            <dl className="contacts-info">{detail('phone', 180)}{detail('email', 260)}</dl>
            <dl className="contacts-location">{detail('address', 180)}{detail('hours', 240)}</dl>
          </div>
        </div>
        <div className="contacts-grid">
          <section className="contacts-request" id="lead-form">
            <h2><span aria-hidden="true">01/</span><AnimatedField fieldKey="form.heading" heading /></h2>
            <LeadForm project />
          </section>
          <section className="contacts-map">
            <h2><span aria-hidden="true">02/</span><AnimatedField fieldKey="site.contacts.mapHeading" heading /></h2>
            <iframe title={'Реклама59 на Яндекс Картах — ' + t('contacts.address')}
              src={'https://yandex.ru/map-widget/v1/?z=12&ol=biz&oid=' + YANDEX_ORG_ID}
              loading="lazy" allowFullScreen />
            <a href={mapUrl} target="_blank" rel="noopener noreferrer">
              {textField('site.contacts.mapLink')} <ArrowUpRight size={20} aria-hidden />
            </a>
            <div className="contacts-visit">
              <p><AnimatedField fieldKey={contentKey('contacts.note')} /></p>
              <Link to="/excursions">{textField('site.shared.excursions')} <ArrowUpRight size={18} aria-hidden /></Link>
            </div>
          </section>
        </div>
      </EditableBlock>
    </div>
  )
}

/* ===================== 404 ===================== */

export function NotFound() {
  const field = useSiteValue()
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-5 pt-16 text-center">
      <h1
        aria-label={field('site.missing.code')}
        className="font-display text-[clamp(4rem,18vw,10rem)] font-extrabold leading-none"
        style={{ WebkitTextStroke: '3px #1813F1', color: 'transparent' }}
      ><AnimatedField fieldKey="site.missing.code" heading /></h1>
      <p className="mt-4 text-[#6B675C]"><AnimatedField fieldKey="site.missing.message" /></p>
      <Link to="/" className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#16150F] px-7 py-4 text-sm font-bold tracking-wider text-white transition-colors hover:bg-[#1813F1]">{textField('site.missing.back')}{' '}<ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  )
}
