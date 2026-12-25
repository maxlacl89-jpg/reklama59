import type { CmsContent } from './site-cms'
import { blockVisible } from './page-blocks'
import { catalog, linesOf, orderText, type Cart, type Line } from './metal'
import { priceSummary, signage, signLines, signOrderText, type SignLine } from './signage'

export const cartKey = 'reklama59.catalog.v1'
export const catalogs = ['metal', 'advertising'] as const
export type Catalog = typeof catalogs[number]
export type Basket = Record<Catalog, Cart>
export type CartLine = (Line & { kind: 'metal' }) | (SignLine & { kind: 'advertising' })

function quantities(raw: unknown): Cart {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(Object.entries(raw).filter(([, n]) => Number.isFinite(n) && n > 0 && n <= 99999))
}

export function readBasket(storage: Pick<Storage, 'getItem'>): Basket {
  function parse(raw: string | null) {
    try { return JSON.parse(raw || '{}') } catch { return {} }
  }
  const saved = storage.getItem(cartKey)
  // An empty saved basket is authoritative, even if a legacy list still exists.
  const values = saved === null ? {
    metal: parse(storage.getItem('reklama59.metal.v1')),
    advertising: parse(storage.getItem('reklama59.advertising.v1')),
  } : parse(saved)
  return { metal: quantities(values?.metal), advertising: quantities(values?.advertising) }
}

export function catalogVisibility(content: CmsContent) {
  return {
    metal: blockVisible(content, 'site.production.blockOrder', 'metal') && blockVisible(content, 'site.metal.blockOrder', 'metal'),
    advertising: blockVisible(content, 'site.advertising.blockOrder', 'catalog'),
  }
}

// Resolve both lists against current public data, never against a filtered page.
export function basketLines(content: CmsContent, values: Basket): CartLine[] {
  const visible = catalogVisibility(content)
  const metal = visible.metal && Object.keys(values.metal).length ? linesOf(catalog(content), values.metal) : []
  const ads = visible.advertising && Object.keys(values.advertising).length ? signLines(signage(content).items, values.advertising) : []
  return [
    ...metal.map(line => ({ ...line, kind: 'metal' as const })),
    ...ads.map(line => ({ ...line, kind: 'advertising' as const })),
  ]
}

export function basketSummary(lines: CartLine[]) {
  return priceSummary(lines.map(line => ({
    quantity: line.quantity, from: line.item.from,
    price: line.kind === 'metal' ? line.option.price : line.item.price,
  })))
}

export function basketMessage(lines: CartLine[]) {
  const metal = lines.filter(line => line.kind === 'metal')
  const ads = lines.filter(line => line.kind === 'advertising')
  return [metal.length && orderText(metal, Infinity), ads.length && signOrderText(ads)].filter(Boolean).join('\n\n')
}

export function setQuantity(values: Basket, kind: Catalog, id: string, quantity?: number): Basket {
  const group = { ...values[kind] }
  if (quantity === undefined) delete group[id]
  else group[id] = quantity
  return { ...values, [kind]: group }
}

// Preserve items added in another tab while the submitted order was in flight.
export function afterOrder(values: Basket, sent: CartLine[]): Basket {
  const next = { metal: { ...values.metal }, advertising: { ...values.advertising } }
  for (const { kind, id, quantity } of sent) {
    const current = next[kind][id]
    if (current === quantity) delete next[kind][id]
    else if (current > quantity) next[kind][id] = Math.round((current - quantity) * 1000) / 1000
  }
  return next
}
