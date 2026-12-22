import { textField, contentField, useInlineEditing } from '@/components/site/InlineField'
import { TextPlacement } from '@/lib/typography'
import { SitePhoto } from '@/components/site/SitePhoto'
import { useSiteValue } from '@/lib/site-fields'
import { useSiteSnapshot, legacyEditor, safeLink, textAt } from '@/lib/site-cms'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Download, PenLine, RotateCcw, Upload, X } from 'lucide-react'
import { Root as DialogRoot, Trigger as DialogTrigger } from '@radix-ui/react-dialog'
import { DIRECTIONS } from '@/data/content'
import { useContent } from '@/lib/content'
import { Brackets } from './ui'
import { studioPath } from '@/data/studio'
import { InteriorHeader } from './InteriorHeader'
import { HomeNavigation, MenuButtonLabel } from './HomeNavigation'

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
  const items = useMenu()
  const { pathname } = useLocation()
  const studio = pathname === studioPath || pathname.startsWith(studioPath + '/')
  const { active } = useInlineEditing()
  const field = useSiteValue()
  const { editing, setEditing } = useContent()

  if (pathname !== '/' && !studio) return <InteriorHeader key={pathname} items={items} />

  return (
    <DialogRoot key={pathname} modal={!active}>
      <header className="site-header--home" data-studio={studio || undefined}>
        <Link to="/" className="site-logo" aria-label={field('site.shared.home')}>
          <SitePhoto src={field('site.shared.logo')} alt={field('site.shared.logoAlt')} draggable={false} />
        </Link>
        <DialogTrigger className="home-menu-button" aria-label={field('site.shared.openMenu')}>
          <MenuButtonLabel />
        </DialogTrigger>
        <div className="home-header-actions">
          {legacyEditor && (
            <button type="button" onClick={() => setEditing(e => !e)} aria-label={editing ? 'Готово' : 'Править'}>
              {editing ? <X size={16} /> : <PenLine size={16} />}
            </button>
          )}
          <Link to="/contacts" className="home-header-contact" aria-label={field('site.home.startProject')}>
            <span>{textField('site.home.startProject')}</span>
            <ArrowUpRight size={17} strokeWidth={1.8} />
          </Link>
        </div>
      </header>
      <TextPlacement.Provider value="menu"><HomeNavigation items={items} /></TextPlacement.Provider>
    </DialogRoot>
  )
}

/* ===================== ПОДВАЛ ===================== */

export function Footer() {
  const { content: directions } = useSiteSnapshot()
  const { t } = useContent()
  return (
    <TextPlacement.Provider value="footer">
    <footer className="bg-[#16150F] text-white">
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
          <span>{textField('site.auto.copyright', '© ' + new Date().getFullYear())}{' '}<TextPlacement.Provider value="copyright">{contentField('brand.title')}</TextPlacement.Provider>{' '}{textField('site.shared.companyType')}</span>
          <span>{textField('site.shared.privacy')}</span>
          <Link to={`/admin?return=${encodeURIComponent(window.location.pathname)}`} className="hover:text-white">{textField('site.shared.employeeLogin')}</Link>
        </div>
      </div>
    </footer>
    </TextPlacement.Provider>
  )
}

/* ===================== ОБОЛОЧКА СТРАНИЦЫ + ПЕРЕХОД ===================== */

export function PageShell({ children, pageKey }: { children: React.ReactNode; pageKey: string }) {
  // The studio switches from a dark gallery to a light form after the page transition.
  useLayoutEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header--home[data-studio]')
    if (!header) return
    const darkAreas = document.querySelectorAll(
      'main .studio, main .callback--split .callback-intro, main ~ footer',
    )
    let observer: IntersectionObserver
    const observe = () => {
      observer?.disconnect()
      const rect = header.getBoundingClientRect()
      const y = Math.round(rect.top + rect.height / 2)
      const visible = new Set<Element>()
      // Only a narrow strip at the centre of the navigation determines its colour.
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target)
          else visible.delete(entry.target)
        }
        header.classList.toggle('is-dark', visible.size > 0)
      }, { rootMargin: `-${y}px 0px ${y + 1 - window.innerHeight}px 0px` })
      darkAreas.forEach(area => observer.observe(area))
    }
    observe()
    window.addEventListener('resize', observe)
    return () => {
      window.removeEventListener('resize', observe)
      observer.disconnect()
    }
  }, [pageKey])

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
  const previousPath = useRef(location.pathname)

  useEffect(() => {
    if (previousPath.current === location.pathname) return
    previousPath.current = location.pathname
    const start = window.requestAnimationFrame(() => setActive(true))
    const tm = window.setTimeout(() => setActive(false), 620)
    return () => {
      window.cancelAnimationFrame(start)
      window.clearTimeout(tm)
    }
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
