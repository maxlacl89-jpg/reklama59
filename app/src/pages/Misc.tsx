import { textField, contentField } from '@/components/site/InlineField'
import { useSiteValue } from '@/lib/site-fields'
import { Link } from 'react-router'
import { ArrowRight, Clock, Mail, MapPin, Phone } from 'lucide-react'
import EditableText from '@/components/EditableText'
import { useContent } from '@/lib/content'
import type { Article } from '@/data/content'
import { EditableBlock, LeadForm, PageHeader, Reveal } from '@/components/site/ui'

/* ===================== ЭКСКУРСИИ ===================== */

export function Excursions() {
  const { t, set, editing, get } = useContent()
  const points = get('excursions.points') as string[]

  return (
    <div className="editorial-body">
      <PageHeader
        title={contentField('excursions.heading')}
        text={contentField('excursions.intro')}
        media={{ src: t('excursions.image'), path: 'excursions.image' }}
        action={{ to: '/contacts', label: textField('site.excursions.signUp') }}
      />
      <EditableBlock bid="pg-excursions" noPad sizeControl={false} className="editorial-wrap editorial-section">
        <h2 className="editorial-title editorial-title--center">{textField('site.excursions.pointsHeading')}</h2>
        <div className="grid gap-8 md:grid-cols-[1.3fr_1fr]">
          <div>
            <ul className="mt-6 grid gap-4">
              {points.map((p, i) => (
                <li key={i} className="editorial-body__panel px-5 py-5 md:px-7">
                  <EditableText path={`excursions.points.${i}`} as="span" value={p} onChange={(v) => set(`excursions.points.${i}`, v)} editing={editing} multiline className="text-lg font-semibold leading-tight tracking-tight" />
                </li>
              ))}
            </ul>
          </div>
          <Reveal>
            <div className="rounded-3xl bg-[#111311] p-8 text-white">
              <h3 className="text-3xl font-semibold tracking-tight">{textField('site.excursions.bookingHeading')}</h3>
              <EditableText path={'excursions.note'}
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
          </Reveal>
        </div>
      </EditableBlock>
      <div className="border-t border-[#E4E4E0]">
        <LeadForm compact />
      </div>
    </div>
  )
}

/* ===================== КАРЬЕРА ===================== */

export function Career() {
  const field = useSiteValue()
  const { set, editing, get, pushItem, removeAt } = useContent()
  const items = get('career.items') as { title: string; text: string }[]

  return (
    <div className="editorial-body">
      <PageHeader title={contentField('career.heading')} text={contentField('career.intro')} />
      <EditableBlock bid="pg-career" noPad sizeControl={false} className="editorial-wrap pb-20 md:pb-32">
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((v, i) => (
            <Reveal key={i}>
              <div className="editorial-body__panel relative flex h-full flex-col items-start justify-between gap-6 px-6 py-7 md:px-9 md:py-10">
                <div className="min-w-0">
                  <EditableText path={`career.items.${i}.title`} as="h2" value={v.title} onChange={(val) => set(`career.items.${i}.title`, val)} editing={editing} className="text-2xl font-semibold leading-tight tracking-tight md:text-3xl" />
                  <EditableText path={`career.items.${i}.text`} as="p" value={v.text} onChange={(val) => set(`career.items.${i}.text`, val)} editing={editing} multiline className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-[#50544f]" />
                </div>
                <Link to="/contacts" className="shrink-0 rounded-full bg-[#16150F] px-5 py-3 text-xs font-bold tracking-wider text-white transition-colors hover:bg-[#1813F1]">{textField('site.career.apply')}</Link>
                {editing && (
                  <button onClick={() => removeAt('career.items', i)} className="absolute right-3 top-3 cursor-pointer text-xs font-bold text-[#F44B43] hover:underline">Удалить</button>
                )}
              </div>
            </Reveal>
          ))}
        </div>
        {editing && (
          <button onClick={() => pushItem('career.items', { title: field('site.career.newTitle'), text: field('site.career.newText') })} className="mt-6 cursor-pointer rounded-full border border-dashed border-[#16150F]/30 px-6 py-3 text-sm font-bold tracking-wider text-[#16150F]/60 hover:border-[#1813F1] hover:text-[#1813F1]">
            + Добавить вакансию
          </button>
        )}
      </EditableBlock>
      <div className="border-t border-[#E4E4E0]">
        <LeadForm compact />
      </div>
    </div>
  )
}

/* ===================== СТАТЬИ ===================== */

export function Articles() {
  const field = useSiteValue()
  const { set, editing, get, pushItem, removeAt } = useContent()
  const items = get('articles.items') as Article[]

  return (
    <div className="editorial-body">
      <PageHeader title={contentField('articles.heading')} text={contentField('articles.intro')} />
      <EditableBlock bid="pg-articles" noPad sizeControl={false} className="editorial-wrap pb-20 md:pb-32">
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((a, i) => (
            <Reveal key={i}>
              <article className="editorial-body__panel relative flex h-full flex-col p-6 md:p-9">
                <div className="flex items-center gap-3 text-xs font-bold tracking-[0.2em]">
                  <span className="rounded-full bg-[#1813F1]/10 px-3 py-1 text-[#1813F1]">
                    <EditableText path={`articles.items.${i}.tag`} as="span" value={a.tag} onChange={(v) => set(`articles.items.${i}.tag`, v)} editing={editing} />
                  </span>
                  <EditableText path={`articles.items.${i}.date`} as="span" value={a.date} onChange={(v) => set(`articles.items.${i}.date`, v)} editing={editing} className="text-[#16150F]/40" />
                </div>
                <EditableText path={`articles.items.${i}.title`} as="h2" value={a.title} onChange={(v) => set(`articles.items.${i}.title`, v)} editing={editing} multiline className="mt-6 text-2xl font-semibold leading-tight tracking-tight md:text-3xl" />
                <EditableText path={`articles.items.${i}.text`} as="p" value={a.text} onChange={(v) => set(`articles.items.${i}.text`, v)} editing={editing} multiline className="mt-3 flex-1 whitespace-pre-wrap text-base leading-relaxed text-[#50544f]" />
                {editing && (
                  <button onClick={() => removeAt('articles.items', i)} className="absolute right-3 top-3 cursor-pointer text-xs font-bold text-[#F44B43] hover:underline">Удалить</button>
                )}
              </article>
            </Reveal>
          ))}
        </div>
        {editing && (
          <button onClick={() => pushItem('articles.items', { tag: field('site.articles.newTag'), date: field('site.articles.newDate'), title: field('site.articles.newTitle'), text: field('site.articles.newText') })} className="mt-6 cursor-pointer rounded-full border border-dashed border-[#16150F]/30 px-6 py-3 text-sm font-bold tracking-wider text-[#16150F]/60 hover:border-[#1813F1] hover:text-[#1813F1]">
            + Добавить статью
          </button>
        )}
      </EditableBlock>
    </div>
  )
}

/* ===================== КОНТАКТЫ ===================== */

export function Contacts() {
  const field = useSiteValue()
  const { t, set, editing } = useContent()
  const rows = [
    { icon: Phone, label: field('site.contacts.phoneLabel'), value: t('contacts.phone'), href: `tel:${t('contacts.phone').replace(/[^+\d]/g, '')}` },
    { icon: Mail, label: field('site.contacts.emailLabel'), value: t('contacts.email'), href: `mailto:${t('contacts.email')}` },
    { icon: MapPin, label: field('site.contacts.addressLabel'), value: t('contacts.address'), href: undefined },
    { icon: Clock, label: field('site.contacts.hoursLabel'), value: t('contacts.hours'), href: undefined },
  ] as const

  return (
    <div className="editorial-body">
      <PageHeader title={textField('site.contacts.heading')} text={contentField('contacts.note')} />
      <EditableBlock bid="pg-contacts" noPad sizeControl={false} className="editorial-wrap pb-20 md:pb-32">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {rows.map(({ icon: Icon, label, value, href }, i) => (
            <Reveal key={i}>
              <div className="editorial-body__panel flex h-full min-w-0 items-center gap-4 px-5 py-6 md:gap-6 md:px-8 md:py-9">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1813F1]/10 text-[#1813F1]">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-bold tracking-[0.2em] text-[#16150F]/40">{textField(['site.contacts.phoneLabel','site.contacts.emailLabel','site.contacts.addressLabel','site.contacts.hoursLabel'][i], label)}</span>
                  <EditableText path={`contacts.${['phone', 'email', 'address', 'hours'][i]}`}
                    as={href && !editing ? 'a' : 'span'}
                    href={href}
                    value={value}
                    onChange={(v) => set(`contacts.${['phone', 'email', 'address', 'hours'][i]}`, v)}
                    editing={editing}
                    className="mt-1 block break-words text-lg font-semibold tracking-tight md:text-2xl"
                  />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </EditableBlock>
      <div className="border-t border-[#E4E4E0]">
        <LeadForm />
      </div>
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
      >{textField('site.missing.code')}</h1>
      <p className="mt-4 text-[#6B675C]">{textField('site.missing.message')}</p>
      <Link to="/" className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#16150F] px-7 py-4 text-sm font-bold tracking-wider text-white transition-colors hover:bg-[#1813F1]">{textField('site.missing.back')}{' '}<ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  )
}
