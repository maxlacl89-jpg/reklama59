import { textField, useInlineEditing } from '@/components/site/InlineField'
import { TextPlacement } from '@/lib/typography'
import { SitePhoto } from '@/components/site/SitePhoto'
import { useSiteValue } from '@/lib/site-fields'
import { useSiteSnapshot, legacyEditor } from '@/lib/site-cms'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router'
import { ArrowUpRight, Download, PenLine, RotateCcw, Upload, X } from 'lucide-react'
import { Root as DialogRoot, Trigger as DialogTrigger } from '@radix-ui/react-dialog'
import { navIds } from '@/lib/item-order'
import { useContent } from '@/lib/content'
import { studioPath } from '@/data/studio'
import { backTarget, visit } from '@/lib/back-navigation'
import { BackLink } from './BackLink'
import { InteriorHeader } from './InteriorHeader'
import { HomeNavigation, MenuButtonLabel } from './HomeNavigation'

/* ===================== МЕНЮ ===================== */

function useMenu() {
  const field = useSiteValue()
  const { content } = useSiteSnapshot()
  return navIds(content, 'menu').map(id => ({ label: field('site.shared.' + id), to: '/' + id }))
}

/* ===================== ШАПКА ===================== */

// Keep history above the two header variants so switching to the studio preserves it.
function useBackTarget() {
  const location = useLocation()
  const action = useNavigationType()
  const [trail, setTrail] = useState(() => visit([], location, action))
  const next = visit(trail, location, action)
  if (next !== trail) setTrail(next)
  return backTarget(next)
}

export function Header({ onHome }: { onHome: () => void }) {
  const items = useMenu()
  const back = useBackTarget()
  const { pathname } = useLocation()
  const studio = pathname === studioPath || pathname.startsWith(studioPath + '/')
  const { active } = useInlineEditing()
  const field = useSiteValue()
  const { editing, setEditing } = useContent()

  if (pathname !== '/' && !studio) return <InteriorHeader key={pathname} items={items} back={back} />

  return (
    <DialogRoot key={pathname} modal={!active}>
      <header className="site-header--home" data-studio={studio || undefined}>
        <Link to="/" className="site-logo" aria-label={field('site.shared.home')}
          onClick={event => {
            if (pathname !== '/' || event.defaultPrevented || event.button !== 0 ||
              event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
            // Same-route navigation does not run the page scroll reset.
            if (!window.location.hash) event.preventDefault()
            onHome()
          }}>
          {pathname === '/' && active
            ? <img src={field('site.shared.logo').split('#cms=')[0]} alt={field('site.shared.logoAlt')} draggable={false} />
            : <SitePhoto src={field('site.shared.logo')} alt={field('site.shared.logoAlt')} draggable={false} />}
        </Link>
        <DialogTrigger className="home-menu-button" aria-label={field('site.shared.openMenu')}>
          <MenuButtonLabel />
        </DialogTrigger>
        <div className="home-header-actions">
          {studio && <BackLink target={back} />}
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

export { Footer } from './Footer'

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

  return <main key={pageKey}>{children}</main>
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
