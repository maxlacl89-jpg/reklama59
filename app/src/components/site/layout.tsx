import { textField, contentField } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { useSiteValue } from '@/lib/site-fields'
import { useSiteSnapshot, legacyEditor, safeLink, textAt } from '@/lib/site-cms'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Download, Menu, PenLine, RotateCcw, Upload, X } from 'lucide-react'
import { Root as DialogRoot, Trigger as DialogTrigger } from '@radix-ui/react-dialog'
import { DIRECTIONS } from '@/data/content'
import { useContent } from '@/lib/content'
import { Brackets } from './ui'
import { InteriorHeader } from './InteriorHeader'
import { HomeNavigation } from './HomeNavigation'

/* ===================== МЕНЮ ===================== */

function useMenu() {
  const field = useSiteValue()
  return [
  { label: field('site.shared.company'), to: '/company' },
  { label: field('site.shared.directions'), to: '/directions' },
  { label: field('site.shared.production'), to: '/production' },
  { label: field('site.shared.projects'), to: '/projects' },
  { label: field('site.shared.excursions'), to: '/excursions' },
  { label: field('site.shared.career'), to: '/career' },
  { label: field('site.shared.articles'), to: '/articles' },
  { label: field('site.shared.contacts'), to: '/contacts' },
]
}

/* ===================== ШАПКА ===================== */

export function Header() {
  const MENU = useMenu()
  const { pathname } = useLocation()

  return pathname === '/' ? <HomeHeader /> : <InteriorHeader key={pathname} items={MENU} />
}

function HomeHeader() {
  const field = useSiteValue()
  const MENU = useMenu()
  const { t } = useContent()
  const { editing, setEditing } = useContent()
  const location = useLocation()
  const navigate = useNavigate()
  const [canBack, setCanBack] = useState(false)

  useEffect(() => setCanBack(window.history.length > 1 && window.location.pathname !== '/'), [location.pathname])

  return (
    <DialogRoot>
      <header className={`fixed inset-x-0 top-0 z-50 border-b border-[#16150F]/10 bg-white/85 backdrop-blur-md ${location.pathname === '/' ? 'site-header--home' : ''}`}>
        <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-4 px-5 md:h-[72px] md:px-8">
          <Link to="/" className="site-logo flex shrink-0 items-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1813F1]/50" aria-label={field('site.shared.home')}>
            <SitePhoto src={field('site.shared.logo')} alt={field('site.shared.logoAlt')} className="h-6 w-auto md:h-7" draggable={false} />
          </Link>

          <div className="flex items-center gap-2.5">
            {canBack && (
              <button
                onClick={() => navigate(-1)}
                aria-label={field('site.shared.backLabel')}
                title={field('site.shared.back')}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#16150F]/25 text-[#16150F] transition-colors hover:bg-[#16150F] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1813F1]/60"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <a
              href={`tel:${t('contacts.phone').replace(/[^+\d]/g, '')}`}
              className="hidden cursor-pointer items-center gap-2.5 rounded-full border border-[#16150F]/25 px-5 py-2.5 text-[13px] font-bold text-[#16150F] transition-all duration-300 hover:bg-[#16150F] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1813F1]/50 md:inline-flex"
            >{textField('site.shared.contactAction')}{' '}<span className="h-2 w-2 rounded-full bg-[#F44B43]" />
            </a>
            {legacyEditor && (
              <button
                onClick={() => setEditing((e) => !e)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1813F1]/70 ${
                  editing ? 'bg-[#1813F1] text-white' : 'border border-[#16150F]/20 text-[#16150F]/80 hover:border-[#1813F1] hover:text-[#1813F1]'
                }`}
              >
                {editing ? <X className="h-3.5 w-3.5" /> : <PenLine className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{editing ? 'Готово' : 'Править'}</span>
              </button>
            )}
            <DialogTrigger asChild>
              <button
                aria-label={field('site.shared.openMenu')}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#16150F]/25 text-[#16150F] transition-colors hover:bg-[#16150F] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1813F1]/60"
              >
                <Menu className="h-4 w-4" />
              </button>
            </DialogTrigger>
          </div>
        </div>
      </header>

      <HomeNavigation items={MENU} />
    </DialogRoot>
  )
}

/* ===================== ПОДВАЛ ===================== */

export function Footer() {
  const { content: directions } = useSiteSnapshot()
  const { t } = useContent()
  return (
    <footer className="rounded-t-[2.5rem] bg-[#16150F] text-white">
      <div className="mx-auto w-full max-w-[1400px] px-5 pb-10 pt-16 md:px-8 md:pt-20">
        <div className="grid gap-12 md:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
          <div>
            <div className="flex items-center gap-3">
              <Brackets className="h-9 w-9" />
              <span className="font-display text-xl font-extrabold tracking-tight">{contentField('brand.title')}</span>
            </div>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/50">
              {contentField('brand.tagline')}{textField('site.shared.tagline')}</p>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-white/40">{textField('site.shared.directions')}</h4>
            <div className="grid gap-2">
              {DIRECTIONS.slice(0, 6).map((d) => (
                <Link key={d.slug} to={safeLink(textAt(directions, `card.${d.slug}.link`, ''), `/directions/${d.slug}`)} className="text-sm text-white/65 transition-colors hover:text-white">
                  {textField(`card.${d.slug}.title`, d.menu)}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-white/40">{textField('site.shared.company')}</h4>
            <div className="grid gap-2">
              <Link to="/company" className="text-sm text-white/65 transition-colors hover:text-white">{textField('site.shared.about')}</Link>
              <Link to="/projects" className="text-sm text-white/65 transition-colors hover:text-white">{textField('site.shared.projects')}</Link>
              <Link to="/excursions" className="text-sm text-white/65 transition-colors hover:text-white">{textField('site.shared.excursions')}</Link>
              <Link to="/career" className="text-sm text-white/65 transition-colors hover:text-white">{textField('site.shared.career')}</Link>
              <Link to="/articles" className="text-sm text-white/65 transition-colors hover:text-white">{textField('site.shared.articles')}</Link>
            </div>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-white/40">{textField('site.shared.contacts')}</h4>
            <div className="grid gap-2 text-sm text-white/65">
              <a href={`tel:${t('contacts.phone').replace(/[^+\d]/g, '')}`} className="transition-colors hover:text-white">{contentField('contacts.phone')}</a>
              <a href={`mailto:${t('contacts.email')}`} className="transition-colors hover:text-white">{contentField('contacts.email')}</a>
              <span>{contentField('contacts.address')}</span>
              <span>{contentField('contacts.hours')}</span>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/40">
          <span>© {new Date().getFullYear()} {contentField('brand.title')}{' '}{textField('site.shared.companyType')}</span>
          <span>{textField('site.shared.privacy')}</span>
          <Link to={`/admin?return=${encodeURIComponent(window.location.pathname)}`} className="hover:text-white">Вход для сотрудников</Link>
        </div>
      </div>
    </footer>
  )
}

/* ===================== ОБОЛОЧКА СТРАНИЦЫ + ПЕРЕХОД ===================== */

export function PageShell({ children, pageKey }: { children: React.ReactNode; pageKey: string }) {
  return (
    <motion.main
      key={pageKey}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    >
      {children}
    </motion.main>
  )
}

/* шторка при переходе между страницами: каскад цветных полос */
export function TransitionCurtain() {
  const location = useLocation()
  const [active, setActive] = useState(false)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setActive(true)
    const tm = window.setTimeout(() => setActive(false), 620)
    return () => window.clearTimeout(tm)
  }, [location.pathname])

  return (
    <AnimatePresence>
      {active && (
        <div className="pointer-events-none fixed inset-0 z-[80] flex" aria-hidden="true">
          {[
            { bg: '#16150F', d: 0 },
            { bg: '#1813F1', d: 0.07 },
            { bg: '#F44B43', d: 0.14 },
          ].map((s, i) => (
            <motion.div
              key={i}
              className="h-full flex-1"
              style={{ background: s.bg, originY: 0 }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: [0, 1, 1, 0] }}
              transition={{ duration: 0.62, times: [0, 0.34, 0.62, 1], delay: s.d, ease: ['easeIn', 'linear', 'linear', 'easeOut'] }}
            />
          ))}
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1, 1, 0.7], rotate: [-14, 0, 0, 10] }}
            transition={{ duration: 0.62, times: [0, 0.3, 0.66, 1], delay: 0.1, ease: 'easeInOut' }}
          >
            <Brackets className="h-20 w-20" />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

/* ===================== ПАНЕЛЬ РЕДАКТОРА ===================== */

export function EditorBar() {
  const { editing, exportJson, importJson, reset } = useContent()
  const importRef = useRef<HTMLInputElement>(null)

  return (
    <>
      {editing && (
        <div className="fixed inset-x-0 top-16 z-40 border-b border-[#1813F1]/20 bg-[#1813F1]/[0.06] py-2 text-center text-xs font-semibold text-[#1813F1] backdrop-blur-sm md:top-[72px]">
          Режим редактирования: клик по тексту — изменить · клик по фото — заменить · изменения сохраняются автоматически
        </div>
      )}
      {editing && (
        <div className="fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#16150F]/15 bg-white/95 px-2 py-2 shadow-2xl backdrop-blur-md">
          <ToolBtn onClick={exportJson}><Download className="h-4 w-4" /><span className="hidden sm:inline">Экспорт</span></ToolBtn>
          <ToolBtn onClick={() => importRef.current?.click()}><Upload className="h-4 w-4" /><span className="hidden sm:inline">Импорт</span></ToolBtn>
          <span className="h-5 w-px bg-[#16150F]/15" />
          <ToolBtn onClick={reset}><RotateCcw className="h-4 w-4" /><span className="hidden sm:inline">Сброс</span></ToolBtn>
        </div>
      )}
      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          importJson(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </>
  )
}

function ToolBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold text-[#16150F]/70 transition-colors hover:bg-[#16150F] hover:text-white"
    >
      {children}
    </button>
  )
}
