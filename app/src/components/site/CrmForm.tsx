import { useCallback, useEffect, useRef, useState } from 'react'
import { Phone } from 'lucide-react'
import { tourList } from '@/lib/tours'
import { crmEmbed, type CrmCode } from '@/data/crm-forms'
import { useContent } from '@/lib/content'
import { useSiteSnapshot } from '@/lib/site-cms'
import { contentField, textField, useInlineEditing } from './InlineField'
import { AnimatedField } from './WordReveal'
import manrope from '@/fonts/Manrope.ttf'
import widgetStyles from './CrmWidget.css?inline'
import './LeadForm.css'
import './CrmForm.css'

const topicLabel = /^(?:какая экскурсия|экскурсия|название экскурсии|тема экскурсии|выберите экскурсию)[\s?*]*$/i

// The iframe has its own document. Vite resolves the same local font as the
// parent page, while the field values and submission stay with Bitrix.
function formDocument(form: CrmCode, preview?: typeof import('./crm-preview'), topic?: string) {
  const topicSource = preview ? JSON.stringify(topic ?? '').replaceAll('<', '\\u003c') : 'window.frameElement.dataset.topic'
  return `<!doctype html><html lang="ru"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    ${preview?.policy ?? ''}
    <style>
      @font-face {
        font-family: Manrope;
        src: url("${preview?.font ?? manrope}") format("truetype");
        font-weight: 200 800;
        font-display: swap;
      }
      ${widgetStyles}
    </style></head><body ${preview ? 'inert' : ''}>
    <script>
      ${preview?.script ?? ''}
      window.addEventListener('error', function(event) {
        if (event.target instanceof HTMLScriptElement && event.target.src.includes('/crm/form/loader_')) {
          document.body.setAttribute('data-failed', '')
        }
      }, true)
      window.addEventListener('b24:form:init', function(event) {
        const topic = ${topicSource}
        if (!topic) return
        const form = event.detail.object
        const fields = Object.values(form.getFields?.() ?? {})
        const field = fields.find(f => f.type === 'string' && f.name === 'DEAL_UF_CRM_61EF91F4C72CD')
          ?? fields.find(f => f.type === 'string' && ${topicLabel}.test(f.label?.trim()))
        if (field?.name) form.setValues({ [field.name]: topic })
      })
    </script>
    ${crmEmbed(form)}</body></html>`
}

type CrmProps = { form: CrmCode; topic?: string; booking?: boolean }

function Widget({ form, topic, booking, preview = false }: CrmProps & { preview?: boolean }) {
  const [id, code, signature] = form
  const frame = useRef<HTMLIFrameElement>(null)
  const { content } = useSiteSnapshot()
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle')
  const [attempt, setAttempt] = useState(0)
  const observer = useRef<ResizeObserver | null>(null)
  const retry = useCallback(() => {
    observer.current?.disconnect()
    setStatus('idle')
    setAttempt(n => n + 1)
  }, [])

  useEffect(() => {
    const target = frame.current!
    let active = true
    function receive(event: MessageEvent) {
      if (event.source !== target.contentWindow || event.origin !== 'null' || event.data?.type !== 'r59-crm-preview') return
      const { failed, height } = event.data
      if (failed) { setStatus('failed'); return }
      if (!Number.isFinite(height) || height <= 0 || height > 30000) return
      target.style.height = height + 'px'
      setStatus('ready')
    }
    if (preview) window.addEventListener('message', receive)
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      near.disconnect()
      setStatus('loading')
      const params: CrmCode = [id, code, signature]
      if (!preview) {
        target.srcdoc = formDocument(params)
        return
      }
      void import('./crm-preview').then(config => {
        if (active) target.srcdoc = formDocument(params, config, topic)
      }).catch(() => { if (active) setStatus('failed') })
    }, { rootMargin: '700px' })
    near.observe(target)
    return () => {
      active = false
      near.disconnect()
      window.removeEventListener('message', receive)
    }
  }, [id, code, signature, topic, preview, attempt])

  useEffect(() => {
    if (status !== 'loading') return
    // Retry a stalled first request once, before the user can interact with the form.
    const stalled = attempt === 0 ? window.setTimeout(() => {
      if (!frame.current?.contentDocument?.querySelector('.b24-form-control, .b24-form-state')) retry()
    }, 8000) : undefined
    const timeout = window.setTimeout(() => setStatus('failed'), 25000)
    return () => { clearTimeout(stalled); clearTimeout(timeout) }
  }, [status, attempt, retry])

  useEffect(() => () => observer.current?.disconnect(), [])
  function measure() {
    const iframe = frame.current
    const doc = iframe?.contentDocument
    if (!iframe || !doc?.body || doc.URL === 'about:blank') return
    observer.current?.disconnect()
    const resize = () => {
      if (doc.body.hasAttribute('data-failed')) { setStatus('failed'); return }
      if (!doc.querySelector('.b24-form-control, .b24-form-state')) return
      const input = booking && Array.from(doc.querySelectorAll<HTMLInputElement>('.b24-form-field-string input.b24-form-control'))
        .find(node => {
          const label = node.closest('.b24-form-field-string')?.querySelector('.b24-form-control-label')
          return topicLabel.test(label?.textContent?.trim() ?? '')
        })
      if (input && !input.list) {
        const list = doc.querySelector<HTMLDataListElement>('#excursion-topics') ?? doc.createElement('datalist')
        list.id = 'excursion-topics'
        list.replaceChildren()
        for (const tour of tourList(content)) {
          if (!tour.visible) continue
          const option = doc.createElement('option')
          option.value = tour.title
          list.append(option)
        }
        if (!list.isConnected) doc.body.append(list)
        input.setAttribute('list', list.id)
      }
      iframe.style.height = Math.ceil(doc.body.getBoundingClientRect().height) + 'px'
      setStatus('ready')
    }
    observer.current = new ResizeObserver(resize)
    observer.current.observe(doc.body)
    resize()
  }

  return <div className="crm-widget" data-status={status} data-preview={preview || undefined}>
    {status === 'failed' ? <div role="alert">
      <p>{preview ? 'Не удалось загрузить форму №' + id + '. Проверьте код и доступность формы в Битрикс24.'
        : 'Не удалось загрузить форму. Попробуйте ещё раз или позвоните нам.'}</p>
      <button type="button" onClick={retry}>Загрузить ещё раз</button>
    </div> : status !== 'ready' && <p role="status">Загружаем форму…</p>}
    <iframe key={attempt} ref={frame} data-topic={topic} onLoad={preview ? undefined : measure}
      sandbox={preview ? 'allow-scripts' : undefined} inert={preview || undefined}
      tabIndex={preview ? -1 : undefined}
      title={preview ? 'Предпросмотр CRM-формы №' + id : booking ? 'Предварительная запись на экскурсию' : 'Заявка на проект'} />
  </div>
}

export function CrmPreview({ form, topic }: CrmProps) {
  return <Widget key={form.join('/') + ':' + (topic ?? '')} form={form} topic={topic} preview />
}

export function CrmForm({ form, topic, booking }: CrmProps) {
  const inline = useInlineEditing()
  const { t, editing } = useContent()
  const preview = inline.preview || new URLSearchParams(location.search).get('cms-preview') === 'draft'
  return <section className="callback callback--split crm" id="lead-form" data-form={form[0]}>
    <div className="callback-panel">
      <div className="callback-intro">
        <div>
          <h2 className="callback-title">
            <AnimatedField fieldKey={booking ? 'site.excursions.bookingHeading' : 'site.directions.action'} heading />
          </h2>
          <p className="callback-note">
            <AnimatedField fieldKey={booking ? 'site.content.excursions.note' : 'site.directions.crmNote'} delay={90} />
          </p>
        </div>
        <div className="callback-contact">
          <span>{textField('site.form.direct')}</span>
          <a href={'tel:' + t('contacts.phone').replace(/[^+\d]/g, '')}>
            <Phone aria-hidden size={21} />{contentField('contacts.phone', t('contacts.phone'))}
          </a>
          <span>{contentField('contacts.hours', t('contacts.hours'))}</span>
        </div>
      </div>
      {editing || inline.active ? <div className="crm-widget">
        <p>CRM-форма Битрикс24 №{form[0]}</p>
        {topic && <p>{topic}</p>}
        <p>Проверьте форму в режиме «Просмотр». Отправка заявок в нём отключена.</p>
        {inline.active && <button type="button" disabled={inline.busy} onClick={inline.openCrm}>Изменить код формы</button>}
      </div> : preview ? <CrmPreview form={form} topic={topic} />
        : <Widget key={form.join('/') + ':' + (topic ?? '')} form={form} topic={topic} booking={booking} />}
    </div>
  </section>
}

