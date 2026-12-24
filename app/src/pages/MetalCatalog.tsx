import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowDownUp, ArrowUpRight, Check, ChevronDown, FolderOpen, ImagePlus, Minus, Package, Plus, Search, ShoppingBag, Trash2, X } from 'lucide-react'
import { OrderedItems } from '@/components/site/OrderedItems'
import { SitePhoto } from '@/components/site/SitePhoto'
import { LeadForm } from '@/components/site/LeadForm'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { AnimatedField } from '@/components/site/WordReveal'
import { useSiteSnapshot } from '@/lib/site-cms'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import MetalBatch from './MetalBatch'
import { selectResults } from '@/lib/metal-batch'
import MetalEditor, { type EditorView } from './MetalEditor'
import { availability, metalKey, type Metal, type Option, type Stock } from '@/data/metal'
import { catalog, firstOption, fractional, groupOrder, lineId, linesOf, matchOptions, metalGroups, metalOrder, minPrice, orderText, total, validQuantity, type Cart, type Line } from '@/lib/metal'

const rubles = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
const money = (n: number) => rubles.format(n) + ' ₽'
const per = (item: Metal) => item.unit ? ' / ' + item.unit : ''
const plural = new Intl.PluralRules('ru')
const count = (n: number) => n + (plural.select(n) === 'one' ? ' товар' : plural.select(n) === 'few' ? ' товара' : ' товаров')
const storage = 'reklama59.metal.v1'

function readCart(): Cart {
  try {
    const data = JSON.parse(localStorage.getItem(storage) || '{}')
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
  } catch { return {} }
}

function Status({ stock }: { stock: Stock }) {
  return <span className="metal-status" data-status={stock}>{availability[stock]}</span>
}

function Quantity({ item, value, set }: { item: Metal; value: number; set: (n: number) => void }) {
  const [raw, setRaw] = useState(String(value).replace('.', ','))
  const update = (n: number) => {
    setRaw(String(n).replace('.', ','))
    set(n)
  }
  return <div className="metal-quantity">
    <button type="button" aria-label="Уменьшить количество" disabled={value <= 1} onClick={() => update(Math.round((value - 1) * 1000) / 1000)}><Minus /></button>
    <input aria-label={'Количество · ' + item.title} inputMode={fractional(item.unit) ? 'decimal' : 'numeric'}
      value={raw} maxLength={9} aria-invalid={!validQuantity(value, item.unit)}
      onChange={event => {
        const input = event.target.value
        if (!(fractional(item.unit) ? /^\d{0,5}([.,]\d{0,3})?$/ : /^\d{0,5}$/).test(input)) return
        setRaw(input)
        set(Number(input.replace(',', '.')) || 0)
      }} />
    <span>{item.unit || 'ед.'}</span>
    <button type="button" aria-label="Увеличить количество" disabled={value > 99998} onClick={() => update(Math.round((value + 1) * 1000) / 1000)}><Plus /></button>
  </div>
}

function ProductPhoto({ item }: { item: Metal }) {
  const { active, choose } = useInlineEditing()
  const key = metalKey(item.slug) + 'photo'
  const src = useSiteValue()(key)
  if (src.split('#cms=')[0]) return <SitePhoto loading="lazy" src={src} fieldKey={key} alt={item.title} />
  return active ? <button className="metal-photo-empty" type="button" onClick={() => choose(key)}>
    <ImagePlus /> Добавить фото
  </button> : <Package className="metal-placeholder" aria-hidden strokeWidth={1.2} />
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
      {inCart > 0 && <p>В заявке уже есть {rubles.format(inCart)} {item.unit || 'ед.'}</p>}
      {!valid && <p role="alert">Укажите количество больше нуля. Максимум в заявке — 99 999.</p>}
      <button className="production-action" disabled={!valid} onClick={() => onAdd(quantity)}>
        Добавить в заявку {valid && <span>{item.from && 'от '}{money(quantity * option.price)}</span>}
      </button>
      <small>Цену и наличие подтвердит менеджер.</small>
    </div>
  </div>
}

function Request({ lines, update, close, pending, setPending }: {
  lines: Line[]; update: (next: Cart) => void; close: () => void; pending: boolean; setPending: (busy: boolean) => void
}) {
  const field = useSiteValue()
  const [sent, setSent] = useState(false)
  const [draft, setDraft] = useState<Cart>({})
  const current = lines.map(l => ({ ...l, quantity: draft[l.id] ?? l.quantity }))
  const message = orderText(current)
  const invalid = current.some(l => !validQuantity(l.quantity, l.item.unit))
  function edit(id: string, n?: number) {
    const next = Object.fromEntries(lines.map(l => [l.id, l.quantity]))
    if (n === undefined) delete next[id]
    else next[id] = n
    if (!Object.keys(next).length) close()
    update(next)
  }
  return <div className="metal-cart" data-no-text-link>
    <Dialog.Title>{sent ? 'Заявка отправлена' : 'Ваша заявка'}</Dialog.Title>
    <Dialog.Description>{sent ? 'Менеджер свяжется с вами для уточнения заказа.' : 'Проверьте размеры и количество. Оплата на сайте не требуется.'}</Dialog.Description>
    {!sent && <>
      <fieldset disabled={pending}>
        {current.map(({ id, item, option, quantity }) => <div key={id} className="metal-line">
          <ProductPhoto item={item} />
          <div>
            <strong>{item.title}</strong>
            <small>{[option.size && option.size + ' мм', option.steel, (item.from ? 'от ' : '') + money(option.price) + per(item)].filter(Boolean).join(' · ')}</small>
          </div>
          <Quantity item={item} value={quantity} set={n => {
            setDraft({ ...draft, [id]: n })
            if (validQuantity(n, item.unit)) edit(id, n)
          }} />
          <button aria-label={'Удалить из заявки · ' + item.title + ' ' + option.size} onClick={() => edit(id)}><Trash2 size={18}/></button>
        </div>)}
        <div className="metal-sum"><span>Предварительно</span><strong>{invalid ? '—' : money(total(current))}</strong></div>
        <button className="metal-continue" onClick={close}>Добавить ещё товары</button>
      </fieldset>
      {invalid && <p role="alert">Укажите количество больше нуля для каждой позиции.</p>}
      {message.length > 600 ? <p role="alert">Для формы список слишком длинный. Разделите его или <a className="underline"
          href={'mailto:' + field(contentKey('contacts.email')) + '?subject=' + encodeURIComponent('Металлопрокат') + '&body=' + encodeURIComponent(message)}>отправьте список по почте</a>.</p> :
        <LeadForm order={{ message, invalid, onPending: setPending, onSuccess: () => { setSent(true); update({}) } }} />}
    </>}
    {sent && <button className="production-action" onClick={close}><Check /> Вернуться к товарам</button>}
  </div>
}

export default function MetalCatalog() {
  const { active, preview, busy } = useInlineEditing()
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
  const [cart, setCart] = useState<Cart>(() => preview ? {} : readCart())
  const [showCart, setShowCart] = useState(false)
  const [pending, setPending] = useState(false)
  const trigger = useRef<HTMLElement | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const items = catalog(content, active)
  const lines = linesOf(items, cart)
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
  const open = !active && (showCart || !!selected)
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
  function close() {
    if (pending) return
    setShowCart(false)
    if (selected) select()
  }
  function update(next: Cart) {
    setCart(next)
    if (!preview) {
      try { localStorage.setItem(storage, JSON.stringify(next)) } catch { /* session only */ }
    }
  }
  function reset() {
    setQuery(''); setReady(false); setGroup(''); setSort(''); setVisibility('')
  }
  function focus(category: string, slug?: string) {
    reset()
    setGroup(category)
    if (slug) requestAnimationFrame(() => document.getElementById('metal-' + slug)?.scrollIntoView({ block: 'center' }))
  }
  const cartButton = (compact: boolean) => <button className={'production-action' + (compact ? ' metal-floating' : '')}
    disabled={lines.length === 0} onClick={event => { trigger.current = event.currentTarget; setShowCart(true) }}>
    <ShoppingBag size={18} /> Заявка <span>{lines.length}</span>
  </button>

  return <section className="metal-section" id="metal">
    <div className="editorial-wrap">
      <div className="metal-heading">
        <h1><AnimatedField fieldKey={contentKey('production.metalTitle')} heading /></h1>
        {!active && cartButton(false)}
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
                  trigger.current = event.currentTarget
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
      {!!lines.length && !active && !open && cartButton(true)}
    </div>
    <Dialog.Root open={open} onOpenChange={state => { if (!state) close() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="metal-overlay" data-lenis-prevent>
          <Dialog.Content className={'metal-dialog' + (showCart ? ' is-cart' : '')} ref={panel} tabIndex={-1}
            onOpenAutoFocus={e => { e.preventDefault(); panel.current?.focus({ preventScroll: true }) }}
            onCloseAutoFocus={e => { e.preventDefault(); trigger.current?.focus({ preventScroll: true }) }}>
            <Dialog.Close className="metal-close" aria-label="Закрыть" disabled={pending}><X size={20} /></Dialog.Close>
            {showCart ? <Request lines={lines} update={update} pending={pending} setPending={setPending} close={close} /> :
              selected && option && <Product item={selected} option={option} onSelect={code => select(selected, code)}
                inCart={lines.find(line => line.id === lineId(selected, option))?.quantity ?? 0}
                onAdd={n => {
                  const id = lineId(selected, option)
                  const next = Object.fromEntries(lines.map(line => [line.id, line.quantity]))
                  next[id] = Math.round(((next[id] ?? 0) + n) * 1000) / 1000
                  update(next)
                  select()
                  setShowCart(true)
                  panel.current?.parentElement?.scrollTo(0, 0)
                }} />}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  </section>
}
