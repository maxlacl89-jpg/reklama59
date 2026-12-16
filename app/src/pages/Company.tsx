import { AnimatedField, AnimatedText, WordReveal } from '@/components/site/WordReveal'
import { RollingFact } from '@/components/site/RollingFact'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, ArrowUpRight, FileText } from 'lucide-react'
import EditableText from '@/components/EditableText'
import { useContent } from '@/lib/content'
import type { DocItem, HistoryItem, ReqItem } from '@/data/content'
import { LeadForm, Reveal, EditableBlock } from '@/components/site/ui'

import { useRef, useState, type ComponentProps } from 'react'
import { motion, useInView, useScroll, useTransform } from 'framer-motion'
import { SitePhoto } from '@/components/site/SitePhoto'
import './Company.css'

function CompanyPhoto({ className = '', ...photo }: ComponentProps<typeof SitePhoto>) {
  const frame = useRef<HTMLDivElement>(null)
  const { active } = useInlineEditing()
  const visible = useInView(frame, { once: true, margin: '0px 0px -3% 0px' })
  const { scrollYProgress } = useScroll({
    target: frame, offset: ['start end', 'end start'], trackContentSize: true,
  })
  const transform = useTransform(scrollYProgress, progress => {
    const height = frame.current?.clientHeight ?? 0
    const viewport = window.innerHeight
    // Allow for the part of the 20% travel visible when a short frame is fully on screen.
    const scale = Math.max(1.05, 1.01 + 0.2 * (viewport - height) / (viewport + height))
    return `translate3d(0, ${(progress - 0.5) * 20}%, 0) scale(${scale})`
  })

  return (
    <div ref={frame} className={`company-photo ${className}`} data-visible={visible || active}>
      <motion.div className="company-photo-layer" style={{ transform }}>
        <SitePhoto key={photo.src} {...photo} />
      </motion.div>
    </div>
  )
}

function CompanyProjects() {
  const field = useSiteValue()
  const [index, setIndex] = useState(0)
  const slides = [
    { src: field('site.company.cover'), title: 'Стела «СИБУР»', slug: 'sibur' },
    { src: '/projects/ohara/1.jpg', title: 'Оформление сети «Охара»', slug: 'ohara' },
    { src: '/projects/krasnaya/1.jpg', title: '«Красная машина»', slug: 'krasnaya' },
    { src: '/projects/may9/1.jpg', title: 'Арт-объект ко Дню Победы', slug: 'may9' },
  ]
  const slide = slides[index]
  function move(step: number) {
    setIndex(current => (current + step + slides.length) % slides.length)
  }

  return (
      <section className="company-gallery" aria-label="Наши работы" aria-roledescription="Карусель">
        <CompanyPhoto fieldKey={index === 0 ? 'site.company.cover' : undefined}
          src={slide.src} alt={slide.title} fetchPriority="high" />
        <div className="company-controls">
          <div aria-live="polite" aria-atomic="true">
            <small>0{index + 1} / 0{slides.length}</small>
            <Link to={`/projects/${slide.slug}`} key={slide.slug}><WordReveal text={slide.title} heading /><ArrowUpRight /></Link>
          </div>
          <button type="button" onClick={() => move(-1)} aria-label="Предыдущая работа"><ArrowLeft /></button>
          <button type="button" onClick={() => move(1)} aria-label="Следующая работа"><ArrowRight /></button>
        </div>
      </section>
  )
}

function CompanyIntro() {
  const field = useSiteValue()
  return (
    <header className="company-intro">
      <h1 className="company-title">
        <span><AnimatedField fieldKey="site.company.heroLine" heading delay={60} /></span>{' '}
        <span><AnimatedField fieldKey="site.company.heroEnd" heading delay={200} /></span>
      </h1>
      <CompanyPhoto className="company-hero-photo" fieldKey="site.company.workshopPhoto"
        src={field('site.company.workshopPhoto')} alt="Сборка объёмной буквы в мастерской" fetchPriority="high" />
      <div className="company-summary">
        <h2><AnimatedField fieldKey={contentKey('company.heading')} heading /></h2>
        <div>
          <p><AnimatedField fieldKey="site.company.intro" /></p>
          <Link to="/projects">{textField('site.company.projectsLink')}<ArrowUpRight /></Link>
        </div>
      </div>
    </header>
  )
}

function CompanyStats() {
  return (
    <dl className="company-stats">
      {['years', 'projects', 'regions'].map(key => (
        <RollingFact key={key} fieldKey={`site.company.${key}`} labelKey={`site.company.${key}Label`} />
      ))}
    </dl>
  )
}

function Section({ id, titleKey, children }: { id: string; titleKey: string; children: React.ReactNode }) {
  return (
    <EditableBlock id={id} bid={`pg-company-${id}`} noPad sizeControl={false} className={`editorial-body__section scroll-mt-24 border-t border-[#E4E4E0] company-${id}`}>
      <div className="editorial-wrap">
        <h2 className="editorial-body__heading">
          <AnimatedField fieldKey={titleKey} heading />
        </h2>
        <div className="mt-8">{children}</div>
      </div>
    </EditableBlock>
  )
}

export default function Company() {
  const field = useSiteValue()
  const { t, set, editing, get, pushItem, removeAt } = useContent()
  const history = get('company.history') as HistoryItem[]
  const partners = get('company.partners') as string[]
  const docs = get('company.docs') as DocItem[]
  const requisites = get('company.requisites') as ReqItem[]
  const vacancies = get('company.vacancies') as { title: string; text: string }[]

  return (
    <div className="editorial-body company-page">
      <CompanyIntro />

      <CompanyProjects />
      <Section id="about" titleKey="site.company.aboutHeading">
        <AnimatedText path="company.about"
          as="div"
          value={t('company.about')}
          onChange={(v) => set('company.about', v)}
          editing={editing}
          multiline
          className="editorial-copy max-w-[65ch] whitespace-pre-wrap"
        />
        <h2 className="company-process"><AnimatedField fieldKey="site.company.processHeading" heading /></h2>
        <div className="company-services">
          {['site.company.workshop', 'site.company.installers', 'site.company.studio'].map((key, i) => (
            <div key={i} className="editorial-body__panel p-6 md:p-8">
              <CompanyPhoto loading="lazy" alt={field(key)} fieldKey={`site.company.processPhoto${i}`}
                src={field(`site.company.processPhoto${i}`)} />
              <h3 className="mt-5 text-2xl font-semibold leading-tight tracking-tight"><AnimatedField fieldKey={key} heading /></h3>
              <p className="mt-2 text-base text-[#50544f]"><AnimatedField fieldKey={key + 'Note'} delay={90} /></p>
            </div>
          ))}
        </div>
      </Section>

      <CompanyStats />

      {/* История */}
      <Section id="history" titleKey={contentKey('company.historyHeading')}>
        <div className="grid gap-0">
          {history.map((h, i) => (
            <div key={i} className="company-event relative">
              <AnimatedText path={`company.history.${i}.year`}
                as="span"
                value={h.year}
                onChange={(v) => set(`company.history.${i}.year`, v)}
                editing={editing}
                className="font-display text-2xl font-extrabold text-[#1813F1]"
              />
              <AnimatedText path={`company.history.${i}.text`}
                as="p"
                value={h.text}
                onChange={(v) => set(`company.history.${i}.text`, v)}
                editing={editing}
                multiline
                className="max-w-2xl text-[15px] leading-relaxed text-[#6B675C]"
              />
              {editing && (
                <button onClick={() => removeAt('company.history', i)} className="absolute right-0 top-5 cursor-pointer text-xs font-bold text-[#F44B43] hover:underline">
                  Удалить
                </button>
              )}
            </div>
          ))}
        </div>
        {editing && (
          <button
            onClick={() => pushItem('company.history', { year: '2027', text: field('site.company.historyDefault') })}
            className="mt-6 cursor-pointer rounded-full border border-dashed border-[#16150F]/30 px-6 py-3 text-sm font-bold tracking-wider text-[#16150F]/60 hover:border-[#1813F1] hover:text-[#1813F1]"
          >
            + Добавить событие
          </button>
        )}
      </Section>

      {/* Партнёры */}
      <Section id="partners" titleKey={contentKey('company.partnersHeading')}>
        <div className="company-clients">
          {partners.map((p, i) => (
            <Reveal key={i}>
              <div className="company-client">
                <EditableText path={`company.partners.${i}`} as="span" value={p} onChange={(v) => set(`company.partners.${i}`, v)} editing={editing} className="text-center" />
                {editing && (
                  <button onClick={() => removeAt('company.partners', i)} className="absolute -right-1.5 -top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-[#F44B43] text-[10px] font-bold text-white">×</button>
                )}
              </div>
            </Reveal>
          ))}
        </div>
        {editing && (
          <button onClick={() => pushItem('company.partners', 'Новый партнёр')} className="mt-5 cursor-pointer rounded-full border border-dashed border-[#16150F]/30 px-6 py-3 text-sm font-bold tracking-wider text-[#16150F]/60 hover:border-[#1813F1] hover:text-[#1813F1]">
            + Добавить партнёра
          </button>
        )}
      </Section>

      {/* Документы */}
      <Section id="docs" titleKey={contentKey('company.docsHeading')}>
        <div className="grid gap-3 sm:grid-cols-2">
          {docs.map((d, i) => (
            <Reveal key={i}>
              <div className="relative flex items-center gap-4 rounded-2xl border border-[#E4E4E0] bg-white px-5 py-4 transition-colors hover:border-[#1813F1]/50">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1813F1]/10 text-[#1813F1]">
                  <FileText className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <EditableText path={`company.docs.${i}.name`} as="span" value={d.name} onChange={(v) => set(`company.docs.${i}.name`, v)} editing={editing} className="text-sm font-semibold text-[#16150F]" />
                {editing && (
                  <button onClick={() => removeAt('company.docs', i)} className="absolute right-3 top-3 cursor-pointer text-xs font-bold text-[#F44B43]">×</button>
                )}
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Реквизиты */}
      <Section id="requisites" titleKey={contentKey('company.reqHeading')}>
        <Reveal>
          <div className="overflow-hidden rounded-2xl border border-[#E4E4E0]">
            {requisites.map((r, i) => (
              <div key={i} className={`grid gap-1 px-5 py-4 sm:grid-cols-[14rem_1fr] md:px-7 ${i % 2 === 0 ? 'bg-[#F4F4F2]' : 'bg-white'}`}>
                <EditableText path={`company.requisites.${i}.label`} as="span" value={r.label} onChange={(v) => set(`company.requisites.${i}.label`, v)} editing={editing} className="text-xs font-bold tracking-[0.2em] text-[#16150F]/50" />
                <EditableText path={`company.requisites.${i}.value`} as="span" value={r.value} onChange={(v) => set(`company.requisites.${i}.value`, v)} editing={editing} className="text-sm font-semibold text-[#16150F]" />
              </div>
            ))}
          </div>
        </Reveal>
      </Section>

      {/* Вакансии */}
      <Section id="vacancies" titleKey={contentKey('company.vacHeading')}>
        <div className="grid gap-3">
          {vacancies.map((v, i) => (
            <div key={i} className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E4E0] bg-white px-5 py-5 md:px-7">
              <div className="min-w-0">
                <AnimatedText path={`company.vacancies.${i}.title`} as="h3" value={v.title} onChange={(val) => set(`company.vacancies.${i}.title`, val)} editing={editing} className="text-base font-bold text-[#16150F] md:text-lg" />
                <AnimatedText path={`company.vacancies.${i}.text`} as="p" value={v.text} onChange={(val) => set(`company.vacancies.${i}.text`, val)} editing={editing} multiline className="mt-1 text-sm text-[#6B675C]" />
              </div>
              <Link to="/career" className="shrink-0 text-xs font-bold tracking-wider text-[#1813F1] hover:underline">{textField('site.company.more')}</Link>
              {editing && (
                <button onClick={() => removeAt('company.vacancies', i)} className="absolute right-3 top-3 cursor-pointer text-xs font-bold text-[#F44B43]">×</button>
              )}
            </div>
          ))}
        </div>
        <Reveal>
          <Link to="/career" className="group mt-6 inline-flex items-center gap-2 text-sm font-bold tracking-wider text-[#1813F1]">{textField('site.company.vacanciesLink')}{' '}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </Reveal>
      </Section>

      <div className="border-t border-[#E4E4E0]">
        <LeadForm compact />
      </div>
    </div>
  )
}
