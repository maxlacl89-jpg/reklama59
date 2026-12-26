import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowUp, ArrowUpRight, Plus } from 'lucide-react'
import { useContent } from '@/lib/content'
import { navDirections, navIds } from '@/lib/item-order'
import { safeLink, textAt, useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { TextPlacement } from '@/lib/typography'
import { PrivacyLink } from './Privacy'
import { MotionToggle } from './MotionToggle'
import { contentField, textField, useInlineEditing } from './InlineField'
import { SitePhoto } from './SitePhoto'
import './Footer.css'

function FooterGroup({ label, children }: { label: string; children: ReactNode }) {
  return <details name="footer-menu">
    <summary className="site-footer__row">{textField(label)}<Plus size={19} aria-hidden /></summary>
    <div className="site-footer__panel">
      <div className="site-footer__links">{children}</div>
    </div>
  </details>
}

export function Footer({ onTop }: { onTop: () => void }) {
  const { content } = useSiteSnapshot()
  const { t } = useContent()
  const { active, preview } = useInlineEditing()
  const { pathname } = useLocation()
  const field = useSiteValue()
  const contacts = navIds(content, 'footerContacts')
  const brand = <SitePhoto src={field('site.shared.logo')} alt={field('site.shared.logoAlt')} draggable={false} />
  const menuRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const menu = menuRef.current!
    // Measure both groups together so switching lists only moves the page by the net change.
    let height = menu.getBoundingClientRect().height
    const observer = new ResizeObserver(() => {
      const rect = menu.getBoundingClientRect()
      const growth = rect.height - height
      height = rect.height
      if (growth <= 0 || rect.top >= window.innerHeight) return
      const group = menu.querySelector('details[open]')
      if (!group) return

      // Keep the bottom anchored if already there, but never push the active row under the header.
      const style = getComputedStyle(group)
      const room = group.getBoundingClientRect().top - parseFloat(style.scrollMarginTop)
      const remaining = document.documentElement.scrollHeight - window.scrollY - window.innerHeight
      const overflow = rect.bottom + parseFloat(style.scrollMarginBottom) - window.innerHeight
      const delta = Math.min(room, remaining <= growth + 1 ? remaining : Math.min(growth, overflow))
      if (delta > 0) window.scrollBy({ top: delta, behavior: 'instant' })
    })
    observer.observe(menu)
    return () => observer.disconnect()
  }, [])

  function contact(id: string) {
    const value = contentField('contacts.' + id)
    if (id === 'phone' || id === 'email') {
      const current = textAt(content, 'site.content.contacts.' + id, t('contacts.' + id))
      const href = id === 'phone' ? 'tel:' + current.replace(/[^+\d]/g, '') : 'mailto:' + current.trim()
      return <a key={id} href={href} className={'site-footer__' + id}>{value}</a>
    }
    return <span key={id} className={'site-footer__' + id}>{value}</span>
  }

  return <TextPlacement.Provider value="footer">
    <footer className="site-footer" data-editor={active || preview || undefined}>
      <div className="site-footer__wrap">
        <div className="site-footer__main">
          <div className="site-footer__column">
            {active ? <div className="site-footer__brand">{brand}</div> :
              <Link to="/" className="site-footer__brand" aria-label={field('site.shared.home')}
                onClick={event => {
                  if (pathname === '/' && !event.defaultPrevented && event.button === 0 &&
                    !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                    if (!window.location.hash) event.preventDefault()
                    onTop()
                  }
                }}>{brand}</Link>}
            <div className="site-footer__info">{contacts.slice(0, 2).map(contact)}</div>
          </div>
          <div className="site-footer__column">
            <Link to="/contacts" className="site-footer__contact-link">
              {textField('site.shared.contacts')}<ArrowUpRight size={17} aria-hidden />
            </Link>
            <div className="site-footer__info">{contacts.slice(2).map(contact)}</div>
          </div>
          <nav ref={menuRef} className="site-footer__nav" aria-label="Разделы сайта">
            <FooterGroup label="site.shared.company">
              {navIds(content, 'footerCompany').map(id => (
                <Link key={id} to={'/' + id}>{textField('site.shared.' + (id === 'company' ? 'about' : id))}</Link>
              ))}
              <p>{contentField('brand.tagline')}{textField('site.shared.tagline')}</p>
            </FooterGroup>
            <FooterGroup label="site.shared.directions">
              <Link to="/directions">{textField('site.shared.allDirections')}<ArrowUpRight size={15} aria-hidden /></Link>
              {navDirections(content, 'footerDirections').map(d => (
                <Link key={d.slug} to={safeLink(textAt(content, 'card.' + d.slug + '.link', ''), '/directions/' + d.slug)}>
                  {textField('card.' + d.slug + '.title', d.menu)}
                </Link>
              ))}
            </FooterGroup>
            <Link to="/production" className="site-footer__row">
              {textField('site.shared.production')}<ArrowUpRight size={19} aria-hidden />
            </Link>
          </nav>
        </div>
        <div className="site-footer__bottom">
          <span>{textField('site.auto.copyright', '© ' + new Date().getFullYear())}{' '}
            <TextPlacement.Provider value="copyright">{contentField('brand.title')}</TextPlacement.Provider>{' '}
            {textField('site.shared.companyType')}</span>
          <PrivacyLink>{textField('site.shared.privacy')}</PrivacyLink>
          <div className="site-footer__actions">
            {!active && !preview && <MotionToggle />}
            <Link to={'/admin?return=' + encodeURIComponent(pathname)}>{textField('site.shared.employeeLogin')}</Link>
            <button type="button" className="site-footer__up" onClick={() => {
              document.querySelector<HTMLElement>('header .site-logo')?.focus({ preventScroll: true })
              onTop()
            }}>{textField('site.shared.toTop')}<ArrowUp size={16} aria-hidden /></button>
          </div>
        </div>
      </div>
    </footer>
  </TextPlacement.Provider>
}
