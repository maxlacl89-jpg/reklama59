import { useRef, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ArrowDownUp, ChevronDown, FolderOpen, Plus, Search, Settings2, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import * as Dialog from '@radix-ui/react-dialog'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { OrderedItems } from '@/components/site/OrderedItems'
import { AnimatedField } from '@/components/site/WordReveal'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { LeadForm, type LeadFormHandle } from '@/components/site/LeadForm'
import { blockVisible } from '@/lib/page-blocks'
import { useSiteSnapshot } from '@/lib/site-cms'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { catalogOrder, priceLabel, signage, type SignItem } from '@/lib/signage'
import { CartButton, CatalogDialog, ProductPhoto, Quantity } from '@/components/site/CatalogOrder'
import { useCatalogCart } from '@/lib/use-catalog-cart'
import { validQuantity } from '@/lib/metal'
import SignageManager, { type ManagerView } from './SignageManager'
import { CatalogPage } from './Production'
import './Advertising.css'

const orderKey = 'site.advertising.blockOrder'

function Construction({ item, categories, inCart, add }: {
  item: SignItem; categories: string; inCart: number; add: (quantity: number) => void
}) {
  const [quantity, setQuantity] = useState(1)
  const unit = item.unit || 'шт.'
  const valid = validQuantity(quantity, unit) && quantity + inCart <= 99999
  return <div className="metal-product sign-detail">
    <div className="metal-picture"><ProductPhoto item={item} /></div>
    <div className="metal-info">
      <div className="metal-meta">{categories}</div>
      <Dialog.Title>{item.title}</Dialog.Title>
      <Dialog.Description>{item.text || 'Изготовление по индивидуальному заказу.'}</Dialog.Description>
      <dl>
        {item.materials && <div><dt>Материалы</dt><dd>{item.materials}</dd></div>}
        <div><dt>Срок изготовления</dt><dd>{item.timing || 'По согласованию'}</dd></div>
      </dl>
      <div className="metal-buy">
        <strong>{priceLabel(item)}</strong>
        <Quantity item={{ title: item.title, unit }} value={quantity} set={setQuantity} />
      </div>
      {inCart > 0 && <p>В корзине уже есть {inCart.toLocaleString('ru-RU')} {unit}</p>}
      {!valid && <p role="alert">Укажите количество больше нуля. Максимум в корзине — 99 999.</p>}
      <button className="production-action" disabled={!valid} onClick={() => add(quantity)}>
        {textField('site.advertising.order')}
        {valid && item.price > 0 && <span>{priceLabel({ ...item, price: item.price * quantity, unit: '' })}</span>}
      </button>
      <small>Менеджер уточнит размеры и согласует стоимость.</small>
    </div>
  </div>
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
  const cart = useCatalogCart('advertising', !!selected, select)

  function reset() { setFilter(''); setQuery(''); setSort('') }
  function manage(next: ManagerView | null) {
    if (!next) reset()
    setView(next)
  }

  return <CatalogPage>
    <PageBlocks orderKey={orderKey}>
      <Block id="intro" label="Заголовок и описание">
        <header className="signage-intro editorial-wrap">
          <div className="metal-heading">
            <h1><AnimatedField fieldKey="site.production.offerHeading" heading /></h1>
          </div>
          <p className="metal-intro">{textField(contentKey('production.riText'))}</p>
          <div className="signage-actions">
            {hasForm ? <button className="signage-consult" onClick={() => form.current?.apply('')}>
              {textField('site.production.action')}<ArrowDownRight size={17} aria-hidden />
            </button> : <Link to="/contacts" className="signage-consult">
              {textField('site.production.action')}<ArrowUpRight size={17} aria-hidden />
            </Link>}
            {!active && catalog && <CartButton cart={cart} />}
          </div>
        </header>
      </Block>
      <Block id="catalog" label="Каталог конструкций" empty={!items.length && !active}>
        <section className="metal-section signage-catalog" aria-label={field(contentKey('production.riTitle'))}>
          <div className="editorial-wrap">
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
              <span role="status">Найдено — {shown.length}</span><button onClick={reset}>Сбросить фильтры <X size={15} /></button>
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
                      cart.trigger.current = event.currentTarget
                      select(item.slug)
                    }}><ArrowUpRight aria-hidden /></button>}
                  </div>
                  {active && <div className="metal-settings">
                    <button disabled={busy} onClick={() => manage({ item })}>Настройки товара <ArrowUpRight size={16} /></button>
                  </div>}
                </article>}
              </OrderedItems>
            </div>
            {!!cart.lines.length && !active && !cart.open && <CartButton cart={cart} compact />}
          </div>
        </section>
      </Block>
      <Block id="callback" label="Заявка на изготовление">
        <LeadForm construction={{ ref: form, titles: catalog ? visible.map(i => i.title) : [] }} />
      </Block>
    </PageBlocks>
    {catalog && <CatalogDialog cart={cart}>
      {selected && <Construction key={selected.slug} item={selected} categories={categories(selected)}
        inCart={cart.amount(selected.slug)} add={n => cart.add(selected.slug, n, selected.unit)} />}
    </CatalogDialog>}
  </CatalogPage>
}
