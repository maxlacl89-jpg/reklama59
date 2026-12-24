import { useRef, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ArrowDownUp, ChevronDown, FolderOpen, ImagePlus, Package, Plus, Search, Settings2, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import * as Dialog from '@radix-ui/react-dialog'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { SitePhoto } from '@/components/site/SitePhoto'
import { OrderedItems } from '@/components/site/OrderedItems'
import { AnimatedField } from '@/components/site/WordReveal'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { LeadForm, type LeadFormHandle } from '@/components/site/LeadForm'
import { blockVisible } from '@/lib/page-blocks'
import { useSiteSnapshot } from '@/lib/site-cms'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { constructionKey } from '@/data/advertising'
import { catalogOrder, priceLabel, signage, type SignItem } from '@/lib/signage'
import SignageManager, { type ManagerView } from './SignageManager'
import { ProductNav } from './Production'
import './Advertising.css'

const orderKey = 'site.advertising.blockOrder'

function ProductPhoto({ item }: { item: SignItem }) {
  const { active, choose } = useInlineEditing()
  const key = constructionKey(item, 'photo')
  const src = useSiteValue()(key, item.photo)
  if (src.split('#cms=')[0]) return <SitePhoto fieldKey={key} src={src} loading="lazy" alt={item.title} />
  return active ? <button className="metal-photo-empty" onClick={() => choose(key)}><ImagePlus /> Добавить фото</button>
    : <Package className="metal-placeholder" aria-hidden strokeWidth={1.2} />
}

export default function Advertising() {
  const field = useSiteValue()
  const { active, busy } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('')
  const [view, setView] = useState<ManagerView | null>(null)
  const [params, setParams] = useSearchParams()
  const form = useRef<LeadFormHandle>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const hasForm = blockVisible(content, orderKey, 'callback')
  const catalog = blockVisible(content, orderKey, 'catalog')
  const data = signage(content)
  const visible = data.items.filter(i => i.visible)
  const items = active ? data.items.filter(i => !i.deleted) : visible
  const groups = data.groups.filter(g => active || (!g.hidden && visible.some(i => i.groups.includes(g.slug))))
  const current = groups.some(g => g.slug === filter) ? filter : ''
  const categories = (item: SignItem) => groups.filter(g => item.groups.includes(g.slug)).map(g => g.title).join(' · ')
  const matched = items.filter(item => [item.title, item.materials, item.text, categories(item)]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const shown = matched.filter(i => !current || i.groups.includes(current))
  if (!active && sort) shown.sort((a, b) => {
    if (sort === 'title') return a.title.localeCompare(b.title, 'ru')
    if (!a.price || !b.price) return Number(!a.price) - Number(!b.price)
    return sort === 'asc' ? a.price - b.price : b.price - a.price
  })
  const selected = !active && catalog ? visible.find(i => i.slug === params.get('product')) : undefined

  function select(slug?: string) {
    const next = new URLSearchParams(params)
    if (slug) next.set('product', slug)
    else next.delete('product')
    setParams(next, { replace: true, preventScrollReset: true })
  }
  function reset() { setFilter(''); setQuery(''); setSort('') }
  function manage(next: ManagerView | null) {
    if (!next) reset()
    setView(next)
  }

  return <div className="production-page">
    <PageBlocks orderKey={orderKey} inset>
      <Block id="intro" label="Обложка и описание">
        <header className="signage-hero">
          <SitePhoto className="signage-hero__media" fieldKey="site.advertising.hero" src={field('site.advertising.hero')}
            alt={active ? field('site.production.offerHeading') : ''} fetchPriority="high" />
          <div className="signage-hero__inner editorial-wrap">
            <ProductNav />
            <h1><AnimatedField fieldKey="site.production.offerHeading" heading delay={60} /></h1>
            <p><AnimatedField fieldKey={contentKey('production.riText')} delay={175} /></p>
            {hasForm ? <button className="signage-action" onClick={() => form.current?.apply('')}>
              {textField('site.production.action')}<ArrowDownRight size={19} aria-hidden />
            </button> : <Link to="/contacts" className="signage-action">
              {textField('site.production.action')}<ArrowUpRight size={19} aria-hidden />
            </Link>}
          </div>
        </header>
      </Block>
      <Block id="catalog" label="Каталог конструкций" empty={!items.length && !active}>
        <section className="signage-catalog">
          <div className="editorial-wrap">
            <div className="signage-heading">
              <h2><AnimatedField fieldKey={contentKey('production.riTitle')} heading />
                <sup aria-live="polite" aria-atomic="true">{String(shown.length).padStart(2, '0')}</sup>
              </h2>
            </div>
            {active && <div className="metal-admin">
              <button disabled={busy || !groups.length} onClick={() => manage('new')}><Plus size={18} />Добавить товар</button>
              <button disabled={busy} id="open-signage-manager" onClick={() => manage('items')}><Settings2 size={18} />Управление конструкциями</button>
              <button disabled={busy} onClick={() => manage('groups')}><FolderOpen size={18} />Категории</button>
              {!groups.length && <span>Сначала добавьте категорию.</span>}
              {view && <SignageManager data={data} view={view} open={manage} category={current} />}
            </div>}
            <div className="metal-groups" role="group" aria-label="Категории конструкций">
              <button aria-pressed={!current} onClick={() => setFilter('')}>{textField('site.advertising.all')}<sup>{matched.length}</sup></button>
              {groups.map(g => <button key={g.slug} aria-pressed={g.slug === current} onClick={() => setFilter(g.slug)}>
                {active ? g.title : textField(g.key)}{g.hidden && ' · скрыта'}<sup>{matched.filter(i => i.groups.includes(g.slug)).length}</sup>
              </button>)}
            </div>
            <div className="metal-tools">
              <label className="metal-search"><Search size={19} /><input type="search" aria-label="Поиск конструкций"
                placeholder="Название или материал" value={query} onChange={event => setQuery(event.target.value)} /></label>
              {!active && <label className="metal-sort"><ArrowDownUp size={17} />
                <select aria-label="Сортировка" value={sort} onChange={event => setSort(event.target.value)}>
                  <option value="">По умолчанию</option><option value="title">По названию</option>
                  {visible.some(i => i.price) && <><option value="asc">Сначала дешевле</option><option value="desc">Сначала дороже</option></>}
                </select><ChevronDown size={16} /></label>}
            </div>
            {(current || query || (!active && sort)) && <div className="metal-reset">
              <span>Найдено — {shown.length}</span><button onClick={reset}><X size={15} />Сбросить</button>
            </div>}
            {!shown.length && <p className="metal-empty">{items.length ? 'По вашим условиям ничего не найдено.' : 'Добавьте первый товар в каталог.'}</p>}
            <div className="metal-grid">
              <OrderedItems items={shown} id={i => i.slug} label="Конструкция" orderKey={catalogOrder} resolved allIds={data.items.map(i => i.slug)}>
                {(item, _, row) => <article className="metal-card sign-card" {...row.props}>
                  {row.grip}
                  <div className="metal-picture">
                    <ProductPhoto item={item} />
                    <span className="metal-status" data-status={active && !item.visible ? 'hidden' : 'order'}>
                      {active && !item.visible ? item.hidden ? 'Скрыт' : 'Категории скрыты' : item.timing || 'На заказ'}
                    </span>
                  </div>
                  <div className="metal-caption">
                    <div className="sign-category">{categories(item)}</div>
                    <h3>{textField(item.key + 'title')}</h3>
                    {active && <p>{textField(item.key + 'text')}</p>}
                    <strong>{priceLabel(item)}</strong>
                    {!active && <button aria-label={'Открыть · ' + item.title} onClick={event => {
                      trigger.current = event.currentTarget
                      select(item.slug)
                    }}><ArrowUpRight aria-hidden /></button>}
                  </div>
                  {active && <div className="metal-settings">
                    <button disabled={busy} onClick={() => manage({ item })}>Настройки товара <ArrowUpRight size={16} /></button>
                  </div>}
                </article>}
              </OrderedItems>
            </div>
          </div>
        </section>
      </Block>
      <Block id="callback" label="Заявка на изготовление">
        <LeadForm construction={{ ref: form, titles: catalog ? visible.map(i => i.title) : [] }} />
      </Block>
    </PageBlocks>
    <Dialog.Root open={!!selected} onOpenChange={state => { if (!state) select() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="metal-overlay" data-lenis-prevent>
          <Dialog.Content className="metal-dialog" onCloseAutoFocus={e => { e.preventDefault(); trigger.current?.focus({ preventScroll: true }) }}>
            <Dialog.Close className="metal-close" aria-label="Закрыть"><X size={20} /></Dialog.Close>
            {selected && <div className="metal-product sign-detail">
              <div className="metal-picture"><ProductPhoto item={selected} /></div>
              <div className="metal-info">
                <div className="metal-meta">{categories(selected)}</div>
                <Dialog.Title>{selected.title}</Dialog.Title>
                <Dialog.Description>{selected.text || 'Изготовление по индивидуальному заказу.'}</Dialog.Description>
                <dl>
                  {selected.materials && <div><dt>Материалы</dt><dd>{selected.materials}</dd></div>}
                  <div><dt>Срок изготовления</dt><dd>{selected.timing || 'По согласованию'}</dd></div>
                </dl>
                <div className="metal-buy"><strong>{priceLabel(selected)}</strong></div>
                {hasForm ? <button className="production-action" onClick={() => {
                  select()
                  form.current?.apply(selected.title)
                }}>{textField('site.advertising.order')}<ArrowDownRight size={18} /></button>
                  : <Link to="/contacts" className="production-action">{textField('site.advertising.order')}<ArrowUpRight size={18} /></Link>}
                <small>Менеджер уточнит размеры и согласует стоимость.</small>
              </div>
            </div>}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  </div>
}
