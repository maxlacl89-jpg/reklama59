import { useState } from 'react'
import { useSearchParams } from 'react-router'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowDownUp, ArrowUpRight, ChevronDown, FolderOpen, Plus, Search, X } from 'lucide-react'
import { OrderedItems } from '@/components/site/OrderedItems'
import { CartButton, CatalogDialog, ProductPhoto, Quantity } from '@/components/site/CatalogOrder'
import { useCatalogCart } from '@/lib/use-catalog-cart'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { AnimatedField } from '@/components/site/WordReveal'
import { useSiteSnapshot } from '@/lib/site-cms'
import { contentKey } from '@/lib/site-fields'
import MetalBatch from './MetalBatch'
import { selectResults } from '@/lib/metal-batch'
import MetalEditor, { type EditorView } from './MetalEditor'
import { availability, metalKey, type Metal, type Option, type Stock } from '@/data/metal'
import { catalog, firstOption, groupOrder, lineId, matchOptions, metalGroups, metalOrder, minPrice } from '@/lib/metal'

const rubles = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
const money = (n: number) => rubles.format(n) + ' ₽'
const per = (item: Metal) => item.unit ? ' / ' + item.unit : ''
const plural = new Intl.PluralRules('ru')
const count = (n: number) => n + (plural.select(n) === 'one' ? ' товар' : plural.select(n) === 'few' ? ' товара' : ' товаров')

function Status({ stock }: { stock: Stock }) {
  return <span className="metal-status" data-status={stock}>{availability[stock]}</span>
}

function Product({ item, option, onSelect, onAdd, inCart }: {
  item: Metal; option: Option; onSelect: (code: string) => void; onAdd: (quantity: number) => void; inCart: number
}) {
  const [quantity, setQuantity] = useState(1)
  const valid = quantity > 0 && quantity + inCart <= 99999
  return <div className="metal-product">
    <div className="metal-picture">
      <ProductPhoto item={item} />
    </div>
    <div className="metal-info">
      <div className="metal-meta"><Status stock={option.stock} /> {item.article && <span>Арт. {item.article}</span>}</div>
      <Dialog.Title>{item.title}</Dialog.Title>
      <Dialog.Description>{item.description}</Dialog.Description>
      {item.options.length > 1 && <fieldset>
        <legend>{item.dimension}</legend>
        <div className="metal-sizes">
          {item.options.map(o => <button key={o.code} aria-pressed={option.code === o.code}
            onClick={() => onSelect(o.code)}>{o.size}</button>)}
        </div>
      </fieldset>}
      <dl>
        {item.options.length === 1 && option.size && <div><dt>{item.dimension}</dt><dd>{option.size}</dd></div>}
        {option.steel && <div><dt>Марка стали</dt><dd>{option.steel}</dd></div>}
        {option.standard && <div><dt>ГОСТ по каталогу</dt><dd>{option.standard}</dd></div>}
        {option.finish && <div><dt>Вид проката</dt><dd>{option.finish}</dd></div>}
        {!item.unit && <div><dt>Фасовка</dt><dd>Уточняется при заказе</dd></div>}
      </dl>
      <div className="metal-buy">
        <strong aria-live="polite">{item.from && 'от '}{money(option.price)}<small>{per(item)}</small></strong>
        <Quantity item={item} value={quantity} set={setQuantity} />
      </div>
      {inCart > 0 && <p>В корзине уже есть {rubles.format(inCart)} {item.unit || 'ед.'}</p>}
      {!valid && <p role="alert">Укажите количество больше нуля. Максимум в корзине — 99 999.</p>}
      <button className="production-action" disabled={!valid} onClick={() => onAdd(quantity)}>
        Добавить в корзину {valid && <span>{item.from && 'от '}{money(quantity * option.price)}</span>}
      </button>
      <small>Цену и наличие подтвердит менеджер.</small>
    </div>
  </div>
}

export default function MetalCatalog() {
  const { active, busy } = useInlineEditing()
  const [picked, setPicked] = useState<string[]>([])
  const [visibility, setVisibility] = useState('')
  const visibilityFilter = active ? visibility : ''
  const { content } = useSiteSnapshot()
  const groups = metalGroups(content, active)
  const [editor, setEditor] = useState<EditorView | null>(null)
  const [params, setParams] = useSearchParams()
  const [filter, setGroup] = useState('')
  const group = groups.some(g => g.id === filter) ? filter : ''
  const [query, setQuery] = useState('')
  const [ready, setReady] = useState(false)
  const [sort, setSort] = useState('')
  const items = catalog(content, active)
  const hiddenGroups = new Set(groups.filter(g => g.hidden).map(g => g.id))
  const matched = items.flatMap(item => {
    const hidden = content[metalKey(item.slug) + 'hidden'] === '1' || hiddenGroups.has(String(item.group))
    if (visibilityFilter && hidden !== (visibilityFilter === 'hidden')) return []
    const options = matchOptions(item, query, ready)
    return options.length ? [{ ...item, options }] : []
  })
  const results = matched.filter(item => !group || String(item.group) === group)
  if (sort && !active) results.sort((a, b) => (minPrice(a.options) - minPrice(b.options)) * (sort === 'asc' ? 1 : -1))
  const selected = items.find(item => item.slug === params.get('product'))
  const option = selected?.options.find(o => o.code === params.get('size')) ?? selected?.options[0]
  const limited = group || query || ready || visibilityFilter
  function select(item?: Metal, code?: string) {
    const next = new URLSearchParams(params)
    if (item && code) {
      next.set('product', item.slug)
      next.set('size', code)
    } else {
      next.delete('product')
      next.delete('size')
    }
    setParams(next, { replace: true, preventScrollReset: true })
  }
  const cart = useCatalogCart('metal', !!selected, select)

  function reset() {
    setQuery(''); setReady(false); setGroup(''); setSort(''); setVisibility('')
  }
  function focus(category: string, slug?: string) {
    reset()
    setGroup(category)
    if (slug) requestAnimationFrame(() => document.getElementById('metal-' + slug)?.scrollIntoView({ block: 'center' }))
  }

  return <section className="metal-section" id="metal">
    <div className="editorial-wrap">
      <div className="metal-heading">
        <h1><AnimatedField fieldKey={contentKey('production.metalTitle')} heading /></h1>
        {!active && <CartButton cart={cart} />}
      </div>
      <p className="metal-intro">{textField(contentKey('production.metalText'))}</p>
      {active && <div className="metal-admin">
        <button type="button" disabled={!groups.length} onClick={() => setEditor('new')}><Plus size={18} /> Добавить товар</button>
        <button type="button" onClick={() => setEditor('groups')}><FolderOpen size={18} /> Категории</button>
        {!groups.length && <span>Сначала добавьте категорию.</span>}
        {editor && <MetalEditor view={editor} groups={groups} items={items} filter={group} focus={focus} close={() => setEditor(null)} />}
      </div>}
      <div className="metal-groups" role="group" aria-label="Категории металлопроката">
        <button aria-pressed={!group} onClick={() => setGroup('')}>Все<sup>{matched.length}</sup></button>
        <OrderedItems items={groups} id={g => g.id} orderKey={groupOrder} label="Группа" resolved>
          {(g, _, row) => <div {...row.props}>
            {row.grip}
            <button aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
              {active ? g.title : textField(g.key)}{g.hidden && ' · скрыта'}<sup>{matched.filter(item => String(item.group) === g.id).length}</sup>
            </button>
          </div>}
        </OrderedItems>
      </div>
      <div className="metal-tools">
        <label className="metal-search">
          <Search size={19} /><input type="search" aria-label="Поиск по металлопрокату" placeholder="Название, размер, марка стали или артикул"
            value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <label className="metal-ready"><input type="checkbox" checked={ready} onChange={event => setReady(event.target.checked)} />В наличии</label>
        <label className="metal-sort"><ArrowDownUp size={16} />
          {active ? <select aria-label="Видимость в каталоге" value={visibility} onChange={event => setVisibility(event.target.value)}>
            <option value="">Все товары</option>
            <option value="shown">На сайте</option>
            <option value="hidden">Скрытые</option>
          </select> : <select aria-label="Сортировка" value={sort} onChange={event => setSort(event.target.value)}>
            <option value="">По умолчанию</option>
            <option value="asc">Сначала дешевле</option>
            <option value="desc">Сначала дороже</option>
          </select>}<ChevronDown size={16} />
        </label>
      </div>
      {limited && <div className="metal-reset"><span role="status">{count(results.length)}</span>
        <button onClick={reset}>Сбросить фильтры <X size={15} /></button></div>}
      {active && <MetalBatch items={items} results={results} groups={groups} picked={picked} select={setPicked} filtered={!!limited} />}
      {!results.length && <p className="metal-empty">{!query && !ready ? 'В этом разделе пока нет товаров.' : 'Товары не найдены. Попробуйте другой размер или категорию.'}</p>}
      <div className="metal-grid">
        <OrderedItems items={results} orderKey={metalOrder} resolved allIds={items.map(i => i.slug)} label="Товар" id={i => i.slug}>
          {(item, _, row) => {
            const prefix = metalKey(item.slug)
            const first = firstOption(item.options)
            const grades = [...new Set(item.options.map(o => o.steel).filter(Boolean))]
            const category = groups.find(g => g.id === String(item.group))
            const hidden = content[prefix + 'hidden'] === '1' || category?.hidden
            const marked = active && picked.includes(item.slug)
            return <article {...row.props} className="metal-card" id={'metal-' + item.slug} data-picked={marked || undefined}>
              {active && <div className="mb-card-top">
                {row.grip}
                <label data-reorder-controls>
                  <input type="checkbox" aria-label={'Выбрать · ' + item.title} checked={marked} disabled={busy}
                    onChange={e => {
                      const checked = e.target.checked
                      setPicked(prev => selectResults(prev, [item.slug], checked))
                    }} />
                  {marked ? 'Выбрано' : 'Выбрать'}
                </label>
              </div>}
              <div className="metal-picture">
                <ProductPhoto item={item} />
                {item.options.some(o => o.stock !== first.stock)
                  ? <span className="metal-status" data-status={item.options.some(o => o.stock === 'ready') ? 'ready' : first.stock}>
                    {item.options.some(o => o.stock === 'ready') ? 'Часть в наличии' : 'Уточнить срок'}
                  </span>
                  : <Status stock={first.stock} />}
                {item.options.length > 1 && <small>{item.options.length} {plural.select(item.options.length) === 'one' ? 'размер' : plural.select(item.options.length) === 'few' ? 'размера' : 'размеров'}</small>}
              </div>
              <div className="metal-caption">
                <h3>{textField(prefix + 'title')}</h3>
                <p>{[...grades, item.options.length === 1 && first.size && first.size + ' мм', !grades.length && !first.size && category?.title].filter(Boolean).join(' · ')}</p>
                <strong>{(item.from || item.options.length > 1) && 'от '}{money(minPrice(item.options))}<small>{per(item)}</small></strong>
                {!active && <button aria-label={'Открыть · ' + item.title} onClick={event => {
                  cart.trigger.current = event.currentTarget
                  select(item, first.code)
                }}><ArrowUpRight aria-hidden /></button>}
              </div>
              {active && <div className="metal-settings">
                <small>{category?.title}{hidden && (category?.hidden ? ' · Категория скрыта' : ' · Товар скрыт')}</small>
                <button type="button" onClick={() => setEditor(items.find(i => i.slug === item.slug)!)}>
                  Настройки товара <ArrowUpRight size={16} />
                </button>
              </div>}
            </article>
          }}
        </OrderedItems>
      </div>
      {!!cart.lines.length && !active && !cart.open && <CartButton cart={cart} compact />}
    </div>
    <CatalogDialog cart={cart}>
      {selected && option && <Product item={selected} option={option} onSelect={code => select(selected, code)}
        inCart={cart.amount(lineId(selected, option))}
        onAdd={n => cart.add(lineId(selected, option), n, selected.unit)} />}
    </CatalogDialog>
  </section>
}
