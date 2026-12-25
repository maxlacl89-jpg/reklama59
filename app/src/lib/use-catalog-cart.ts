import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useInlineEditing } from '@/components/site/InlineField'
import { useSiteSnapshot } from './site-cms'
import { catalog, lineId, validQuantity } from './metal'
import { formPreviewFrame } from './form-preview'
import { signage } from './signage'
import {
  afterOrder, basketLines, cartKey, catalogVisibility, readBasket, setQuantity,
  type Basket, type CartLine, type Catalog,
} from './catalog-cart'

// The preview must survive switching catalogs without accessing the customer's cart.
function createCartStore(preview: boolean, initial?: Basket) {
  let snapshot: Basket = initial ?? { metal: {}, advertising: {} }
  let memoryOnly = preview
  const listeners = new Set<() => void>()

  function refresh() {
    if (memoryOnly) return
    try { snapshot = readBasket(localStorage) } catch { memoryOnly = true }
  }
  function sync(event: StorageEvent) {
    if (event.key !== cartKey && event.key !== null) return
    refresh()
    listeners.forEach(notify => notify())
  }
  function subscribe(notify: () => void) {
    if (!listeners.size && !memoryOnly) {
      refresh()
      window.addEventListener('storage', sync)
    }
    listeners.add(notify)
    return () => {
      listeners.delete(notify)
      if (!listeners.size) window.removeEventListener('storage', sync)
    }
  }
  function change(edit: (latest: Basket) => Basket) {
    refresh()
    snapshot = edit(snapshot)
    if (!memoryOnly) {
      try { localStorage.setItem(cartKey, JSON.stringify(snapshot)) } catch { memoryOnly = true }
    }
    listeners.forEach(notify => notify())
  }
  return { subscribe, get: () => snapshot, change }
}

const publicCart = createCartStore(false)
const draftCart = createCartStore(true)

export function useCatalogCart(kind: Catalog, selected: boolean, clearSelection: () => void) {
  const { active, preview } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const [sample] = useState(() => {
    if (!formPreviewFrame?.hasAttribute('data-demo-cart')) return
    const item = catalog(content)[0]
    const sign = signage(content).items.find(row => row.visible)
    return createCartStore(true, {
      metal: item ? { [lineId(item, item.options[0])]: 1 } : {},
      advertising: sign ? { [sign.slug]: 1 } : {},
    })
  })
  const store = sample ?? (preview ? draftCart : publicCart)
  const values = useSyncExternalStore(store.subscribe, store.get)
  const [showCart, setShowCart] = useState(Boolean(sample))
  const [pending, setPending] = useState(false)
  const trigger = useRef<HTMLElement | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const lines = useMemo(() => basketLines(content, values), [content, values])
  const open = !active && (showCart || selected)

  function close() {
    if (pending) return
    setShowCart(false)
    if (selected) clearSelection()
  }

  function openCart(button: HTMLElement) {
    trigger.current = button
    setShowCart(true)
  }

  function amount(id: string) {
    return lines.find(line => line.kind === kind && line.id === id)?.quantity ?? 0
  }

  function add(id: string, quantity: number, unit: string) {
    if (pending || !validQuantity(quantity, unit)) return
    store.change(latest => {
      const current = latest[kind][id]
      const sum = Math.round(((validQuantity(current, unit) ? current : 0) + quantity) * 1000) / 1000
      return validQuantity(sum, unit) ? setQuantity(latest, kind, id, sum) : latest
    })
    clearSelection()
    setShowCart(true)
    panel.current?.parentElement?.scrollTo(0, 0)
    panel.current?.focus({ preventScroll: true })
  }

  function edit(line: CartLine, quantity?: number) {
    if (pending || (quantity !== undefined && !validQuantity(quantity, line.item.unit))) return
    store.change(latest => setQuantity(latest, line.kind, line.id, quantity))
    if (quantity === undefined && lines.length === 1) close()
  }

  function complete() {
    store.change(latest => afterOrder(latest, lines))
  }

  return { kind, visible: catalogVisibility(content), lines, open, showCart, pending, trigger, panel, openCart, close, amount, add, edit, complete, setPending }
}

export type CatalogCart = ReturnType<typeof useCatalogCart>
