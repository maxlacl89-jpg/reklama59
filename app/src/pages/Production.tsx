import { ArrowUpRight, MoveLeft } from 'lucide-react'
import { Link, Navigate, NavLink, useLocation } from 'react-router'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { SitePhoto } from '@/components/site/SitePhoto'
import { AnimatedField } from '@/components/site/WordReveal'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { LeadForm, PageHeader } from '@/components/site/ui'
import { blockIds, blockVisible } from '@/lib/page-blocks'
import { useSiteSnapshot } from '@/lib/site-cms'
import { contentKey, fields, useSiteValue } from '@/lib/site-fields'
import MetalCatalog from './MetalCatalog'
import './Production.css'

const orderKey = 'site.production.blockOrder'

function ProductLink({ metal = false }: { metal?: boolean }) {
  const field = useSiteValue()
  const { active } = useInlineEditing()
  const title = metal ? contentKey('production.metalTitle') : 'site.production.adLink'
  const photo = metal ? contentKey('production.metalImage') : 'site.production.cover'
  const src = field(photo)
  const lightCover = src.split('#cms=')[0] === fields[photo].value
  const arrow = <ArrowUpRight aria-hidden strokeWidth={1.6} />
  const linkProps = { className: 'production-link__arrow', 'aria-label': field(title) }

  return <div className="production-link" data-light={lightCover || undefined} data-editing={active || undefined}>
    <SitePhoto fieldKey={photo} src={src} alt={active ? field(title) : ''} fetchPriority="high" />
    <div className="production-link__index">
      <span aria-hidden>{metal ? '01' : '02'}</span>
      {textField(metal ? 'site.production.catalogLabel' : 'site.production.customLabel')}
    </div>
    <div className="production-link__caption">
      <span>{textField(title)}</span>
      <Link {...linkProps} to={metal ? '/production/metal' : '/production/advertising'}>{arrow}</Link>
    </div>
  </div>
}

function ProductNav() {
  const field = useSiteValue()
  return <nav className="product-nav" aria-label="Каталоги продукции">
    <Link to="/production"><MoveLeft size={17} />{field('site.shared.production')}</Link>
    <div>
      <NavLink to="/production/metal">{field(contentKey('production.metalTitle'))}</NavLink>
      <NavLink to="/production/advertising">{field('site.production.adLink')}</NavLink>
    </div>
  </nav>
}

export function CatalogPage({ children }: { children: React.ReactNode }) {
  return <div className="production-page production-catalog">
    <div className="editorial-wrap"><ProductNav /></div>
    {children}
  </div>
}

export function MetalPage() {
  const { content } = useSiteSnapshot()
  const { active, changeBatch } = useInlineEditing()
  // An old hidden or removed block must not become public just because the catalog moved.
  const legacyHidden = !blockVisible(content, orderKey, 'metal')
  function restore() {
    const patch: Record<string, string | undefined> = {}
    for (const suffix of ['.hidden', '.removed']) {
      const key = orderKey + suffix
      const ids = blockIds(content, key)
      ids.delete('metal')
      patch[key] = [...ids].join(',') || undefined
    }
    changeBatch?.(patch)
  }
  return <CatalogPage>
    <PageBlocks orderKey="site.metal.blockOrder">
      <Block id="metal" label="Каталог металлопроката" empty={legacyHidden}>
        {legacyHidden ? active && <div className="editorial-wrap metal-admin">
          <button onClick={restore}>Вернуть ранее скрытый каталог металлопроката</button>
        </div> : <MetalCatalog />}
      </Block>
      <Block id="callback" label="Заказать звонок"><LeadForm /></Block>
    </PageBlocks>
  </CatalogPage>
}

export default function Production() {
  const { content } = useSiteSnapshot()
  const { hash, search } = useLocation()
  if (hash === '#advertising') return <Navigate replace to={{ pathname: '/production/advertising', search }} />
  if (hash === '#metal' || new URLSearchParams(search).has('product')) return <Navigate replace to={{ pathname: '/production/metal', search }} />
  const metal = blockVisible(content, orderKey, 'metal') && blockVisible(content, 'site.metal.blockOrder', 'metal')

  return (
    <div className="production-page">
      <PageBlocks orderKey={orderKey} inset frames={{
        choices: children => <nav className="production-choices editorial-wrap" aria-label="Разделы продукции">{children}</nav>,
      }}>
        <Block id="intro" label="Заголовок и описание">
          <div className="production-head">
            <PageHeader
              title={<AnimatedField fieldKey={contentKey('production.heading')} heading delay={60} />}
              text={<AnimatedField fieldKey={contentKey('production.intro')} delay={160} />}
            />
          </div>
        </Block>
        <Block id="metalLink" label="Обложка металлопроката" frame="choices" empty={!metal}>
          {metal && <ProductLink metal />}
        </Block>
        <Block id="advertising" label="Обложка рекламных конструкций" frame="choices">
          <ProductLink />
        </Block>
        <Block id="callback" label="Заказать звонок">
          <LeadForm />
        </Block>
      </PageBlocks>
    </div>
  )
}
