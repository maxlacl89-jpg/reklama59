import { Fragment, type HTMLAttributes, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import { moveInOrder, orderedIds } from '@/lib/item-order'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useInlineEditing } from './InlineField'
import { useReorderDrag } from './useReorderDrag'

export type OrderRow = {
  props: HTMLAttributes<HTMLElement>
  grip: ReactNode
  tools: ReactNode
  position: number
}

type Props<T> = {
  items: readonly T[]
  orderKey: string
  label: string
  id?: (item: T, index: number) => string
  // Existing CMS lists already resolve defaults, additions and hidden items.
  resolved?: boolean
  allIds?: string[]
  children: (item: T, originalIndex: number, row: OrderRow) => ReactNode
}

export function OrderedItems<T>({ items, orderKey, label, id, resolved, allIds, children }: Props<T>) {
  const { active, busy, change } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const byId = new Map(items.map((item, index) => [id ? id(item, index) : String(index), index]))
  const keys = [...byId.keys()]
  const ids = resolved ? keys : orderedIds(content, orderKey, keys)
  const enabled = active && !busy && ids.length > 1
  const start = useReorderDrag(enabled, orderKey + ':' + ids.join(',') + ':' + (allIds?.join(',') ?? ''), label)

  function move(from: number, to: number, follow = false) {
    if (!enabled || from === to || to < 0 || to >= ids.length) return
    change(orderKey, moveInOrder(ids, from, to, allIds).join(','))
    if (follow) requestAnimationFrame(() => {
      const handle = document.getElementById(orderKey + ':' + ids[from])
      handle?.focus({ preventScroll: true })
      handle?.scrollIntoView({ block: 'nearest' })
    })
  }

  return ids.map((key, position) => {
    const index = byId.get(key)!
    const number = position + 1
    const name = label + ' ' + number
    const grip = enabled && <span className="cms-order-grip" id={orderKey + ':' + key}
      title="Перетащите на нужное место или используйте стрелки на клавиатуре"
      role="slider" aria-label={'Позиция · ' + name} aria-orientation="vertical"
      aria-valuenow={number} aria-valuemin={1} aria-valuemax={ids.length} tabIndex={0}
      onClick={event => event.preventDefault()}
      onKeyDown={event => {
        const to = { ArrowUp: position - 1, ArrowLeft: position - 1, ArrowDown: position + 1,
          ArrowRight: position + 1, Home: 0, End: ids.length - 1 }[event.key]
        if (typeof to !== 'number') return
        event.preventDefault()
        event.stopPropagation()
        move(position, to, true)
      }}>
      <GripVertical size={17} aria-hidden />{String(number).padStart(2, '0')}
    </span>
    const tools = enabled && <span className="cms-order-tools">
      {grip}
      <button type="button" aria-label={'Переместить выше · ' + name} disabled={!position}
        onClick={() => move(position, position - 1, true)}><ArrowUp size={16} /></button>
      <button type="button" aria-label={'Переместить ниже · ' + name} disabled={number === ids.length}
        onClick={() => move(position, number, true)}><ArrowDown size={16} /></button>
    </span>
    const props = enabled ? {
      'data-reorder-position': position,
      'data-cms-sort': '',
      draggable: false,
      onDragStart: event => { if (event.target instanceof HTMLImageElement) event.preventDefault() },
      onPointerDown: event => {
        const target = event.target
        if (!(target instanceof Element) || target.closest('button, input, select, textarea, label, [contenteditable], [data-reorder-controls]')) return
        if (target.closest('[data-reorder-position]') !== event.currentTarget) return
        const link = target.closest('a')
        if (link && link !== event.currentTarget) return
        start(event, position, move)
      },
    } satisfies HTMLAttributes<HTMLElement> & Record<'data-cms-sort' | 'data-reorder-position', string | number> : {}
    return <Fragment key={key}>{children(items[index], index, { props, grip, tools, position })}</Fragment>
  })
}
