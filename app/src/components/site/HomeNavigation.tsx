import { useState } from 'react'
import { Close, Content, Overlay, Portal, Title } from '@radix-ui/react-dialog'
import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react'
import { Link } from 'react-router'
import { DIRECTIONS, PROJECTS } from '@/data/content'
import { useContent } from '@/lib/content'
import { useSiteValue } from '@/lib/site-fields'
import { useSiteSnapshot, safeLink, textAt } from '@/lib/site-cms'
import { textField, contentField, useInlineEditing } from './InlineField'
import { TextPlacement, useTextStyle } from '@/lib/typography'
import { formattedText } from './FormattedText'
import './HomeNavigation.css'

const previews: Record<string, string> = {
  '/company': 'site.company.workshopPhoto',
  '/directions': 'site.home.stelePhoto',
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

export function HomeNavigation({ items }: { items: readonly { label: string; to: string }[] }) {
  const field = useSiteValue()
  const { active } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const { t } = useContent()
  const [selected, setSelected] = useState(0)
  const phone = t('contacts.phone')
  const current = items[selected]

  return (
    <Portal>
      <Overlay className="home-navigation__backdrop" />
      <Content className="home-navigation" aria-describedby={undefined} data-lenis-prevent
        onInteractOutside={event => {
          if (event.target instanceof Element && event.target.closest('.type-dock,.inline-tools')) event.preventDefault()
        }}
        onCloseAutoFocus={() => setSelected(0)}>
        <Title className="sr-only">{field('site.shared.menuTitle')}</Title>
        <Close className="home-navigation__close" aria-label={field('site.shared.closeMenu')}>
          {textField('site.shared.close')} <MenuGrid />
        </Close>
        <div className="home-navigation__body">
          <nav className="home-navigation__links" aria-label={field('site.shared.navLabel')}>
            {items.map(({ label, to }, index) => (
              <Close asChild key={to}>
                <Link to={to} aria-label={label} onMouseEnter={() => setSelected(index)} onFocus={() => setSelected(index)}
                  data-current={index === selected}>
                  <small>{textField('site.auto.menu.' + to.slice(1), String(index + 1).padStart(2, '0'))}</small>
                  <span className="home-navigation__label">
                    <MenuLabel name={'site.shared.' + to.slice(1)} label={label} />
                  </span>
                  {to === '/projects' && <sup>{textField('site.auto.projectCount', '(' + PROJECTS.length + ')')}</sup>}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Close>
            ))}
          </nav>
          <div className="home-navigation__side" aria-hidden={active ? undefined : true}>
            <div className="home-navigation__preview">
              {items.map(({ to }, index) => (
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
        <details className="home-navigation__directions">
          <summary>{textField('site.shared.catalog')} <ChevronDown size={16} aria-hidden="true" /></summary>
          <ul>
            {DIRECTIONS.map(({ slug, menu }) => (
              <li key={slug}>
                <Close asChild><Link to={safeLink(textAt(content, `card.${slug}.link`, ''), `/directions/${slug}`)}>{textField(`card.${slug}.title`, menu)}</Link></Close>
              </li>
            ))}
          </ul>
        </details>
      </Content>
    </Portal>
  )
}
