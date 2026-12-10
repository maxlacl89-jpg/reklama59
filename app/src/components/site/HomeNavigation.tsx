import { textField, contentField } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { useSiteValue } from '@/lib/site-fields'
import { useSiteSnapshot, safeLink, textAt } from '@/lib/site-cms'
import { Close, Content, Overlay, Portal, Title } from '@radix-ui/react-dialog'
import { ArrowUpRight, ChevronDown, X } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router'
import { DIRECTIONS, PROJECTS } from '@/data/content'
import { useContent } from '@/lib/content'
import './HomeNavigation.css'

const featuredIndex = PROJECTS.findIndex(({ slug }) => slug === 'krasnaya')
const featuredProject = PROJECTS[featuredIndex]

export function HomeNavigation({ items }: { items: readonly { label: string; to: string }[] }) {
  const field = useSiteValue()
  const { content: publishedDirections } = useSiteSnapshot()
  const { t } = useContent()
  const closeButton = useRef<HTMLButtonElement>(null)
  const phone = t('contacts.phone')
  const email = t('contacts.email')
  const links = [...items, { label: field('site.shared.excursions'), to: '/excursions' }]

  return (
    <Portal>
      <Overlay className="home-navigation__backdrop">
        <Content
          className="home-navigation"
          aria-describedby={undefined}
          data-lenis-prevent
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            closeButton.current?.focus()
          }}
        >
          <Title className="sr-only">{textField('site.shared.menuTitle')}</Title>
          <div className="home-navigation__top">
            <Close asChild>
              <Link to="/" aria-label={field('site.shared.home')}>
                <SitePhoto src={field('site.shared.logo')} alt={field('site.shared.logoAlt')} width="123" height="28" />
              </Link>
            </Close>
            <Close ref={closeButton} className="home-navigation__close" aria-label={field('site.shared.closeMenu')}>{textField('site.shared.close')}{' '}<X aria-hidden="true" />
            </Close>
          </div>

          <div className="home-navigation__body">
            <nav className="home-navigation__links" aria-label={field('site.shared.navLabel')}>
              {links.map(({ label, to }) => (
                <Close asChild key={to}>
                  <Link to={to}>
                    <span>{textField('site.shared.'+to.slice(1),label)}</span>
                    <ArrowUpRight aria-hidden="true" />
                  </Link>
                </Close>
              ))}
            </nav>

            <div className="home-navigation__side">
              {featuredProject && (
                <Close asChild>
                  <Link to={`/projects/${featuredProject.slug}`} className="home-navigation__project">
                    <div className="home-navigation__project-image">
                      <SitePhoto data-photo-cursor src={t(`projects.items.${featuredIndex}.cover`) || featuredProject.cover} alt="" />
                    </div>
                    <div className="home-navigation__project-caption">
                      <span>
                        <small>{textField('site.shared.featured')}</small>
                        <strong>{contentField(`projects.items.${featuredIndex}.title`, featuredProject.title)}</strong>
                      </span>
                      <ArrowUpRight aria-hidden="true" />
                    </div>
                  </Link>
                </Close>
              )}

              <div className="home-navigation__contacts">
                <a className="home-navigation__phone" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>{contentField('contacts.phone',phone)}</a>
                <a href={`mailto:${email}`}>{contentField('contacts.email',email)}</a>
                <p>{contentField('contacts.address')}<br />{contentField('contacts.hours')}</p>
              </div>

              <details className="home-navigation__directions">
                <summary>{textField('site.shared.catalog')}{' '}<ChevronDown aria-hidden="true" /></summary>
                <ul>
                  {DIRECTIONS.map(({ slug, menu }) => (
                    <li key={slug}>
                      <Close asChild><Link to={safeLink(textAt(publishedDirections, `card.${slug}.link`, ''), `/directions/${slug}`)}>{textField(`card.${slug}.title`, menu)}</Link></Close>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </div>
        </Content>
      </Overlay>
    </Portal>
  )
}
