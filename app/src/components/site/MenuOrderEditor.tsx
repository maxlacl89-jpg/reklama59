import { useState } from 'react'
import { DIRECTIONS } from '@/data/content'
import { navLists, navOrderKey, type NavList } from '@/lib/item-order'
import { useSiteValue } from '@/lib/site-fields'
import { OrderedItems } from './OrderedItems'

const contactLabels: Record<string, string> = {
  phone: 'Телефон', email: 'Почта', address: 'Адрес', hours: 'Режим работы',
}

export function MenuOrderEditor() {
  const [list, setList] = useState<NavList>('menu')
  const field = useSiteValue()

  function caption(id: string) {
    if (list === 'dropdown' || list === 'footerDirections') {
      return field('card.' + id + '.title', DIRECTIONS.find(item => item.slug === id)?.menu ?? id)
    }
    if (list === 'footerContacts') return contactLabels[id]
    return field('site.shared.' + (list === 'footerCompany' && id === 'company' ? 'about' : id))
  }

  return <details className="cms-menu-order" onToggle={event => {
    const panel = event.currentTarget
    if (panel.open) panel.querySelector('summary')?.scrollIntoView({ block: 'start' })
  }}>
    <summary>Порядок ссылок в меню и подвале</summary>
    <label>Список ссылок
      <select value={list} onChange={event => setList(event.target.value as NavList)}>
        {Object.entries(navLists).map(([id, entry]) => <option key={id} value={id}>{entry.title}</option>)}
      </select>
    </label>
    <p>Перетащите строку на нужное место.
      {list === 'menu' && ' На внутренних страницах кнопка контактов остаётся справа.'}
      {list === 'footerDirections' && ' В подвале список раскрывается по нажатию на «Направления».'}
    </p>
    <ol>
      <OrderedItems key={list} items={navLists[list].ids} id={id => id} orderKey={navOrderKey(list)} label="Ссылка">
        {(id, _, row) => <li {...row.props}>{row.grip}<span>{caption(id)}</span></li>}
      </OrderedItems>
    </ol>
  </details>
}
