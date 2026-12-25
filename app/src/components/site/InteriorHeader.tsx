import { TextPlacement } from '@/lib/typography'
import { textField, contentField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { useSiteValue } from '@/lib/site-fields'
import { useSiteSnapshot, legacyEditor, safeLink, textAt } from '@/lib/site-cms'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BackLink, type BackTarget } from './BackLink'
import { ArrowUpRight, ChevronDown, PenLine, X } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router'
import { navDirections } from '@/lib/item-order'
import { useContent } from '@/lib/content'
import { MenuButtonLabel } from './HomeNavigation'
import './InteriorHeader.css'

const mobileNavigation = '(max-width: 1179px)'

export function InteriorHeader({ items, back }: { back: BackTarget; items: readonly { label: string; to: string }[] }) {
  const field = useSiteValue()
  const { content: publishedDirections } = useSiteSnapshot()
  const { editing, setEditing, t } = useContent()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [directionsMode, setDirectionsMode] = useState<'hover' | 'toggle' | null>(null)
  const [scrollHidden, setScrollHidden] = useState(false)
  const header = useRef<HTMLElement>(null)
  const directions = useRef<HTMLDivElement>(null)
  const menuToggle = useRef<HTMLButtonElement>(null)
  const directionsToggle = useRef<HTMLButtonElement>(null)
  const directionsOpen = directionsMode !== null
  const directionsActive = pathname === '/directions' || pathname.startsWith('/directions/')
  const phone = t('contacts.phone')
  const phoneHref = `tel:${phone.replace(/[^+\d]/g, '')}`

  const closeNavigation = useCallback(() => {
    setMenuOpen(false)
    setDirectionsMode(null)
  }, [])

  useEffect(() => {
    const breakpoint = window.matchMedia(mobileNavigation)
    breakpoint.addEventListener('change', closeNavigation)
    return () => breakpoint.removeEventListener('change', closeNavigation)
  }, [closeNavigation])

  useEffect(() => {
    let lastPosition = window.scrollY

    function handleScroll() {
      const position = window.scrollY
      // Restoring a saved scroll position during a page swap isn't a scroll gesture.
      if (document.documentElement.hasAttribute('data-optics')) {
        lastPosition = position
        return
      }
      if (position > 72 && Math.abs(position - lastPosition) < 6) return
      setScrollHidden(position > 72 && position > lastPosition)
      lastPosition = position
    }

    // A restored page can start halfway down a list. Only hide on subsequent scrolling.
    const frame = requestAnimationFrame(() => {
      lastPosition = window.scrollY
      window.addEventListener('scroll', handleScroll, { passive: true })
    })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  useEffect(() => {
    if (!menuOpen && !directionsOpen) return

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Element && event.target.closest('.type-dock')) return
      if (!(event.target instanceof Node)) return
      if (!header.current?.contains(event.target)) closeNavigation()
      else if (!directions.current?.contains(event.target)) setDirectionsMode(null)
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (directionsOpen) {
        setDirectionsMode(null)
        directionsToggle.current?.focus()
      } else {
        setMenuOpen(false)
        menuToggle.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [menuOpen, directionsOpen, closeNavigation])

  return (
    <header
      ref={header}
      className="interior-header"
      data-contacts={/^\/contacts\/?$/.test(pathname) || undefined}
      data-scroll-hidden={scrollHidden && !editing && !directionsOpen}
      onBlur={(event) => {
        if (event.relatedTarget instanceof Element && event.relatedTarget.closest('.type-dock')) return
        if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) closeNavigation()
      }}
    >
      <div className="interior-header__bar">
        <Link to="/" className="site-logo" aria-label={field('site.shared.home')} onClick={closeNavigation}>
          <SitePhoto src={field('site.shared.logo')} alt={field('site.shared.logoAlt')} draggable={false} />
        </Link>

        <button
          ref={menuToggle}
          type="button"
          className="home-menu-button interior-header__toggle"
          aria-label={menuOpen ? field('site.shared.closeMenu') : field('site.shared.openMenu')}
          aria-expanded={menuOpen}
          aria-controls="interior-navigation"
          onClick={() => menuOpen ? closeNavigation() : setMenuOpen(true)}
        >
          <MenuButtonLabel open={menuOpen} />
        </button>

        <div className="interior-header__tools">
          <BackLink target={back} onFollow={closeNavigation} />
          {legacyEditor && (<button
            type="button"
            title={editing ? 'Готово' : 'Править'}
            aria-label={editing ? 'Завершить редактирование' : 'Править страницу'}
            aria-pressed={editing}
            onClick={() => setEditing((value) => !value)}
          >
            {editing ? <X aria-hidden="true" /> : <PenLine aria-hidden="true" />}
          </button>)}
        </div>

        <div id="interior-navigation" className="interior-header__panel" data-open={menuOpen} data-lenis-prevent>
          <div className="interior-header__panel-content">
            <nav className="interior-header__nav" aria-label={field('site.shared.navLabel')}>
              {items.filter(({ to }) => to !== '/contacts').map(({ label, to }) => to === '/directions' ? (
                <div
                  key={to}
                  ref={directions}
                  className="interior-header__directions"
                  data-open={directionsOpen}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse' && !window.matchMedia(mobileNavigation).matches) {
                      setDirectionsMode((mode) => mode ?? 'hover')
                    }
                  }}
                  onPointerLeave={(event) => {
                    if (!event.currentTarget.contains(document.activeElement)) {
                      setDirectionsMode((mode) => mode === 'hover' ? null : mode)
                    }
                  }}
                  onBlur={(event) => {
                    if (event.relatedTarget instanceof Element && event.relatedTarget.closest('.type-dock')) return
                    if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) {
                      setDirectionsMode(null)
                    }
                  }}
                >
                  <button
                    ref={directionsToggle}
                    type="button"
                    className="interior-header__nav-link"
                    data-active={directionsActive}
                    aria-expanded={directionsOpen}
                    aria-controls="interior-directions"
                    onClick={() => setDirectionsMode((mode) => mode === 'toggle' ? null : 'toggle')}
                  >
                    <NavigationLabel label={textField('site.shared.directions')} />
                    <ChevronDown aria-hidden="true" />
                  </button>
                  <div id="interior-directions" className="interior-header__dropdown" data-open={directionsOpen} inert={!directionsOpen}>
                    <div className="interior-header__dropdown-body">
                      <NavLink to="/directions" end onClick={closeNavigation}>{textField('site.shared.allDirections')}</NavLink>
                      <TextPlacement.Provider value="dropdown">{navDirections(publishedDirections).map(({ slug, menu }) => (
                        <NavLink key={slug} to={safeLink(textAt(publishedDirections, `card.${slug}.link`, ''), `/directions/${slug}`)} end onClick={closeNavigation}>{textField(`card.${slug}.title`, menu)}</NavLink>
                      ))}</TextPlacement.Provider>
                    </div>
                  </div>
                </div>
              ) : (
                <NavLink key={to} to={to} className="interior-header__nav-link" onClick={closeNavigation}>
                  <NavigationLabel label={textField('site.shared.'+to.slice(1),label)} />
                </NavLink>
              ))}
            </nav>
            <div className="interior-header__actions">
              <NavLink to="/contacts" className="interior-header__contacts" onClick={closeNavigation}>
                <NavigationLabel label={textField('site.shared.contacts')} />
                <ArrowUpRight aria-hidden="true" />
              </NavLink>
              <a href={phoneHref} className="interior-header__mobile-phone"><TextPlacement.Provider value="header">{contentField('contacts.phone',phone)}</TextPlacement.Provider></a>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}

function NavigationLabel({ label }: { label: React.ReactNode }) {
  const { active } = useInlineEditing()
  if (active) return <span className="interior-header__label">{label}</span>
  return (
    <span className="interior-header__label">
      <span className="interior-header__label-track">
        {label}
        <span className="interior-header__label-copy" aria-hidden="true">{label}</span>
      </span>
    </span>
  )
}
