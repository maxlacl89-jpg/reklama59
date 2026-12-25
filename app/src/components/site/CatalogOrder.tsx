import { useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Link } from 'react-router'
import { Check, ImagePlus, Minus, Package, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import { constructionKey } from '@/data/advertising'
import { metalKey } from '@/data/metal'
import { fractional, validQuantity, type Cart } from '@/lib/metal'
import { priceLabel } from '@/lib/signage'
import { orderLimit } from '@/lib/callback'
import { basketMessage, basketSummary, catalogs, type CartLine } from '@/lib/catalog-cart'
import type { CatalogCart } from '@/lib/use-catalog-cart'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { useInlineEditing } from './InlineField'
import { SitePhoto } from './SitePhoto'
import { LeadForm } from './LeadForm'

export function ProductPhoto({ item }: { item: CartLine['item'] }) {
  const { active, choose } = useInlineEditing()
  const key = 'options' in item ? metalKey(item.slug) + 'photo' : constructionKey(item, 'photo')
  const src = useSiteValue()(key, 'photo' in item ? item.photo : undefined)
  if (src.split('#cms=')[0]) return <SitePhoto loading="lazy" src={src} fieldKey={key} alt={item.title} />
  return active ? <button className="metal-photo-empty" type="button" onClick={() => choose(key)}>
    <ImagePlus /> Добавить фото
  </button> : <Package className="metal-placeholder" aria-hidden strokeWidth={1.2} />
}

export function Quantity({ item, value, set }: { item: { title: string; unit: string }; value: number; set: (n: number) => void }) {
  const [raw, setRaw] = useState(String(value).replace('.', ','))
  const update = (n: number) => {
    setRaw(String(n).replace('.', ','))
    set(n)
  }
  return <div className="metal-quantity">
    <button type="button" aria-label="Уменьшить количество" disabled={value <= 1} onClick={() => update(Math.round((value - 1) * 1000) / 1000)}><Minus /></button>
    <input aria-label={'Количество · ' + item.title} inputMode={fractional(item.unit) ? 'decimal' : 'numeric'}
      value={Number(raw.replace(',', '.')) === value ? raw : String(value).replace('.', ',')} maxLength={9} aria-invalid={!validQuantity(value, item.unit)}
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

export function CartButton({ cart, compact = false }: { cart: CatalogCart; compact?: boolean }) {
  const count = cart.lines.length
  return <button type="button" className={'production-action' + (compact ? ' metal-floating' : '')}
    disabled={!count} aria-label={'Корзина · позиций ' + count} onClick={event => cart.openCart(event.currentTarget)}>
    <ShoppingBag size={18} /> Корзина <span>{count}</span>
  </button>
}

function details(line: CartLine) {
  if (line.kind === 'advertising') return priceLabel(line.item)
  const { item, option } = line
  const cost = (item.from ? 'от ' : '') + option.price.toLocaleString('ru-RU') + ' ₽' + (item.unit ? ' / ' + item.unit : '')
  return [option.size && option.size + ' мм', option.steel, cost].filter(Boolean).join(' · ')
}

function Request({ cart }: { cart: CatalogCart }) {
  const { lines, edit, close, pending, setPending } = cart
  const field = useSiteValue()
  const [sent, setSent] = useState(false)
  const [draft, setDraft] = useState<Cart>({})
  const titles = { metal: field(contentKey('production.metalTitle')), advertising: field('site.production.adLink') }
  const message = basketMessage(lines)
  const invalid = !lines.length || lines.some(line => draft[line.id] !== undefined)
  const { label, value } = basketSummary(lines)

  function change(line: CartLine, n?: number) {
    const next = { ...draft }
    if (n !== undefined && !validQuantity(n, line.item.unit)) next[line.id] = n
    else {
      delete next[line.id]
      edit(line, n)
    }
    setDraft(next)
  }

  return <div className="metal-cart" data-no-text-link>
    <Dialog.Title>{sent ? 'Заявка отправлена' : 'Корзина'}</Dialog.Title>
    <Dialog.Description>{sent ? 'Менеджер свяжется с вами для уточнения заказа.'
      : !lines.length ? 'Корзина пуста.' : 'Все товары отправим одной заявкой. Оплата на сайте не требуется.'}</Dialog.Description>
    {!sent && <>
      <fieldset disabled={pending}>
        {catalogs.map(kind => {
          const group = lines.filter(line => line.kind === kind)
          return group.length > 0 && <section key={kind} className="cart-group">
            <h3>{titles[kind]}</h3>
            {group.map(line => {
              const size = line.kind === 'metal' ? line.option.size : ''
              return <div key={line.id} className="metal-line">
                {line.kind === 'metal' ? <ProductPhoto item={line.item} /> :
                  <div className="sign-thumb"><ProductPhoto item={line.item} /></div>}
                <div>
                  <strong>{line.item.title}</strong>
                  <small>{details(line)}</small>
                </div>
                <Quantity item={{ title: [line.item.title, size].filter(Boolean).join(' · '), unit: line.item.unit }}
                  value={draft[line.id] ?? line.quantity} set={n => change(line, n)} />
                <button type="button" aria-label={['Удалить из корзины ·', line.item.title, size].filter(Boolean).join(' ')}
                  onClick={() => change(line)}><Trash2 size={18}/></button>
              </div>
            })}
          </section>
        })}
        <div className="cart-catalogs" aria-label="Добавить товары">
          {catalogs.map(kind => {
            if (!cart.visible[kind]) return null
            const label = <><Plus size={16} aria-hidden />{titles[kind]}</>
            return kind === cart.kind || pending
              ? <button key={kind} type="button" onClick={close}>{label}</button>
              : <Link key={kind} to={'/production/' + kind}>{label}</Link>
          })}
        </div>
        {!!lines.length && <div className="metal-sum" aria-live="polite"><span>{label}</span><strong>{invalid ? '—' : value}</strong></div>}
      </fieldset>
      {invalid && !!lines.length && <p role="alert">Укажите количество больше нуля для каждой позиции.</p>}
      {!!lines.length && (message.length > orderLimit ? <p role="alert">Список слишком длинный для формы. {!invalid && <a className="underline"
          href={'mailto:' + field(contentKey('contacts.email')) + '?subject=' + encodeURIComponent('Заявка на продукцию') + '&body=' + encodeURIComponent(message)}>Отправьте весь список по почте</a>}</p> :
        <LeadForm order={{ message, invalid, onPending: setPending, onSuccess: () => {
          setSent(true)
          cart.complete()
          cart.panel.current?.parentElement?.scrollTo(0, 0)
          cart.panel.current?.focus({ preventScroll: true })
        } }} />)}
    </>}
    {sent && <button className="production-action" onClick={close}><Check /> Вернуться к товарам</button>}
  </div>
}

export function CatalogDialog({ children, cart }: { cart: CatalogCart; children: ReactNode }) {
  const { open, pending, close, showCart, panel, trigger } = cart
  return <Dialog.Root open={open} onOpenChange={state => { if (!state) close() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="metal-overlay" data-lenis-prevent>
        <Dialog.Content className={'metal-dialog' + (showCart ? ' is-cart' : '')} ref={panel} tabIndex={-1}
          onOpenAutoFocus={e => { e.preventDefault(); panel.current?.focus({ preventScroll: true }) }}
          onCloseAutoFocus={e => { e.preventDefault(); trigger.current?.focus({ preventScroll: true }) }}>
          <Dialog.Close className="metal-close" aria-label="Закрыть" disabled={pending}><X size={20} /></Dialog.Close>
          {showCart ? <Request cart={cart} /> : children}
        </Dialog.Content>
      </Dialog.Overlay>
    </Dialog.Portal>
  </Dialog.Root>
}
