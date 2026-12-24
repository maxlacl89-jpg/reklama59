import { Fragment, useState, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDownRight, Eye, EyeOff, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { blockIds, blockPrefix, blockTypes, extraBlocks, newBlockId, newBlockIdLength, type BlockType } from '@/lib/page-blocks'
import { CustomBlock } from './CustomBlock'
import { orderedIds } from '@/lib/item-order'
import { useSiteSnapshot } from '@/lib/site-cms'
import { fieldValue } from '@/lib/site-fields'
import { useInlineEditing } from './InlineField'
import { OrderedItems } from './OrderedItems'
import './PageBlocks.css'

type BlockProps = {
  id: string
  label: string
  frame?: string
  empty?: boolean
  children: ReactNode
}

export function Block({ children }: BlockProps) {
  return <>{children}</>
}

type Props = {
  orderKey: string
  children: ReactElement<BlockProps>[]
  frames?: Record<string, (children: ReactNode) => ReactNode>
  inset?: boolean
}

type PageBlock = BlockProps & { prefix?: string; note?: string }

type BlockListProps = {
  blocks: PageBlock[]
  removed: BlockProps[]
  hidden: Set<string>
  orderKey: string
}

function openBlock(dialog: HTMLDialogElement | null, prefix?: string) {
  if (!prefix) return
  dialog?.close()
  requestAnimationFrame(() => {
    const section = document.getElementById(prefix)
    section?.scrollIntoView({ block: 'center' })
    section?.querySelector<HTMLElement>('[data-edit-text], button')?.focus({ preventScroll: true })
  })
}

function BlockList({ blocks, removed, hidden, orderKey }: BlockListProps) {
  const { busy, change } = useInlineEditing()
  const snapshot = useSiteSnapshot()
  const { content } = snapshot
  const [adding, setAdding] = useState(false)
  const [confirm, setConfirm] = useState('')
  const ids = blocks.map(block => block.id)
  const extras = blockIds(content, orderKey + '.extras')
  const deleted = blockIds(content, orderKey + '.removed')
  // Leave room for an ID, including any standard sections restored later.
  const full = [...ids, ...deleted].join(',').length + 1 + newBlockIdLength > 4000

  function save(key: string, values: Iterable<string>) {
    change(key, [...values].join(',') || undefined)
  }

  function add(type: BlockType, dialog: HTMLDialogElement | null) {
    const id = newBlockId(type)
    save(orderKey + '.extras', [...extras, id])
    if (content[orderKey]) save(orderKey, [...ids, id])
    openBlock(dialog, blockPrefix(orderKey, id))
  }

  function toggle(id: string) {
    const next = new Set(hidden)
    if (!next.delete(id)) next.add(id)
    save(orderKey + '.hidden', next)
    setConfirm('')
  }

  function restore(id: string) {
    deleted.delete(id)
    save(orderKey + '.removed', deleted)
    save(orderKey, [...ids, id])
    setAdding(false)
    requestAnimationFrame(() => document.getElementById(orderKey + ':' + id)?.scrollIntoView({ block: 'nearest' }))
  }

  function remove(block: PageBlock) {
    if (block.prefix) {
      extras.delete(block.id)
      save(orderKey + '.extras', extras)
      for (const key of Object.keys(content)) {
        if (key.startsWith(block.prefix) || (key.startsWith('site.type.') && key.includes('.' + block.prefix))) change(key, undefined)
      }
    } else {
      // A template can share fields and uploaded media with other pages.
      save(orderKey + '.removed', deleted.add(block.id))
    }
    if (hidden.has(block.id)) toggle(block.id)
    if (content[orderKey]) save(orderKey, ids.filter(id => id !== block.id))
    setConfirm('')
  }

  return <details className="cms-page-order" onToggle={event => {
    if (event.currentTarget.open) event.currentTarget.querySelector('summary')?.scrollIntoView({ block: 'start' })
    else { setAdding(false); setConfirm('') }
  }}>
    <summary>Порядок блоков <span>{blocks.length}</span></summary>
    <p>Потяните строку для перемещения. Значок глаза скрывает блок до повторного нажатия.</p>
    <button className="cms-block-add" type="button" aria-expanded={adding} disabled={busy}
      onClick={() => { setAdding(!adding); setConfirm('') }}>
      <Plus size={18} aria-hidden />Добавить блок
    </button>
    {adding && <div className="cms-block-choices">
      {full ? <p>Список заполнен. Удалите ненужный блок, чтобы добавить новый.</p> : <>
        <p>Новый блок появится в конце страницы. Заполните его прямо на странице.</p>
        {(Object.keys(blockTypes) as BlockType[]).map(type =>
          <button type="button" key={type} disabled={busy} onClick={event => add(type, event.currentTarget.closest('dialog'))}>
            <Plus size={16} aria-hidden />{blockTypes[type]}
          </button>)}
      </>}
      {removed.length > 0 && <>
        <p>Вернуть стандартный блок с его настройками</p>
        {removed.map(block => <button key={block.id} type="button" disabled={busy} onClick={() => restore(block.id)}>
          <RotateCcw size={15} aria-hidden />{block.label}
        </button>)}
      </>}
    </div>}
    {!blocks.length && <p>Блоков пока нет. Добавьте новый или верните стандартный.</p>}
    <ol aria-label="Блоки страницы">
      <OrderedItems items={blocks} orderKey={orderKey} id={block => block.id} label="Блок" resolved>
        {(block, _, row) => {
          const off = hidden.has(block.id)
          const toggleLabel = (off ? 'Показать' : 'Скрыть') + ' · ' + block.label
          const Icon = off ? EyeOff : Eye
          const preview = block.prefix && (fieldValue(snapshot, block.prefix + 'first') || fieldValue(snapshot, block.prefix + 'second'))
          return <li {...row.props} className={off ? 'is-hidden' : undefined}>
            {row.tools}
            <div className="cms-block-label">
              {preview && <img className="cms-block-thumb" src={preview.split('#cms=')[0]} loading="lazy" alt="" />}
              {block.label}
              {block.note && <small>{block.note}</small>}
              {off && <small>Скрыт</small>}
              {block.prefix && !off && <button type="button" disabled={busy} className="cms-block-open"
                onClick={event => openBlock(event.currentTarget.closest('dialog'), block.prefix)}>
                {block.empty ? 'Заполнить' : 'К блоку'} <ArrowDownRight size={13} aria-hidden />
              </button>}
            </div>
            <button type="button" className="cms-block-icon" disabled={busy} title={toggleLabel} aria-label={toggleLabel}
              onClick={() => toggle(block.id)}><Icon size={17} aria-hidden /></button>
            <button type="button" className="cms-block-icon cms-block-delete" disabled={busy} title="Удалить блок"
              aria-label={'Удалить · ' + block.label} aria-expanded={confirm === block.id}
              onClick={() => { setAdding(false); setConfirm(confirm === block.id ? '' : block.id) }}>
              <Trash2 size={16} aria-hidden />
            </button>
            {confirm === block.id && <div className="cms-block-confirm" data-reorder-controls>
              <p>{block.prefix ? 'Удалить блок вместе с его содержимым?' : 'Удалить блок со страницы? Его можно вернуть через «Добавить блок».'}</p>
              <button type="button" disabled={busy} onClick={() => setConfirm('')}>Отмена</button>
              <button type="button" disabled={busy} onClick={() => remove(block)}>Удалить блок</button>
            </div>}
          </li>
        }}
      </OrderedItems>
    </ol>
    <div className="cms-block-actions">
      <button type="button" className="cms-block-reset" disabled={busy || !content[orderKey]}
        onClick={() => change(orderKey, undefined)}>Вернуть исходный порядок</button>
      <button type="button" className="cms-block-done" onClick={event => event.currentTarget.closest('dialog')?.close()}>
        Готово
      </button>
    </div>
  </details>
}

// Keep full-width scenes and their animation refs in the original DOM hierarchy.
// Neighbouring blocks can share a grid or a constrained section until separated.
export function PageBlocks({ children, orderKey, frames, inset }: Props) {
  const { content } = useSiteSnapshot()
  const { active, blockPanel } = useInlineEditing()
  const templates = children.map(child => child.props)
  const deleted = blockIds(content, orderKey + '.removed')
  const hidden = blockIds(content, orderKey + '.hidden')
  const dark = orderKey === 'site.home.blockOrder' || orderKey === 'site.contacts.blockOrder' ||
    orderKey === 'site.direction.design.blockOrder' || orderKey.startsWith('site.studio.')
  const extras = extraBlocks(content, orderKey).map(extra => ({
    ...extra, children: <CustomBlock type={extra.type} prefix={extra.prefix} dark={dark} />,
  }))
  const byId = new Map<string, PageBlock>()
  for (const block of templates) if (!deleted.has(block.id)) byId.set(block.id, block)
  for (const extra of extras) byId.set(extra.id, extra)
  const blocks = orderedIds(content, orderKey, [...byId.keys()]).map(id => byId.get(id)!)
  const visible = blocks.filter(block => !hidden.has(block.id) && (active || !block.empty))
  const groups: { frame?: string; items: BlockProps[] }[] = []
  for (const block of visible) {
    const last = groups.at(-1)
    if (block.frame && last?.frame === block.frame) last.items.push(block)
    else groups.push({ frame: block.frame, items: [block] })
  }

  return <>
    {active && blockPanel && createPortal(<BlockList key={orderKey} blocks={blocks} orderKey={orderKey}
      hidden={hidden} removed={templates.filter(block => deleted.has(block.id))} />, blockPanel)}
    {active && !visible.length && <p className="cms-block-empty">Добавьте или покажите блоки через «Страница» → «Порядок блоков».</p>}
    {inset && visible.length > 0 && visible[0].id !== templates[0].id && <div className="page-block-inset" aria-hidden />}
    {groups.map(({ frame, items }) => {
      const nodes = items.map(block => <Block key={block.id} {...block} />)
      const wrap = frame && frames?.[frame]
      return <Fragment key={items[0].id}>{wrap ? wrap(nodes) : nodes}</Fragment>
    })}
  </>
}
