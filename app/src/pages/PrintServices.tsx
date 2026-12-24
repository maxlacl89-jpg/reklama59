import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, Eye, EyeOff, Library, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { OrderedItems } from '@/components/site/OrderedItems'
import { SitePhoto } from '@/components/site/SitePhoto'
import { AnimatedField } from '@/components/site/WordReveal'
import { EditableBlock } from '@/components/site/ui'
import { printPath, printCardKey, printOrderKey, printTitleKey } from '@/data/printing'
import { newPrintSlug, printCatalog, printSamplesKey, printStateKey } from '@/lib/print-catalog'
import { currentChoices, materialLibrary } from '@/lib/print-materials'
import MaterialPicker from './MaterialPicker'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'

function NewPrintType({ close }: { close: () => void }) {
  const { content } = useSiteSnapshot()
  const { change, busy, upload } = useInlineEditing()
  const [pending, setPending] = useState(false)
  const [choices, setChoices] = useState<string[]>([])
  const library = materialLibrary(content)
  const materials = currentChoices([], choices, [], library)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || pending) return
    const form = new FormData(event.currentTarget)
    const get = (name: string) => String(form.get(name) ?? '').trim()
    const title = get('title')
    const summary = get('summary')
    if (!title || !summary) return setError('Укажите название и краткое описание.')
    const slug = newPrintSlug(content, title)
    const order = [...printCatalog(content, 'all').map(item => item.id), slug].join(',')
    if (order.length > 4000) return setError('Список слишком длинный для сохранения порядка.')
    if (materials.join(',').length > 4000) return setError('Слишком много материалов на одной странице.')
    const file = form.get('cover')
    setError('')
    setPending(true)
    try {
      let object
      if (file instanceof File && file.size) {
        if (!upload) throw new Error('Сейчас загрузка недоступна.')
        object = await upload(file)
      }
      change(printSamplesKey(slug), materials.join(',') || 'none')
      change(printTitleKey(slug), title)
      change(printCardKey(slug) + 'text', summary)
      change('site.print.' + slug + '.about', get('about') || summary)
      if (object) change(printCardKey(slug) + 'photo', { object, x: 50, y: 50, alt: '' })
      if (form.has('hidden')) change(printStateKey(slug), 'hidden')
      change(printOrderKey, order)
      close()
      requestAnimationFrame(() => document.getElementById('print-card-' + slug)?.scrollIntoView({ block: 'center' }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось добавить вид печати.')
    } finally { setPending(false) }
  }

  return <form className="print-add print-create" onSubmit={submit}>
    <fieldset disabled={busy || pending}>
      <legend>Новый вид печати</legend>
      <label>Название вида печати<input name="title" required maxLength={100} placeholder="Например, Сублимационная печать" /></label>
      <label>Обложка карточки<input type="file" name="cover" accept="image/jpeg,image/webp,image/png" />
        <small>Без файла используем фото печатного оборудования. Его можно заменить позже.</small>
      </label>
      <label>Краткое описание для карточки<textarea name="summary" required maxLength={600} rows={3} /></label>
      <label>Что это<textarea name="about" rows={3} maxLength={4000} placeholder="Если оставить пустым, на странице появится краткое описание." /></label>
      <MaterialPicker library={library} ids={materials} select={setChoices} />
      <label className="print-check"><input type="checkbox" name="hidden" /> Скрыть от посетителей</label>
      {error && <p role="alert">{error}</p>}
      <div className="print-create-actions">
        <button className="editorial-button" type="submit">{pending ? 'Загрузка…' : 'Создать вид печати'}</button>
        <button type="button" onClick={close}>Отмена</button>
      </div>
    </fieldset>
  </form>
}

export default function PrintServices() {
  const field = useSiteValue()
  const { content } = useSiteSnapshot()
  const { active, change, busy, openMaterials } = useInlineEditing()
  const [adding, setAdding] = useState(false)
  const [confirm, setConfirm] = useState('')
  const all = printCatalog(content, active ? 'all' : 'public')
  const items = all.filter(item => !item.deleted)
  const trash = all.filter(item => item.deleted)

  return <EditableBlock id="print-types" bid="pg-dir-print" noPad defaultAnim="none" sizeControl={false}
    className="editorial-wrap dir-section print-offer">
    <div className="dir-section-head">
      <h2 className="dir-heading"><AnimatedField fieldKey="site.direction.print.types" heading /></h2>
      <p><AnimatedField fieldKey="site.direction.print.text" /></p>
    </div>
    {active && <div id="print-manager">
      {!adding && <div className="print-admin-top">
        <button type="button" className="editorial-button" disabled={busy} onClick={() => { setConfirm(''); setAdding(true) }}>
          <Plus size={18} /> Добавить вид печати
        </button>
        <button type="button" className="material-new" disabled={busy} onClick={openMaterials}>
          <Library size={18} aria-hidden /> Общий каталог материалов
        </button>
        <p className="print-hint">Перетащите карточку за номер или используйте стрелки. Чтобы изменить материалы, откройте страницу вида печати.</p>
      </div>}
      {adding && <NewPrintType close={() => setAdding(false)} />}
      {trash.length > 0 && <details className="print-trash">
        <summary>Корзина ({trash.length})</summary>
        <p className="print-hint">После восстановления вид печати останется скрытым, пока вы не нажмёте «Показать».</p>
        {trash.map(({ id, slug }) => <div key={id}>
          {field(printTitleKey(id))}
          <button type="button" disabled={busy} onClick={() => change(printStateKey(slug), 'hidden')}>
            <RotateCcw size={16} /> Восстановить
          </button>
        </div>)}
      </details>}
    </div>}
    <div className="print-types">
      <OrderedItems items={items} id={item => item.id} orderKey={printOrderKey} label="Вид печати"
        resolved allIds={all.map(item => item.id)}>
        {({ id, slug, hidden }, _, row) => {
          const key = printCardKey(id)
          const name = printTitleKey(id)
          const to = printPath + '/' + slug
          const state = printStateKey(slug)
          const toggle = hidden ? 'Показать' : 'Скрыть'
          return <article {...row.props} id={'print-card-' + slug} className="print-type" data-hidden={hidden}>
            {active && <div className="print-tools">
              {row.tools}
              <button type="button" disabled={busy} aria-label={toggle + ' ' + field(name)}
                onClick={() => change(state, hidden ? undefined : 'hidden')}>
                {hidden ? <Eye size={16} /> : <EyeOff size={16} />}{toggle}
              </button>
              <button type="button" disabled={busy} aria-label={'Удалить ' + field(name)} title="Удалить"
                onClick={() => setConfirm(slug)}><Trash2 size={16} /></button>
              {hidden && <strong>Скрыт</strong>}
              {confirm === slug && <div className="print-confirm" data-reorder-controls>
                <p>Убрать «{field(name)}» вместе со страницей в корзину? Материалы сохранятся.</p>
                <button type="button" disabled={busy} onClick={() => { change(state, 'deleted'); setConfirm('') }}>В корзину</button>
                <button type="button" onClick={() => setConfirm('')}>Отмена</button>
              </div>}
            </div>}
            <div className="print-sample" data-reorder-controls>
              <SitePhoto fieldKey={key + 'photo'} src={field(key + 'photo')} alt={field(name)} loading="lazy" />
            </div>
            <div>
              {active ? <Link className="print-edit-link" to={to}>Открыть страницу <ArrowUpRight size={16} /></Link>
                : <small aria-hidden>{String(row.position + 1).padStart(2, '0')}</small>}
              <h3>{active ? textField(name) : <Link to={to}><AnimatedField fieldKey={name} heading /><ArrowUpRight aria-hidden /></Link>}</h3>
              <p>{textField(key + 'text')}</p>
            </div>
          </article>
        }}
      </OrderedItems>
    </div>
  </EditableBlock>
}
