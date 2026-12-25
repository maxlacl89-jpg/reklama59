import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { PrivacyLink, privacyUrl } from '@/components/site/Privacy'
import { OrderedItems } from '@/components/site/OrderedItems'
import { AnimatedField, AnimatedText } from '@/components/site/WordReveal'
import { RollingFact } from '@/components/site/RollingFact'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { Link } from 'react-router'
import { ArrowDownRight, ArrowRight, ArrowUpRight, FileText } from 'lucide-react'
import { jumpToSection } from '@/lib/jump-to-section'
import { blockVisible } from '@/lib/page-blocks'
import EditableText from '@/components/EditableText'
import { useContent } from '@/lib/content'
import { useSiteSnapshot } from '@/lib/site-cms'
import { sliderItems } from '@/lib/project-slider'
import { workSteps } from '@/lib/work-steps'
import { WorkSteps } from '@/components/site/WorkSteps'
import { CompanyHistory } from '@/components/site/CompanyHistory'
import { companyHistory } from '@/lib/company-history'
import { VacancySync } from '@/components/site/VacancySync'
import '@/components/site/VacancyEditor.css'
import { companyVacancies } from '@/lib/vacancies'
import type { DocItem, HistoryItem, ReqItem } from '@/data/content'
import { LeadForm, Reveal, EditableBlock } from '@/components/site/ui'

import { ProjectCarousel } from '@/components/site/ProjectCarousel'
import './Company.css'

const documents = [privacyUrl, '/documents/sout-2025.pdf', '#requisites']

function CompanyProjects() {
  const { content } = useSiteSnapshot()
  const slides = sliderItems('company', content).map(item => ({
    ...item, link: '/projects/' + item.project.slug,
  }))
  return <ProjectCarousel slider="company" slides={slides} label="Наши работы" />
}

function CompanyStats() {
  return (
    <dl className="company-stats">
      <OrderedItems items={['years', 'projects', 'regions']} orderKey="site.company.statOrder" id={key => key} label="Показатель">
        {(key, _, row) => <RollingFact itemProps={row.props} controls={row.grip} fieldKey={`site.company.${key}`} labelKey={`site.company.${key}Label`} />}
      </OrderedItems>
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
  const { active, busy } = useInlineEditing()
  const partners = get('company.partners') as string[]
  const docs = get('company.docs') as DocItem[]
  const requisites = get('company.requisites') as ReqItem[]
  const { content, hhJobs } = useSiteSnapshot()
  const vacancies = companyVacancies(content, undefined, hhJobs)
  const stages = workSteps(content)
  const history = companyHistory(content, get('company.history') as HistoryItem[])

  return (
    <div className="editorial-body company-page">
      <PageBlocks orderKey="site.company.blockOrder" inset frames={{
        intro: nodes => <header className="editorial-hero company-intro">
          <div className="editorial-hero__content">{nodes}</div>
        </header>,
      }}>
        <Block id="intro" label="Заголовок" frame="intro">
          <h1 className="company-title">
            <span><AnimatedField fieldKey="site.company.heroLine" heading delay={60} /></span>{' '}
            <span><AnimatedField fieldKey="site.company.heroEnd" heading delay={200} /></span>
          </h1>
        </Block>
        <Block id="summary" label="Кратко о компании" frame="intro">
          <p className="editorial-hero__summary"><AnimatedField fieldKey="site.company.intro" delay={180} /></p>
          <div className="company-actions">
            {blockVisible(content, 'site.company.blockOrder', 'about') && <a className="editorial-button editorial-button--outline"
              href="#about" onClick={jumpToSection}>{textField(contentKey('company.heading'))}<ArrowDownRight aria-hidden /></a>}
            <Link className="editorial-button" to="/projects">{textField('site.company.projectsLink')}<ArrowUpRight aria-hidden /></Link>
          </div>
        </Block>
        <Block id="projects" label="Слайдер проектов">
          <CompanyProjects />
        </Block>
        <Block id="about" label="О компании">
          <Section id="about" titleKey="site.company.aboutHeading">
            <AnimatedText path="company.about"
              as="div"
              value={t('company.about')}
              onChange={(v) => set('company.about', v)}
              editing={editing}
              multiline
              className="editorial-copy max-w-[65ch] whitespace-pre-wrap"
            />
            <Link to="/excursions" className="company-visit">{textField('site.company.visit')} <ArrowUpRight /></Link>
          </Section>
        </Block>
        <Block id="areas" label="Направления работы">
          <Section id="areas" titleKey="site.company.areas">
            <OrderedItems items={['design', 'prom', 'print', 'transport', 'razmesh', 'suveniry']}
              orderKey="site.company.areaOrder" id={slug => slug} label="Направление">
              {(slug, _, row) => <div {...row.props} className="company-area">
                {row.grip}
                <Link to={'/directions/' + slug} onClick={event => { if (active) event.preventDefault() }}>
                  <strong>{textField('site.company.area.' + slug)}</strong>
                  <span>{textField('site.company.area.' + slug + 'Note')}</span>
                  <ArrowUpRight aria-hidden />
                </Link>
              </div>}
            </OrderedItems>
          </Section>
        </Block>
        <Block id="services" label="Как мы работаем" empty={!stages.steps.some(s => !s.hidden && !s.removed)}>
          <div className="editorial-wrap company-process-block">
            <h2 className="company-process"><AnimatedField fieldKey="site.company.processHeading" heading /></h2>
            <WorkSteps list={stages} company />
          </div>
        </Block>
        <Block id="stats" label="Компания в цифрах">
          <CompanyStats />
        </Block>
        <Block id="history" label="История" empty={!history.visible.length}>
          <Section id="history" titleKey={contentKey('company.historyHeading')}>
            <CompanyHistory list={history} />
          </Section>
        </Block>
        <Block id="partners" label="Партнёры">
          <Section id="partners" titleKey={contentKey('company.partnersHeading')}>
            <div className="company-clients">
              <OrderedItems items={partners} orderKey="site.company.partnerOrder" label="Партнёр">
                {(p, i, row) => {
                  const card = (
                    <div {...row.props} className="company-client">
                      {row.grip}
                      <EditableText path={`company.partners.${i}`} as="span" value={p} onChange={(v) => set(`company.partners.${i}`, v)} editing={editing} className="text-center" />
                      {editing && (
                        <button onClick={() => removeAt('company.partners', i)} className="absolute -right-1.5 -top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-[#F44B43] text-[10px] font-bold text-white">×</button>
                      )}
                    </div>
                  )
                  return row.grip ? card : <Reveal>{card}</Reveal>
                }}
              </OrderedItems>
            </div>
            <p className="company-community"><AnimatedField fieldKey="site.company.community" /></p>
            {editing && (
              <button onClick={() => pushItem('company.partners', 'Новый партнёр')} className="mt-5 cursor-pointer rounded-full border border-dashed border-[#16150F]/30 px-6 py-3 text-sm font-bold tracking-wider text-[#16150F]/60 hover:border-[#1813F1] hover:text-[#1813F1]">
                + Добавить партнёра
              </button>
            )}
          </Section>
        </Block>
        <Block id="docs" label="Документы">
          <Section id="docs" titleKey={contentKey('company.docsHeading')}>
            <div className="grid gap-3">
              <OrderedItems items={docs} orderKey="site.company.docOrder" label="Документ">
                {(d, i, row) => {
                  const href = documents[i]
                  const link = {
                    className: 'absolute inset-0 flex items-center justify-end rounded-2xl pr-4',
                    'aria-label': field(contentKey(`company.docs.${i}.name`)),
                  }
                  const card = (
                    <div {...row.props} className="relative flex items-center gap-4 rounded-2xl border border-[#E4E4E0] bg-white px-5 py-4 transition-colors hover:border-[#1813F1]/50">
                      {row.grip}
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1813F1]/10 text-[#1813F1]">
                        <FileText className="h-5 w-5" strokeWidth={1.75} />
                      </span>
                      {!active && !editing && href && (href === privacyUrl
                        ? <PrivacyLink {...link}><ArrowUpRight size={18} /></PrivacyLink>
                        : <a {...link} href={href} target={href.startsWith('#') ? undefined : '_blank'} rel="noopener noreferrer"><ArrowUpRight size={18} /></a>)}
                      <EditableText path={`company.docs.${i}.name`} as="span" value={d.name} onChange={(v) => set(`company.docs.${i}.name`, v)} editing={editing} className="pr-6 text-sm font-semibold text-[#16150F]" />
                      {editing && (
                        <button onClick={() => removeAt('company.docs', i)} className="absolute right-3 top-3 cursor-pointer text-xs font-bold text-[#F44B43]">×</button>
                      )}
                    </div>
                  )
                  return row.grip ? card : <Reveal>{card}</Reveal>
                }}
              </OrderedItems>
            </div>
          </Section>
        </Block>
        <Block id="requisites" label="Реквизиты">
          <Section id="requisites" titleKey={contentKey('company.reqHeading')}>
            <Reveal>
              <div className="overflow-hidden rounded-2xl border border-[#E4E4E0]">
                <OrderedItems items={requisites} orderKey="site.company.requisiteOrder" label="Реквизит">
                  {(r, i, row) => (
                    <div {...row.props} className={`company-req grid gap-1 px-5 py-4 sm:grid-cols-[14rem_1fr] md:px-7 ${row.position % 2 === 0 ? 'bg-[#F4F4F2]' : 'bg-white'}`}>
                      {row.grip}
                      <EditableText path={`company.requisites.${i}.label`} as="span" value={r.label} onChange={(v) => set(`company.requisites.${i}.label`, v)} editing={editing} className="text-xs font-bold tracking-[0.2em] text-[#16150F]/50" />
                      <EditableText path={`company.requisites.${i}.value`} as="span" value={r.value} onChange={(v) => set(`company.requisites.${i}.value`, v)} editing={editing} className="text-sm font-semibold text-[#16150F]" />
                    </div>
                  )}
                </OrderedItems>
              </div>
            </Reveal>
          </Section>
        </Block>
        <Block id="vacancies" label="Вакансии" empty={!vacancies.length}>
          <Section id="vacancies" titleKey={contentKey('company.vacHeading')}>
            {active && <div className="vacancy-manage">
              <VacancySync disabled={busy} />
              <p>{hhJobs === undefined ? 'Проверяем вакансии…' : vacancies.length
                ? 'Здесь показаны открытые вакансии с hh.ru. Видимость меняется в разделе «Карьера».'
                : 'Сейчас нет открытых вакансий с hh.ru. Проверьте синхронизацию и видимость в разделе «Карьера».'}</p>
            </div>}
            <div className="grid gap-3">
              <OrderedItems items={vacancies} orderKey="site.company.vacancyOrder" id={v => v.id} label="Вакансия">
                {(v, _, row) => (
                  <div {...row.props} className="company-job relative flex items-center gap-3 rounded-2xl border border-[#E4E4E0] bg-white px-5 py-5 md:px-7">
                    {row.grip}
                    <div className="min-w-0">
                      <AnimatedText path={v.titlePath} as="h3" value={v.title} onChange={val => set(v.titlePath, val)} editing={editing} className="text-base font-bold text-[#16150F] md:text-lg" />
                      <AnimatedText path={v.textPath} as="p" value={v.text} onChange={val => set(v.textPath, val)} editing={editing} multiline className="mt-1 text-sm text-[#6B675C]" />
                    </div>
                    <a href={v.href} target="_blank" rel="noopener noreferrer" aria-label={field('site.company.more') + ' · ' + v.title + ' на hh.ru'}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-bold tracking-wider text-[#1813F1] hover:underline">
                      {textField('site.company.more')}<ArrowUpRight size={15} aria-hidden />
                    </a>
                  </div>
                )}
              </OrderedItems>
            </div>
            <Reveal>
              <Link to="/career" className="group mt-6 inline-flex items-center gap-2 text-sm font-bold tracking-wider text-[#1813F1]">{textField('site.company.vacanciesLink')}{' '}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Reveal>
          </Section>
        </Block>
        <Block id="callback" label="Заказать звонок">
          <LeadForm />
        </Block>
      </PageBlocks>
    </div>
  )
}
