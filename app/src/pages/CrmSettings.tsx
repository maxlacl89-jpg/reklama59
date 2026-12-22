import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { ArrowLeft, Check, Eye, Monitor, RotateCcw, Smartphone, X } from 'lucide-react'
import { CrmPreview } from '@/components/site/CrmForm'
import { useInlineEditing } from '@/components/site/InlineField'
import { DIRECTIONS } from '@/data/content'
import { crmEmbed, crmSetting, parseCrmEmbed } from '@/data/crm-forms'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { tourList } from '@/lib/tours'
import './CrmSettings.css'

export default function CrmSettings({ onClose }: { onClose: () => void }) {
  const { pathname } = useLocation()
  const { content } = useSiteSnapshot()
  const { change, busy } = useInlineEditing()
  const field = useSiteValue()
  const tours = tourList(content)
  const [scope, setScope] = useState(() => {
    const [, section, slug] = pathname.split('/')
    if (section === 'excursions') return tours.some(t => t.slug === slug) ? 'tour.' + slug : 'excursions'
    return DIRECTIONS.find(d => section === 'directions' && d.slug === slug)?.slug ?? DIRECTIONS[0].slug
  })
  const dialog = useRef<HTMLDialogElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])

  const tour = scope.startsWith('tour.')
  const { key, fallback, current, custom } = crmSetting(content, scope)
  const [input, setInput] = useState<string>()
  const [reset, setReset] = useState(false)
  const [preview, setPreview] = useState(false)
  const [phone, setPhone] = useState(() => window.innerWidth < 610)
  const previewArea = useRef<HTMLDivElement>(null)
  const previewButton = useRef<HTMLButtonElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const form = reset ? fallback : current
  const original = form ? crmEmbed(form) : ''
  const edited = input !== undefined && input !== original
  const parsed = edited ? parseCrmEmbed(input) : undefined
  const candidate = edited ? parsed?.code : form
  const topic = tour ? tours.find(t => 'tour.' + t.slug === scope)?.title : undefined
  useEffect(() => {
    const area = previewArea.current
    if (!preview || !area) return
    area.scrollTop = 0
    if (phone) return
    // Keep the desktop media queries even on a narrow editor screen.
    const sheet = area.querySelector<HTMLElement>('.crm-preview-sheet')!
    const widget = sheet.querySelector<HTMLElement>('.crm-widget')!
    const resize = new ResizeObserver(() => {
      const scale = Math.min(1, sheet.clientWidth / widget.offsetWidth)
      area.style.setProperty('--desktop-scale', String(scale))
      area.style.setProperty('--desktop-height', Math.ceil(widget.offsetHeight * scale) + 'px')
    })
    resize.observe(area)
    resize.observe(widget)
    return () => resize.disconnect()
  }, [preview, phone])
  const pending = reset || edited
  const canApply = reset || (parsed?.value && parsed.value !== content[key])
  const restore = tour ? 'Использовать общую форму №' + fallback?.[0]
    : fallback ? 'Вернуть форму №' + fallback[0] : 'Вернуть «Заказать звонок»'
  const note = scope === 'excursions'
    ? 'Для раздела и всех программ без своей формы. Чтобы название подставлялось автоматически, добавьте строковое поле «Какая экскурсия».'
    : tour ? 'Свой код действует только для этой экскурсии. Для автозаполнения добавьте строковое поле «Какая экскурсия».'
    : 'Изменения затронут только выбранное направление.'

  function togglePreview(show: boolean) {
    setPreview(show)
    requestAnimationFrame(() => {
      if (dialog.current) dialog.current.scrollTop = 0
      const target = show ? backButton : previewButton
      target.current?.focus({ preventScroll: true })
    })
  }
  const apply = <button className="crm-apply" disabled={busy || !canApply} onClick={() => {
    if (!canApply) return
    change(key, reset ? undefined : parsed?.value)
    dialog.current?.close()
  }}>Применить к черновику</button>

  return <dialog className="crm-settings" ref={dialog} onClose={onClose} aria-labelledby="crm-heading" data-lenis-prevent
    data-view={preview && candidate ? 'preview' : 'code'}
    onCancel={event => {
      if (preview) { event.preventDefault(); togglePreview(false) }
    }}>
    {preview && candidate ? <>
      <div className="crm-preview-bar">
        <div>
          <h2 id="crm-heading">Форма №{candidate[0]}</h2>
          <p>Предпросмотр · Отправка отключена</p>
        </div>
        <div className="crm-devices" role="group" aria-label="Ширина формы">
          <button aria-pressed={!phone} onClick={() => setPhone(false)}><Monitor size={16} />Компьютер</button>
          <button aria-pressed={phone} onClick={() => setPhone(true)}><Smartphone size={16} />Телефон</button>
        </div>
      </div>
      <div ref={previewArea} className="crm-preview-scroll" data-phone={phone} tabIndex={0} role="region" aria-label="Вид формы" data-lenis-prevent>
        <div className="crm-preview-sheet"><CrmPreview form={candidate} topic={topic} /></div>
      </div>
      <div className="crm-preview-bar">
        <button ref={backButton} onClick={() => togglePreview(false)}><ArrowLeft size={17} />К коду</button>
        {canApply && apply}
      </div>
    </> : <>
      <div className="crm-settings-top">
        <h2 id="crm-heading">CRM-формы Битрикс24</h2>
        <button aria-label="Закрыть" onClick={() => dialog.current?.close()}><X size={20} /></button>
      </div>
      <label htmlFor="crm-scope">Где показывать форму</label>
      <select id="crm-scope" disabled={pending || busy} value={scope} onChange={event => {
        setScope(event.target.value)
        setInput(undefined)
      }}>
        <optgroup label="Направления">
          {DIRECTIONS.map(d => <option key={d.slug} value={d.slug}>
            {field('card.' + d.slug + '.title').trim() || d.menu}
          </option>)}
        </optgroup>
        <optgroup label="Бизнес-экскурсии">
          <option value="excursions">Все бизнес-экскурсии · общая форма</option>
          {tours.map((t, i) => <option key={t.slug} value={'tour.' + t.slug}>
            {t.title || 'Экскурсия ' + (i + 1)}{!t.visible && ' (скрыта)'}
          </option>)}
        </optgroup>
      </select>
      <div className="crm-settings-info">
        <strong>{current ? 'Форма №' + current[0] : 'Заказать звонок'}</strong>
        {custom ? 'Свой код' : tour ? 'Общая форма' : 'По умолчанию'}
      </div>
      <p>{note}</p>
      <div className="crm-settings-row">
        <label htmlFor="crm-embed">Код встроенной формы</label>
        {pending ? <button onClick={() => { setInput(undefined); setReset(false) }}>Отменить правку</button>
          : current && <button onClick={() => { editor.current?.focus(); editor.current?.select() }}>Выделить код</button>}
      </div>
      <textarea id="crm-embed" ref={editor} spellCheck={false} autoComplete="off" disabled={busy || reset}
        value={input ?? original} onChange={event => setInput(event.target.value)}
        onFocus={event => { if (!pending) event.target.select() }}
        placeholder="Вставьте сюда код из Битрикс24 целиком, включая <script>…</script>"
        aria-invalid={Boolean(parsed?.error)} aria-describedby="crm-feedback" />
      <div id="crm-feedback" aria-live="polite">
        {reset ? <strong>{restore}</strong> : parsed?.error ? <p role="alert">{parsed.error}</p>
          : parsed?.value ? <strong><Check size={16} />{canApply ? 'Новая форма №' + parsed.id : 'Этот код уже установлен'}</strong>
          : <p>Вставьте весь код из Битрикс24. Сайт сохранит номер, код и подпись формы.</p>}
      </div>
      {content[key] !== undefined && !pending && <button onClick={() => { setInput(undefined); setReset(true) }}>
        <RotateCcw size={15} />{restore}
      </button>}
      <div className="crm-settings-actions">
        <button className="crm-view" ref={previewButton} disabled={!candidate || busy} onClick={() => togglePreview(true)}>
          <Eye size={17} />Предпросмотр
        </button>
        {apply}
      </div>
      <p className="crm-settings-hint">Затем нажмите «Сохранить» и «Опубликовать» в панели редактора.</p>
    </>}
  </dialog>
}
