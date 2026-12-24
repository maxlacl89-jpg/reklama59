import { Fragment, useEffect, useRef, useState } from 'react'
import { Close, Content, Overlay, Portal, Title } from '@radix-ui/react-dialog'
import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react'
import { Link } from 'react-router'
import { navDirections } from '@/lib/item-order'
import { visibleProjects } from '@/lib/project-catalog'
import { useIsMobile } from '@/hooks/use-mobile'
import { useContent } from '@/lib/content'
import { useSiteValue } from '@/lib/site-fields'
import { useSiteSnapshot, safeLink, textAt } from '@/lib/site-cms'
import { textField, contentField, useInlineEditing } from './InlineField'
import { TextPlacement, useTextStyle } from '@/lib/typography'
import { formattedText } from './FormattedText'
import './HomeNavigation.css'

const previews: Record<string, string> = {
  '/company': 'site.company.workshopPhoto',
  '/production': 'site.production.cover',
  '/projects': 'site.content.home.heroImg1',
  '/excursions': 'site.home.cityPhoto',
  '/career': 'site.home.teamPhoto1',
  '/articles': 'site.content.home.heroImg3',
  '/contacts': 'site.home.housingPhoto',
}

function MenuGrid() {
  return <span aria-hidden="true" className="home-menu-grid">
    {Array.from({ length: 9 }, (_, i) => <i key={i} />)}
  </span>
}

function MenuLabel({ name, label }: { name: string; label: string }) {
  const { active } = useInlineEditing()
  const { style, runs } = useTextStyle(name)
  const text = formattedText(label, runs)
  return <span style={active ? undefined : style}>
    {active ? textField(name, label) : <>{text}<span aria-hidden="true" className="home-navigation__repeat">{text}</span></>}
  </span>
}

export function MenuButtonLabel({ open = false }: { open?: boolean }) {
  return (
    <>
      <svg className="home-menu-mark" viewBox="0 0 16 16" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} transform={`rotate(${i * 22.5} 8 8)`} d="M8 0v16" />
        ))}
      </svg>
      <span className="home-menu-arrows" aria-hidden="true">
        <span>
          {[0, 1, 2].map(i => (
            <svg key={i} viewBox="0 0 12 12">
              <path d="M.5 6H11M6.5 1.5 11 6l-4.5 4.5" />
            </svg>
          ))}
        </span>
      </span>
      <span>{textField(open ? 'site.shared.close' : 'site.shared.menuButton')}</span>
    </>
  )
}

export function HomeNavigation({ items }: { items: readonly { label: string; to: string }[] }) {
  const field = useSiteValue()
  const { active } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const { t } = useContent()
  const mobile = useIsMobile()
  const initial = items.findIndex(item => item.to !== '/directions')
  const [picked, setSelected] = useState<number | null>(null)
  const selected = picked ?? initial
  const switchTimer = useRef<number | undefined>(undefined)
  const phone = t('contacts.phone')
  const current = items[selected]
  const directionsOpen = current.to === '/directions'

  function cancelSwitch() {
    window.clearTimeout(switchTimer.current)
  }

  useEffect(() => cancelSwitch, [])

  function select(index: number) {
    cancelSwitch()
    setSelected(index)
  }

  function preview(index: number) {
    if (mobile || index === selected) return
    // Let the pointer cross neighbouring rows on its way to the right column.
    cancelSwitch()
    if (directionsOpen) switchTimer.current = window.setTimeout(() => setSelected(index), 200)
    else setSelected(index)
  }

  return (
    <Portal>
      <Overlay className="home-navigation__backdrop" />
      <Content className="home-navigation" aria-describedby={undefined} data-lenis-prevent
        onInteractOutside={event => {
          if (event.target instanceof Element && event.target.closest('.type-dock,.inline-tools')) event.preventDefault()
        }}
        onCloseAutoFocus={() => { cancelSwitch(); setSelected(null) }}>
        <Title className="sr-only">{field('site.shared.menuTitle')}</Title>
        <Close className="home-navigation__close" aria-label={field('site.shared.closeMenu')}>
          {textField('site.shared.close')} <MenuGrid />
        </Close>
        <div className="home-navigation__body">
          <nav className="home-navigation__links" aria-label={field('site.shared.navLabel')}>
            {items.map(({ label, to }, index) => {
              const directions = to === '/directions'
              const row = <>
                <small>{textField('site.auto.menu.' + to.slice(1), String(index + 1).padStart(2, '0'))}</small>
                <span className="home-navigation__label">
                  <MenuLabel name={'site.shared.' + to.slice(1)} label={label} />
                </span>
                {to === '/projects' && <sup>{textField('site.auto.projectCount', '(' + visibleProjects(content).length + ')')}</sup>}
                {directions && mobile ? <ChevronDown aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
              </>
              const props = {
                className: 'home-navigation__entry',
                'aria-label': label,
                'data-current': index === selected,
                'aria-expanded': directions ? directionsOpen : undefined,
                'aria-controls': directions ? 'home-directions' : undefined,
              }
              return <Fragment key={to}>
                {directions && mobile ? (
                  <button type="button" {...props} onClick={() => select(directionsOpen ? initial : index)}>{row}</button>
                ) : (
                  <Close asChild>
                    <Link {...props} to={to}
                      onPointerEnter={event => { if (event.pointerType === 'mouse') preview(index) }}
                      onPointerMove={event => { if (directionsOpen && event.movementX > 0) preview(index) }}
                      onPointerLeave={cancelSwitch}
                      onFocus={event => { if (!mobile && event.currentTarget.matches(':focus-visible')) select(index) }}
                      onClick={event => {
                        if (directions && event.detail && window.matchMedia('(hover: none)').matches) {
                          event.preventDefault()
                          select(directionsOpen ? initial : index)
                        }
                      }}>
                      {row}
                    </Link>
                  </Close>
                )}
                {directions && (
                  <ul id="home-directions" className="home-navigation__directions" hidden={!directionsOpen}
                    aria-label={field('site.shared.catalog')} onPointerEnter={cancelSwitch}>
                    <li>
                      <Close asChild><Link to={to}>{textField('site.shared.allDirections')} <ArrowUpRight aria-hidden="true" /></Link></Close>
                    </li>
                    {navDirections(content).map(({ slug, menu }) => (
                      <li key={slug}>
                        <Close asChild><Link to={safeLink(textAt(content, `card.${slug}.link`, ''), `/directions/${slug}`)}>{textField(`card.${slug}.title`, menu)}</Link></Close>
                      </li>
                    ))}
                  </ul>
                )}
              </Fragment>
            })}
          </nav>
          <div className="home-navigation__side" aria-hidden={active ? undefined : true}>
            <div className="home-navigation__preview" hidden={directionsOpen}>
              {items.map(({ to }, index) => previews[to] && (
                <img key={to} src={field(previews[to]).split('#cms=')[0]} alt="" data-current={index === selected} />
              ))}
              <small key={current.to + '-number'}>{textField('site.auto.preview.' + current.to.slice(1), String(selected + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0'))}</small>
              <span key={current.to}><TextPlacement.Provider value="menuPreview">{textField('site.shared.' + current.to.slice(1), current.label)}</TextPlacement.Provider></span>
            </div>
          </div>
        </div>
        <div className="home-navigation__bottom">
          <div className="home-navigation__contacts">
            <a href={`tel:${phone.replace(/[^+\d]/g, '')}`}>{contentField('contacts.phone', phone)}</a>
            <a href={`mailto:${t('contacts.email')}`}>{contentField('contacts.email', t('contacts.email'))}</a>
          </div>
          <Close asChild>
            <Link to="/contacts" className="home-navigation__start">
              {textField('site.home.startProject')} <ArrowUpRight size={17} />
            </Link>
          </Close>
        </div>
      </Content>
    </Portal>
  )
}
