import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Eye, EyeOff, ImagePlus } from 'lucide-react'
import { useInlineEditing } from '@/components/site/InlineField'
import { newBlockId } from '@/lib/page-blocks'
import { libraryPrefix, materialDestinations, placementChanges, type Material, type MaterialDestination } from '@/lib/print-materials'
import { photoAt, useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import './MaterialForm.css'

function Destinations({ rows, update }: {
  rows: MaterialDestination[]
  update: (next: MaterialDestination[]) => void
}) {
  const field = useSiteValue()
  const count = rows.filter(row => row.selected).length
  const all = count === rows.length
  function edit(slug: string, patch: Partial<Pick<MaterialDestination, 'selected' | 'hidden'>>) {
    update(rows.map(row => row.slug === slug ? { ...row, ...patch } : row))
  }
  return <section className="material-destinations" aria-labelledby="destinations-title">
    <div className="md-heading">
      <h3 id="destinations-title">Виды печати <span aria-live="polite">{count} из {rows.length}</span></h3>
      {!!rows.length && <button type="button" onClick={() => update(rows.map(row => ({ ...row, selected: !all })))}>
        {all ? 'Снять все' : 'Выбрать все'}
      </button>}
    </div>
    {rows.length ? <>
      <p>Отметьте страницы для размещения. Если снять отметку, материал останется в каталоге.</p>
      <div className="md-options">
        {rows.map(({ slug, titleKey, pageHidden, blockHidden, local, selected, hidden }) => {
          const title = field(titleKey) || slug
          const note = [pageHidden && 'Вид печати скрыт', blockHidden && 'Блок скрыт',
            selected && hidden && 'Материал скрыт', local && 'Своя версия'].filter(Boolean).join(' · ')
          return <div key={slug} className="md-choice" data-checked={selected}>
            <label>
              <input type="checkbox" checked={selected} aria-label={title}
                aria-describedby={note ? 'md-note-' + slug : undefined}
                onChange={event => edit(slug, { selected: event.target.checked })} />
              <span>{title}{note && <small id={'md-note-' + slug}>{note}</small>}</span>
            </label>
            {selected && <button type="button" aria-label={(hidden ? 'Показать материал в ' : 'Скрыть материал в ') + title}
              onClick={() => edit(slug, { hidden: !hidden })}>
              {hidden ? <Eye size={15} aria-hidden /> : <EyeOff size={15} aria-hidden />}
              {hidden ? 'Показать' : 'Скрыть'}
            </button>}
          </div>
        })}
      </div>
      {!count && <p className="md-unassigned">Материал не будет отображаться на страницах печати.</p>}
    </> : <p>Доступных видов печати пока нет. Создайте или восстановите вид печати, чтобы разместить материал.</p>}
  </section>
}

export default function MaterialForm({ item, onDone, cancel, pageIds, placementsOnly, children }: {
  item?: Material
  onDone: (id: string) => void
  cancel: () => void
  pageIds?: string[]
  placementsOnly?: boolean
  children?: ReactNode
}) {
  const { busy, upload, change } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const [destinations, setDestinations] = useState(() => pageIds ? [] : materialDestinations(content, item?.id))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState('')
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  const oldName = item ? field(item.key + 'title') : ''
  const oldText = item ? field(item.key + 'text') : ''
  const photo = item && photoAt(content, item.key + 'photo')
  const src = preview || (item && field(item.key + 'photo').split('#cms=')[0])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || pending) return
    const form = new FormData(event.currentTarget)
    const name = placementsOnly ? oldName : String(form.get('title')).trim()
    const text = placementsOnly ? oldText : String(form.get('text')).trim()
    const file = form.get('photo')
    const replacement = file instanceof File && file.size ? file : undefined
    if (!placementsOnly && (!name || !text || (!item && !replacement))) {
      setError('Укажите название, описание и выберите фотографию.')
      return
    }
    const id = item?.id ?? newBlockId('media')
    if (pageIds && [...pageIds, id].join(',').length > 4000) return setError('Слишком много материалов на одной странице.')
    const key = item?.key ?? libraryPrefix + id + '.'
    setError('')
    setPending(true)
    try {
      const changes = placementChanges(content, id, destinations)
      if (replacement) {
        if (!upload) throw new Error('Сейчас загрузка недоступна.')
        const object = await upload(replacement)
        change(key + 'photo', { object, x: 50, y: 50, alt: '' })
      }
      if (name !== oldName) change(key + 'title', name, oldName)
      if (text !== oldText) change(key + 'text', text, oldText)
      for (const [fieldKey, value] of Object.entries(changes)) {
        if (content[fieldKey] !== value) change(fieldKey, value)
      }
      onDone(id)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить фото. Попробуйте ещё раз.')
    } finally { setPending(false) }
  }

  return <form className="material-form" onSubmit={submit} aria-busy={pending}>
    <fieldset disabled={busy || pending}>
      <legend>{placementsOnly ? 'Где показывать материал' : item ? 'Редактировать материал' : 'Новый материал'}</legend>
      {placementsOnly ? <div className="md-summary">
        <img src={src} alt="" style={photo && { objectPosition: photo.x + '% ' + photo.y + '%' }} />
        <strong>{oldName || 'Без названия'}</strong>
      </div> : <>
        <p>{item ? 'Правки появятся во всех видах печати с общей карточкой. Свои версии страниц сохранятся.'
          : pageIds ? 'Образец появится на этой странице и станет доступен для выбора в других видах печати.'
            : 'Можно сразу выбрать виды печати или оставить материал в каталоге без привязки.'}</p>
        <div className="material-fields">
          <label className="material-file">
            {src ? <img src={src} alt="Предпросмотр материала" style={{
              objectPosition: !preview && photo ? photo.x + '% ' + photo.y + '%' : 'center',
            }} /> : <ImagePlus size={36} strokeWidth={1.4} aria-hidden />}
            <span>{src ? 'Заменить фото' : 'Выбрать фото'}</span>
            <input required={!item} aria-label="Фото материала" type="file" name="photo" accept="image/jpeg,image/webp,image/png"
              onChange={event => {
                const file = event.target.files?.[0]
                setPreview(file ? URL.createObjectURL(file) : '')
                setError('')
              }} />
          </label>
          <div>
            <label>Название материала<input required name="title" defaultValue={oldName} maxLength={item ? 4000 : 100} /></label>
            <label>Описание<textarea required name="text" defaultValue={oldText} rows={4} maxLength={item ? 4000 : 600} /></label>
          </div>
        </div>
        <small>JPG, PNG или WebP. Лучше подойдёт квадратное фото на светло-сером фоне.</small>
      </>}
      {!pageIds && <Destinations rows={destinations} update={setDestinations} />}
      {children}
      {error && <p role="alert">{error}</p>}
      <div className="material-form-actions">
        <button type="submit">{pending ? 'Загрузка…' : placementsOnly ? 'Применить выбор' : item ? 'Применить изменения' : 'Добавить в каталог'}</button>
        <button type="button" onClick={cancel}>Отмена</button>
      </div>
    </fieldset>
  </form>
}
