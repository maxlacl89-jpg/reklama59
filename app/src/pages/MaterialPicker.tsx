import { useState } from 'react'
import { Search } from 'lucide-react'
import { matchesMaterial, type Material } from '@/lib/print-materials'
import { useSiteValue } from '@/lib/site-fields'

export default function MaterialPicker({ library, ids, select, hidden }: {
  library: Material[]
  ids: string[]
  select: (next: string[]) => void
  hidden?: Set<string>
}) {
  const field = useSiteValue()
  const [query, setQuery] = useState('')
  const shown = !query.trim() ? library : library.filter(({ key }) => matchesMaterial(query, field(key + 'title'), field(key + 'text')))
  const selected = new Set(ids)
  const matches = new Set(shown.map(item => item.id))
  const checked = shown.every(item => selected.has(item.id))
  return <div className="print-presets">
    <header>
      <h3>Общий каталог <span aria-live="polite">Выбрано {ids.length} из {library.length}</span></h3>
      <label className="print-search">
        <Search size={18} aria-hidden />
        <input type="search" placeholder="Поиск по каталогу" aria-label="Поиск по каталогу"
          value={query} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') event.preventDefault() }} />
      </label>
    </header>
    <p>Отметьте нужные образцы. Снятая отметка убирает материал только из этого вида печати.{' '}
      {!!shown.length && <button type="button" onClick={() => select(checked
        ? ids.filter(id => !matches.has(id)) : [...new Set([...ids, ...matches])])}>
        {checked ? (query.trim() ? 'Снять отметки с найденных' : 'Снять все') : query.trim() ? 'Выбрать найденные' : 'Выбрать все'}
      </button>}
    </p>
    {!shown.length && <p role="status">Ничего не найдено. <button type="button" onClick={() => setQuery('')}>Сбросить поиск</button></p>}
    <div data-lenis-prevent>
      {shown.map(({ id, key }) => <label key={id} title={field(key + 'text')}>
        <input type="checkbox" checked={selected.has(id)} aria-label={field(key + 'title')}
          onChange={event => select(event.target.checked ? [...ids, id] : ids.filter(value => value !== id))} />
        <img src={field(key + 'photo').split('#cms=')[0]} alt="" loading="lazy" />
        <span>{field(key + 'title')}{hidden?.has(id) && selected.has(id) && <small>Скрыт на странице</small>}</span>
      </label>)}
    </div>
  </div>
}
