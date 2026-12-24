import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, GripVertical, ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useInlineEditing } from '@/components/site/InlineField'
import { OrderedItems } from '@/components/site/OrderedItems'
import { useReorderDrag } from '@/components/site/useReorderDrag'
import { availability, metalKey, type Metal, type Option, type Stock } from '@/data/metal'
import { groupKey, groupOrder, metalOrder, newId, removeGroup, saveMetal, units, type Group } from '@/lib/metal'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'

export type EditorView = 'groups' | 'new' | Metal

type Props = {
  view: EditorView
  groups: Group[]
  items: Metal[]
  filter: string
  close: () => void
  focus: (group: string, slug?: string) => void
}

function Categories({ groups, items, focus }: Pick<Props, 'groups' | 'items' | 'focus'>) {
  const { busy, change, changeBatch } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const [remove, setRemove] = useState('')
  const [rename, setRename] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const nameInput = useRef<HTMLInputElement>(null)
  const name = groups.find(g => g.id === rename)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = nameInput.current!.value.trim().replace(/\s+/g, ' ')
    if (!value) return setError('Введите название категории.')
    const key = value.toLowerCase()
    if (key === 'все' || groups.some(g => g.id !== rename && g.title.toLowerCase() === key)) return setError('Это название уже используется.')
    const id = rename || newId('g')
    if (name) change(name.key, value, name.title)
    else {
      const order = [...groups.map(g => g.id), id].join(',')
      if (order.length > 4000) return setError('Слишком много категорий для одного списка.')
      changeBatch?.({ [groupKey(id) + 'title']: value, [groupOrder]: order })
      focus(id)
    }
    setNotice('«' + value + '» — ' + (name ? 'название изменено' : 'категория добавлена'))
    setError(''); setRename(''); setRemove('')
    nameInput.current!.value = ''
  }
  function edit(group?: Group) {
    setRemove(''); setError(''); setNotice(''); setRename(group?.id ?? '')
    nameInput.current!.value = group?.title ?? ''
    nameInput.current!.focus()
  }
  return <div className="me-groups">
    <form className="me-new" onSubmit={submit}>
      <input ref={nameInput} aria-label="Название категории" maxLength={100} placeholder="Название категории" required />
      <button className="me-main" disabled={busy}>{name ? <Check /> : <Plus />}{name ? 'Переименовать' : 'Добавить категорию'}</button>
      {name && <button type="button" onClick={() => edit()}>Отмена</button>}
    </form>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <div>
      <OrderedItems items={groups} id={g => g.id} orderKey={groupOrder} label="Категория" resolved>
        {(group, _, row) => {
          const count = items.filter(item => String(item.group) === group.id).length
          const targets = groups.filter(g => g.id !== group.id)
          const toggle = group.hidden ? 'Показать' : 'Скрыть'
          return <div {...row.props} className="me-group">
            {row.tools}
            <div><strong>{group.title}</strong><small>Товаров — {count}{group.hidden && ' · Скрыта'}</small></div>
            <div className="me-controls" data-reorder-controls>
              <button type="button" title="Переименовать" aria-label={'Переименовать · ' + group.title} onClick={() => edit(group)}><Pencil /></button>
              <button type="button" title={toggle} aria-label={toggle + ' · ' + group.title}
                onClick={() => change(groupKey(group.id) + 'hidden', group.hidden ? undefined : '1')}>{group.hidden ? <EyeOff /> : <Eye />}</button>
              <button type="button" title="Удалить" aria-label={'Удалить категорию · ' + group.title}
                onClick={() => { setRemove(group.id); setError(''); setNotice('') }}><Trash2 /></button>
            </div>
            {remove === group.id && <form className="me-confirm" data-reorder-controls onSubmit={event => {
              event.preventDefault()
              const target = String(new FormData(event.currentTarget).get('target') ?? '')
              changeBatch?.(removeGroup(content, group.id, target))
              if (rename === group.id) edit()
              setRemove(''); setNotice('Категория «' + group.title + '» удалена' + (count ? '. Перенесено товаров — ' + count : ''))
              focus(target)
            }}>
              <strong>Удалить «{group.title}»?</strong>
              {count > 0 && (targets.length ? <label>Перенести товары ({count}), включая скрытые, в категорию
                <select name="target" defaultValue="" required>
                  <option value="" disabled>Выберите категорию</option>
                  {targets.map(g => <option key={g.id} value={g.id}>{g.title}{g.hidden ? ' · скрыта' : ''}</option>)}
                </select>
              </label> : <p>Сначала добавьте категорию для переноса товаров.</p>)}
              <div className="me-controls">
                <button type="button" onClick={() => setRemove('')}>Отмена</button>
                <button className="me-danger" disabled={busy || (count > 0 && !targets.length)}>{count ? 'Перенести и удалить' : 'Подтвердить удаление'}</button>
              </div>
            </form>}
          </div>
        }}
      </OrderedItems>
    </div>
    {!groups.length && <p>Добавьте первую категорию, чтобы создать товар.</p>}
  </div>
}

function emptyOption(): Option {
  return { code: newId('s'), size: '', price: 0, stock: 'ready' }
}

function Sizes({ options, set, unit }: { options: Option[]; set: (next: Option[]) => void; unit: string }) {
  const drag = useReorderDrag(options.length > 1, options.map(o => o.code).join(','), 'Размер')
  function move(from: number, to: number) {
    if (to < 0 || to >= options.length || from === to) return
    const next = options.slice()
    next.splice(to, 0, ...next.splice(from, 1))
    set(next)
  }
  const add = (o?: Option) => {
    const next = o ? { ...o, code: newId('s'), size: '', hidden: false } : emptyOption()
    set([...options, next])
    requestAnimationFrame(() => document.getElementById('size-' + next.code)?.focus())
  }
  return <section className="me-sizes">
    <h3>Размеры, цены и наличие</h3>
    <p>Для товара без размеров оставьте одно пустое поле размера. Цену укажите в рублях{unit && ' за ' + unit}.</p>
    <div>
      {options.map((o, index) => {
        const label = o.size || String(index + 1)
        const update = (patch: Partial<Option>) => set(options.map(option => option === o ? { ...o, ...patch } : option))
        return <div key={o.code} className="me-size" data-cms-sort="" data-reorder-position={index}
          onPointerDown={e => { if ((e.target as Element).closest('.me-handle')) drag(e, index, move) }}>
          <div className="me-fields">
            <label>Размер, мм<input id={'size-' + o.code} maxLength={38} placeholder="20×40" value={o.size} required={options.length > 1}
              onChange={event => update({ size: event.target.value })} /></label>
            <label>Цена, ₽<input type="number" step="0.01" min="0.01" max="99999999" required placeholder="0"
              defaultValue={o.price || ''} onChange={event => update({ price: event.target.valueAsNumber })} /></label>
            <label>Наличие<select value={o.stock} onChange={event => update({ stock: event.target.value as Stock })}>
              {Object.entries(availability).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
            </select></label>
          </div>
          <details>
            <summary>Характеристики{(o.steel || o.standard) && ' · ' + [o.steel, o.standard].filter(Boolean).join(' / ')}</summary>
            <div className="me-fields">
              {([['steel', 'Марка стали'], ['standard', 'ГОСТ'], ['finish', 'Вид проката']] as const).map(([prop, name]) =>
                <label key={prop}>{name}<input value={o[prop] ?? ''} maxLength={48} onChange={e => update({ [prop]: e.target.value })} /></label>)}
            </div>
          </details>
          <div className="me-controls">
            {options.length > 1 && <>
              <span className="me-handle" title="Перетащите для изменения порядка"><GripVertical />{index + 1}</span>
              <button type="button" disabled={!index} aria-label={'Выше · ' + label} onClick={() => move(index, index - 1)}><ArrowUp /></button>
              <button type="button" disabled={index === options.length - 1} aria-label={'Ниже · ' + label} onClick={() => move(index, index + 1)}><ArrowDown /></button>
            </>}
            <button type="button" onClick={() => add(o)}>Копировать</button>
            <button type="button" aria-pressed={!o.hidden} aria-label={(o.hidden ? 'Показать размер · ' : 'Скрыть размер · ') + label}
              title={o.hidden ? 'Показать размер' : 'Скрыть размер'}
              onClick={() => update({ hidden: !o.hidden })}>{o.hidden ? <EyeOff /> : <Eye />}{o.hidden ? 'Скрыт' : 'Показан'}</button>
            <button type="button" disabled={options.length < 2} title={options.length === 1 ? 'Нужен хотя бы один вариант' : 'Удалить размер'}
              aria-label={'Удалить размер · ' + label} onClick={() => set(options.filter(option => option !== o))}><Trash2 /></button>
          </div>
        </div>
      })}
    </div>
    <button className="me-add" type="button" onClick={() => add()}><Plus />Добавить размер</button>
  </section>
}

function ProductForm({ groups, filter, view, items, close, focus, pending, setPending }: Props & {
  pending: boolean; setPending: (busy: boolean) => void
}) {
  const existing = typeof view === 'object' ? view : undefined
  const { content } = useSiteSnapshot()
  const { changeBatch, change, upload, busy } = useInlineEditing()
  const field = useSiteValue()
  const [slug] = useState(() => existing?.slug ?? newId('m'))
  const prefix = metalKey(slug)
  const [options, setOptions] = useState(() => existing?.options ?? [emptyOption()])
  const [unit, setUnit] = useState<Metal['unit']>(existing?.unit ?? 'т')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState('')
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  const src = preview || field(prefix + 'photo').split('#cms=')[0]
  const removed = existing?.options.filter(old => !options.some(o => o.code === old.code)) ?? []
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || pending || confirm || !changeBatch) return
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '').trim()
    const file = form.get('photo')
    const group = value('group')
    const title = value('title')
    const description = value('description')
    setError('')
    try {
      if (!groups.some(g => g.id === group)) throw new Error('Выберите категорию товара.')
      const patch = saveMetal(existing, {
        slug, group, title, description, article: value('article'), unit, dimension: value('dimension'), options, from: form.has('from'),
      }, !form.has('visible'))
      if (!existing) {
        const order = [slug, ...items.map(item => item.slug)].join(',')
        if (order.length > 4000) throw new Error('Список товаров слишком большой для сохранения порядка.')
        patch[metalOrder] = order
      }
      if (file instanceof File && file.size) {
        if (!upload) throw new Error('Загрузка фото сейчас недоступна.')
        setPending(true)
        const object = await upload(file)
        change(prefix + 'photo', { object, x: 50, y: 50, alt: '' })
      }
      if (existing && existing.title !== title) change(prefix + 'title', title, existing.title)
      if (description !== (existing?.description ?? '')) change(prefix + 'description', description, existing?.description)
      changeBatch(patch)
      focus(group, slug)
      close()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить товар.')
    } finally { setPending(false) }
  }
  return <form onSubmit={submit} aria-busy={pending} onChange={() => setError('')}>
    <fieldset disabled={busy || pending || confirm}>
      <div className="me-overview">
        <label className="me-photo">
          {src ? <img src={src} alt="Фото товара" /> : <ImagePlus aria-hidden />}
          <span>{src ? 'Заменить фото' : 'Выбрать фото'}</span>
          <input type="file" name="photo" aria-label="Фото товара" accept="image/jpeg,image/png,image/webp" onChange={event => {
            const file = event.target.files?.[0]
            setPreview(file ? URL.createObjectURL(file) : '')
          }} />
        </label>
        <div>
          <label>Название товара<input name="title" placeholder="Например, уголок стальной" required maxLength={240} defaultValue={existing?.title} /></label>
          <label>Категория<select name="group" defaultValue={String(existing?.group ?? (filter || groups[0]?.id))} required>
            {groups.map(g => <option key={g.id} value={g.id}>{g.title}{g.hidden ? ' · скрыта' : ''}</option>)}
          </select></label>
        </div>
      </div>
      <label>Описание<textarea rows={3} name="description" maxLength={4000} defaultValue={existing?.description} /></label>
      <div className="me-fields">
        <label>Артикул<input name="article" maxLength={64} defaultValue={existing?.article} /></label>
        <label>Единица цены<select value={unit} onChange={e => setUnit(e.target.value as Metal['unit'])}>
          {units.map(id => <option key={id} value={id}>{id || 'Без единицы'}</option>)}
        </select></label>
        <label>Подпись размера<input name="dimension" maxLength={100} defaultValue={existing?.dimension || 'Размер, мм'} /></label>
      </div>
      <div className="me-flags">
        <label><input name="visible" type="checkbox" defaultChecked={content[prefix + 'hidden'] !== '1'} /> Показывать на сайте</label>
        <label><input name="from" type="checkbox" defaultChecked={existing?.from} /> Цена «от»</label>
      </div>
      <Sizes options={options} set={setOptions} unit={unit} />
    </fieldset>
    <div className="me-footer">
      {error && <p role="alert">{error}</p>}
      {confirm ? <div className="me-confirm">
        <strong>Удалить товар «{existing?.title}» со всеми размерами?</strong>
        <div className="me-controls">
          <button type="button" onClick={() => setConfirm(false)}>Отмена</button>
          <button type="button" className="me-danger" onClick={() => {
            change(prefix + 'deleted', '1')
            close()
          }}>Подтвердить удаление</button>
        </div>
      </div> : <>
        {!!removed.length && <p>Будут удалены размеры — {removed.map(o => o.size || 'Без размера').join(', ')}</p>}
        <div className="me-controls">
          {existing && <button className="me-delete" type="button" aria-label="Удалить товар" title="Удалить товар" disabled={pending || busy} onClick={() => setConfirm(true)}>
            <Trash2 /> Удалить товар
          </button>}
          <button type="button" disabled={pending} onClick={close}>Отмена</button>
          <button className="me-main" type="submit" disabled={pending || busy}>
            {pending ? 'Загрузка…' : existing ? 'Применить изменения' : 'Создать товар'}
          </button>
        </div>
      </>}
    </div>
  </form>
}

export default function MetalEditor(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  const groups = props.view === 'groups'
  return createPortal(<dialog ref={dialog} className="metal-management" aria-labelledby="me-title" data-lenis-prevent
    onCancel={event => { event.preventDefault(); if (!pending) props.close() }}>
    <header>
      <h2 id="me-title">{groups ? 'Категории' : props.view === 'new' ? 'Новый товар' : 'Настройки товара'}</h2>
      <button type="button" disabled={pending} aria-label="Закрыть" onClick={props.close}><X /></button>
    </header>
    <p>После изменений нажмите «Сохранить» и «Опубликовать» на панели сайта.</p>
    {groups ? <>
      <Categories {...props} />
      <div className="me-footer"><button className="me-main" onClick={props.close}>Готово</button></div>
    </> : <ProductForm {...props} pending={pending} setPending={setPending} />}
  </dialog>, document.body)
}
