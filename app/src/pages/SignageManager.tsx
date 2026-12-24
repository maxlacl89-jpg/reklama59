import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Copy, Eye, EyeOff, ImagePlus, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { useInlineEditing } from '@/components/site/InlineField'
import { OrderedItems } from '@/components/site/OrderedItems'
import { constructionKey } from '@/data/advertising'
import { photoAt, useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import {
  catalogOrder, groupOrder, priceLabel, signBatch, signId, signKey, transferGroup,
  type SignData, type SignGroup, type SignItem, type SignOperation,
} from '@/lib/signage'
import './SignageManager.css'

export type ManagerView = 'items' | 'groups' | 'new' | { item: SignItem; copy?: boolean }
type Props = { data: SignData; view: ManagerView; open: (v: ManagerView | null) => void; category: string }
const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase().replace(/ё/g, 'е')
const photoKey = (item: SignItem) => constructionKey(item, 'photo')

function ProductForm({ data, view, category, pending, wait, back }: Pick<Props, 'data' | 'category' | 'view'> & {
  pending: boolean; wait: (state: boolean) => void; back: () => void
}) {
  const { changeBatch, change, upload } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const item = typeof view === 'object' ? view.item : undefined
  const copy = typeof view === 'object' && view.copy
  const creating = !item || copy
  const [file, setFile] = useState<File>()
  const [deleting, setDeleting] = useState(false)
  const [preview, setPreview] = useState(item ? field(photoKey(item), item.photo).split('#cms=')[0] : '')
  const [error, setError] = useState('')
  const [mode, setMode] = useState(item?.price ? item.from ? 'from' : 'exact' : 'request')
  const [selected, setSelected] = useState(item?.groups ?? [category || data.groups.find(g => !g.hidden)?.slug || data.groups[0]?.slug].filter(Boolean))
  const [visible, setVisible] = useState(!copy && !item?.hidden)
  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview) }, [preview])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!changeBatch || pending || deleting) return
    const values = new FormData(event.currentTarget)
    const value = (key: string) => String(values.get(key) ?? '').trim()
    const title = value('title').replace(/\s+/g, ' ')
    if (!title) return setError('Укажите название товара.')
    if (data.items.some(i => (creating || i.slug !== item?.slug) && normalize(i.title) === normalize(title)))
      return setError('Такой товар уже есть в каталоге или в удалённых. Выберите другое название.')
    if (!selected.length) return setError('Выберите хотя бы одну категорию.')
    if (visible && !preview) return setError('Добавьте фото или сохраните товар скрытым.')
    const slug = creating ? signId('c') : item.slug
    const key = signKey(slug) + '.'
    const order = [slug, ...data.items.map(i => i.slug)].join(',')
    if ((creating && order.length > 4000) || selected.join(',').length > 4000) return setError('Достигнут лимит позиций каталога.')
    wait(true)
    try {
      const object = file && await upload?.(file)
      if (file && !object) throw Error('Фото не загрузилось. Выберите другой файл.')
      const photo = constructionKey({ slug }, 'photo')
      if (object) change(photo, { object, alt: '', x: 50, y: 50 })
      else if (copy && item) {
        const original = photoAt(content, photoKey(item))
        if (original) change(photo, { ...original })
      }
      if (creating || title !== item.title) change(key + 'title', title, creating ? undefined : item.title)
      if (creating || value('text') !== item.text) change(key + 'text', value('text'), creating ? undefined : item.text)
      changeBatch({
        ...(creating ? { [key + 'created']: '1', [key + 'source']: item?.source, [catalogOrder]: order } : {}),
        [key + 'groups']: selected.join(','), [key + 'hidden']: visible ? undefined : '1',
        [key + 'price']: mode === 'request' ? undefined : value('price'),
        [key + 'from']: mode === 'from' ? '1' : undefined,
        [key + 'unit']: mode === 'request' ? undefined : value('unit') || undefined,
        [key + 'materials']: value('materials') || undefined, [key + 'timing']: value('timing') || undefined,
      })
      back()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось сохранить товар.') }
    finally { wait(false) }
  }

  return <form onSubmit={save}>
    <fieldset disabled={pending || deleting}>
      <div className="me-overview">
        <label className="me-photo">
          {preview ? <img src={preview} alt="" /> : <ImagePlus />}
          {preview ? 'Заменить фото' : 'Добавить фото'}
          <input type="file" aria-label="Фото конструкции" accept="image/png,image/jpeg,image/webp" onChange={event => {
            const next = event.target.files?.[0]
            if (next) { setFile(next); setPreview(URL.createObjectURL(next)); setError('') }
          }} />
        </label>
        <div>
          <label>Название товара<input name="title" required maxLength={150} defaultValue={(item?.title ?? '') + (copy ? ' (копия)' : '')} /></label>
          <label>Описание<textarea rows={3} name="text" maxLength={4000} defaultValue={item?.text} /></label>
        </div>
      </div>
      <fieldset className="sign-manager-groups">
        <legend>Категории товара</legend>
        <div className="me-flags">{data.groups.map(g =>
          <label key={g.slug}><input type="checkbox" checked={selected.includes(g.slug)} onChange={e =>
            setSelected(e.target.checked ? [...selected, g.slug] : selected.filter(id => id !== g.slug))} />
            {g.title}{g.hidden && ' (скрыта)'}</label>)}</div>
      </fieldset>
      <div className="me-fields">
        <label>Тип цены<select value={mode} onChange={e => setMode(e.target.value)}>
          <option value="request">По запросу</option><option value="from">Цена от</option><option value="exact">Фиксированная</option>
        </select></label>
        <label>Цена, ₽<input name="price" type="number" step="0.01" min="0.01" max="999999999" disabled={mode === 'request'}
          required defaultValue={item?.price || ''} /></label>
        <label>Единица<input name="unit" maxLength={16} disabled={mode === 'request'} defaultValue={item?.unit} placeholder="шт., м², комплект" /></label>
      </div>
      <div className="sign-manager-pair">
        <label>Материалы<input name="materials" maxLength={300} defaultValue={item?.materials} /></label>
        <label>Срок изготовления<input name="timing" maxLength={80} defaultValue={item?.timing} placeholder="Например, от 5 дней" /></label>
      </div>
      <div className="me-flags"><label><input type="checkbox" checked={visible} onChange={e => setVisible(e.target.checked)} /> Показывать на сайте</label></div>
      {visible && !data.groups.some(g => selected.includes(g.slug) && !g.hidden) && <p>Пока все выбранные категории скрыты, товар не виден посетителям.</p>}
    </fieldset>
    <div className="me-footer">
      {error && <p role="alert">{error}</p>}
      {deleting && item ? <div className="me-confirm">
        <strong>Удалить «{item.title}»? Товар можно восстановить из списка удалённых.</strong>
        <div className="me-controls">
          <button type="button" onClick={() => setDeleting(false)}>Отмена</button>
          <button type="button" className="me-danger" onClick={() => { changeBatch?.(signBatch([item], 'delete')); back() }}>Подтвердить удаление</button>
        </div>
      </div> : <div className="me-controls">
        {!creating && <button type="button" className="me-delete" disabled={pending} onClick={() => setDeleting(true)}><Trash2 /> Удалить товар</button>}
        <button type="button" disabled={pending} onClick={back}>Отмена</button>
        <button type="submit" className="me-main" disabled={pending}>{pending ? 'Загружаем…' : creating ? 'Добавить в каталог' : 'Применить изменения'}</button>
      </div>}
    </div>
  </form>
}

function Groups({ data }: { data: SignData }) {
  const { change, changeBatch } = useInlineEditing()
  const field = useSiteValue()
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<SignGroup>()
  const [remove, setRemove] = useState<SignGroup>()
  const [target, setTarget] = useState('')
  const [error, setError] = useState('')
  const affected = data.items.filter(i => remove && i.groups.includes(remove.slug))
  function clear() { setEditing(undefined); setName(''); setRemove(undefined); setTarget(''); setError('') }
  function save(event: FormEvent) {
    event.preventDefault()
    const title = name.trim().replace(/\s+/g, ' ')
    if (!title) return setError('Введите название.')
    if (normalize(title) === normalize(field('site.advertising.all')) || data.groups.some(g => g.slug !== editing?.slug && normalize(g.title) === normalize(title)))
      return setError('Название уже занято.')
    if (editing) change(editing.key, title, editing.title)
    else {
      const slug = signId('g')
      const order = [...data.groups.map(g => g.slug), slug].join(',')
      if (order.length > 4000) return setError('Достигнут лимит категорий.')
      changeBatch?.({ [signKey(slug)]: title, [groupOrder]: order })
    }
    clear()
  }
  return <>
    <p>Товар виден, пока открыта хотя бы одна из его категорий. Пустые категории на сайте не отображаются.</p>
    <form className="me-new" onSubmit={save}>
      <input aria-label="Название категории" placeholder="Название категории" required maxLength={80} value={name} onChange={e => setName(e.target.value)} />
      {editing && <button type="button" onClick={clear}>Отмена</button>}
      <button className="me-main" type="submit">{editing ? 'Сохранить название' : 'Добавить категорию'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    <OrderedItems items={data.groups} resolved orderKey={groupOrder} id={g => g.slug} label="Категория">
      {(g, _, row) => <div className="me-group" {...row.props}>
        <div><strong>{g.title}</strong><small>Товаров — {data.items.filter(i => !i.deleted && i.groups.includes(g.slug)).length}{g.hidden && ' · Скрыта'}</small></div>
        <div className="me-controls">
          {row.tools}
          <button aria-label={'Переименовать · ' + g.title} onClick={() => {
            clear(); setEditing(g); setName(g.title)
            document.querySelector<HTMLInputElement>('.sign-manager .me-new input')?.focus()
          }}><Pencil /></button>
          <button aria-label={(g.hidden ? 'Показать · ' : 'Скрыть · ') + g.title}
            onClick={() => change(g.key + '.hidden', g.hidden ? undefined : '1')}>{g.hidden ? <EyeOff /> : <Eye />}</button>
          <button aria-label={'Удалить · ' + g.title} onClick={() => { clear(); setRemove(g) }}><Trash2 /></button>
        </div>
        {remove?.slug === g.slug && <div className="me-confirm">
          <strong>Удалить категорию «{g.title}»?</strong>
          {affected.length > 0 && (data.groups.length < 2 ? <span>Добавьте другую категорию для переноса товаров.</span> :
            <label>Перенести товары, включая удалённые ({affected.length})<select value={target} onChange={e => setTarget(e.target.value)}>
              <option value="">Выберите категорию</option>
              {data.groups.filter(other => other.slug !== g.slug).map(other =>
                <option key={other.slug} value={other.slug}>{other.title}{other.hidden && ' (скрыта)'}</option>)}
            </select></label>)}
          <div className="me-controls"><button onClick={clear}>Отмена</button>
            <button className="me-danger" disabled={!!affected.length && !target}
              onClick={() => { changeBatch?.(transferGroup(data, g.slug, target)); clear() }}>Удалить категорию</button>
          </div>
        </div>}
      </div>}
    </OrderedItems>
  </>
}

function Items({ data, open }: Pick<Props, 'data' | 'open'>) {
  const { changeBatch } = useInlineEditing()
  const field = useSiteValue()
  const [picked, setPicked] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [target, setTarget] = useState('')
  const [filter, setFilter] = useState('')
  const [remove, setRemove] = useState<SignItem[]>([])
  const trash = filter === 'trash'
  const found = data.items.filter(i => i.deleted === trash && (!category || i.groups.includes(category))
    && (filter !== 'hidden' || !i.visible) && (filter !== 'visible' || i.visible)
    && normalize(i.title).includes(normalize(query)))
  const selected = found.filter(item => picked.includes(item.slug))
  const all = !!found.length && found.length === selected.length
  function reset() { setRemove([]); setPicked([]); setTarget('') }
  function apply(action: SignOperation, items = selected) {
    changeBatch?.(signBatch(items, action, target))
    reset()
  }
  return <>
    <p>Выделите несколько товаров для массовой правки. Чтобы изменить порядок, перетащите карточки за номер в каталоге на странице.</p>
    <div className="me-fields">
      <input type="search" aria-label="Поиск товара" placeholder="Поиск по названию" value={query} onChange={e => { reset(); setQuery(e.target.value) }} />
      <select aria-label="Фильтр категорий" value={category} onChange={e => { reset(); setCategory(e.target.value) }}>
        <option value="">Все категории</option>
        {data.groups.map(g => <option key={g.slug} value={g.slug}>{g.title}</option>)}
      </select>
      <select aria-label="Видимость товаров" value={filter} onChange={e => { reset(); setFilter(e.target.value) }}>
        <option value="">Все товары</option><option value="visible">На сайте</option><option value="hidden">Скрытые</option>
        <option value="trash">Удалённые ({data.items.filter(i => i.deleted).length})</option>
      </select>
    </div>
    {!!found.length && <div className="me-flags"><label><input type="checkbox" checked={all}
      onChange={() => { reset(); if (!all) setPicked(found.map(i => i.slug)) }} /> Выбрать все ({found.length})</label>
      {trash && <span>После восстановления товары будут скрыты.</span>}
    </div>}
    {!!selected.length && !remove.length && <div className="me-size">
      <strong>Выбрано — {selected.length}</strong>
      {trash ? <button onClick={() => apply('restore')}>Восстановить выбранные</button> : <>
        <div className="me-controls">
          <button onClick={() => apply('show')}>Показать</button><button onClick={() => apply('hide')}>Скрыть</button>
          <button className="me-delete" onClick={() => setRemove(selected)}>Удалить выбранные</button>
        </div>
        <div className="me-controls">
          <select aria-label="Категория для выбранных" value={target} onChange={e => setTarget(e.target.value)}>
            <option value="">Выберите категорию</option>
            {data.groups.map(g => <option key={g.slug} value={g.slug}>{g.title}{g.hidden && ' (скрыта)'}</option>)}
          </select>
          <button disabled={!target} onClick={() => apply('append')}>Добавить категорию</button>
          <button disabled={!target} onClick={() => apply('assign')}>Заменить все категории</button>
        </div>
      </>}
    </div>}
    {!found.length && <p>Товары не найдены.</p>}
    {found.map(item => {
      const src = field(photoKey(item), item.photo).split('#cms=')[0]
      return <div key={item.slug} className="me-group">
        <input type="checkbox" aria-label={'Выбрать · ' + item.title} checked={picked.includes(item.slug)}
          onChange={e => { setRemove([]); setPicked(e.target.checked ? [...picked, item.slug] : picked.filter(id => id !== item.slug)) }} />
        {src && <img src={src} alt="" loading="lazy" />}
        <div><strong>{item.title}</strong>
          <small>{priceLabel(item)} · {data.groups.filter(g => item.groups.includes(g.slug)).map(g => g.title).join(', ')}</small>
          {!trash && !item.visible && <small>{item.hidden ? 'Скрыт' : 'Все категории скрыты'}</small>}
        </div>
        <div className="me-controls">
          {trash ? <button onClick={() => apply('restore', [item])}><RotateCcw />Восстановить</button> : <>
            <button aria-label={'Изменить · ' + item.title} onClick={() => open({ item })}><Pencil /></button>
            <button aria-label={'Создать копию · ' + item.title} title="Создать копию" onClick={() => open({ item, copy: true })}><Copy /></button>
            <button aria-label={(item.hidden ? 'Показать · ' : 'Скрыть · ') + item.title} onClick={() => apply(item.hidden ? 'show' : 'hide', [item])}>
              {item.hidden ? <EyeOff /> : <Eye />}</button>
            <button aria-label={'Удалить · ' + item.title} onClick={() => setRemove([item])}><Trash2 /></button>
          </>}
        </div>
      </div>
    })}
    {!!remove.length && <div className="me-footer sign-manager-remove"><div className="me-confirm">
      <strong>{remove.length === 1 ? 'Удалить «' + remove[0].title + '»?' : 'Удалить выбранные товары (' + remove.length + ')?'}</strong>
      <span>Восстановить их можно в разделе «Удалённые».</span>
      <div className="me-controls"><button onClick={() => setRemove([])}>Отмена</button>
        <button className="me-danger" onClick={() => apply('delete', remove)}>Подтвердить удаление</button>
      </div>
    </div></div>}
  </>
}

export default function SignageManager({ data, view, open, category }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, wait] = useState(false)
  const listing = view === 'items' || view === 'groups'
  const heading = view === 'items' ? 'Управление конструкциями' : view === 'groups' ? 'Категории конструкций'
    : view === 'new' ? 'Новый товар' : view.copy ? 'Копия товара' : 'Настройки товара'
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(() => { dialog.current?.scrollTo(0, 0) }, [view])
  return createPortal(<dialog className="metal-management sign-manager" aria-label={heading} ref={dialog} data-lenis-prevent
    onCancel={e => { e.preventDefault(); if (!pending) open(null) }}>
    <header><h2>{heading}</h2><button aria-label="Закрыть управление" disabled={pending} onClick={() => open(null)}><X /></button></header>
    {listing ? <>
      <div className="me-controls sign-manager-tabs">
        <button className="me-main" disabled={!data.groups.length} onClick={() => open('new')}><Plus />Добавить товар</button>
        <button aria-pressed={view === 'items'} onClick={() => open('items')}>Товары</button>
        <button aria-pressed={view === 'groups'} onClick={() => open('groups')}>Категории</button>
      </div>
      {view === 'groups' ? <Groups data={data} /> : <Items data={data} open={open} />}
      <div className="me-footer"><div className="me-controls">
        <span>Изменения попадут в черновик.</span>
        <button className="me-main" onClick={() => open(null)}>Готово</button>
      </div></div>
    </> : <ProductForm data={data} view={view} category={category} pending={pending} wait={wait} back={() => open('items')} />}
  </dialog>, document.body)
}
