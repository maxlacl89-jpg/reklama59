import { useEffect, useRef, useState } from 'react'
import { Phone } from 'lucide-react'
import { tourList } from '@/lib/tours'
import { forms, type FormId } from '@/data/crm-forms'
import { useContent } from '@/lib/content'
import { useSiteSnapshot } from '@/lib/site-cms'
import { contentField, textField, useInlineEditing } from './InlineField'
import { AnimatedField } from './WordReveal'
import './LeadForm.css'
import './CrmForm.css'

// A separate document per route keeps Bitrix's form registry, scripts and CSS
// scoped to one embed. Only the fixed IDs and signatures enter the HTML.
function formDocument(form: FormId) {
  const [id, code, signature] = forms[form]
  return `<!doctype html><html lang="ru"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
      body { margin: 0; display: flow-root; }
      .b24-form .b24-form-control-container .b24-form-control {
        border-bottom: 1px solid #cdd0d6; border-radius: 0;
      }
      .b24-form .b24-form-control-container .b24-form-control:focus { border-color: #1813f1; }
      .b24-form .b24-form-control-label, .b24-form .b24-form-field-agreement .b24-form-control-desc {
        color: #484c55; opacity: 1;
      }
      .b24-form .b24-form-btn-container .b24-form-btn {
        border-radius: 50px; background: #111311; white-space: normal; overflow-wrap: anywhere;
      }
      .b24-form .b24-form-btn-container .b24-form-btn:hover { background: #1813f1; }
    </style></head><body>
    <script>
      window.addEventListener('b24:form:init', function(event) {
        const topic = window.frameElement.dataset.topic
        if (topic) event.detail.object.setValues({ DEAL_UF_CRM_61EF91F4C72CD: topic })
      })
    </script>
    <script data-b24-form="inline/${id}/${code}" data-b24-form-telemetry-sign="v1:${id}:site.${signature}" data-skip-moving="true">
      const loader = document.createElement('script')
      loader.async = true
      loader.src = 'https://cdn-ru.bitrix24.ru/b11606530/crm/form/loader_${id}.js?' + Math.floor(Date.now()/180000)
      loader.onerror = () => document.body.setAttribute('data-failed','')
      document.head.appendChild(loader)
    </script></body></html>`
}

function Widget({ form, topic }: { form: FormId; topic?: string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const { content } = useSiteSnapshot()
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const target = frame.current!
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      near.disconnect()
      setStatus('loading')
      target.srcdoc = formDocument(form)
    }, { rootMargin: '700px' })
    near.observe(target)
    return () => near.disconnect()
  }, [form, attempt])

  useEffect(() => {
    if (status !== 'loading') return
    const timeout = window.setTimeout(() => setStatus('failed'), 25000)
    return () => clearTimeout(timeout)
  }, [status])

  const observer = useRef<ResizeObserver | null>(null)
  useEffect(() => () => observer.current?.disconnect(), [])
  function measure() {
    const iframe = frame.current
    const doc = iframe?.contentDocument
    if (!iframe || !doc?.body || doc.URL === 'about:blank') return
    observer.current?.disconnect()
    const resize = () => {
      if (doc.body.hasAttribute('data-failed')) { setStatus('failed'); return }
      if (!doc.querySelector('.b24-form-control, .b24-form-state')) return
      const input = doc.querySelector<HTMLInputElement>('.b24-form-field-string input.b24-form-control')
      if (form === 'excursions' && input && !input.list) {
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

  return <div className="crm-widget" data-status={status}>
    {status === 'failed' ? <div role="alert">
      <p>Не удалось загрузить форму. Попробуйте ещё раз или позвоните нам.</p>
      <button type="button" onClick={() => {
        observer.current?.disconnect()
        setStatus('idle')
        setAttempt(n => n + 1)
      }}>Загрузить ещё раз</button>
    </div> : status !== 'ready' && <p role="status">Загружаем форму…</p>}
    <iframe key={attempt} ref={frame} data-topic={topic} onLoad={measure}
      title={form === 'excursions' ? 'Предварительная запись на экскурсию' : 'Заявка на проект'} />
  </div>
}

export function CrmForm({ form, topic }: { form: FormId; topic?: string }) {
  const inline = useInlineEditing()
  const { t, editing } = useContent()
  const preview = editing || inline.active || inline.preview || new URLSearchParams(location.search).get('cms-preview') === 'draft'
  const booking = form === 'excursions'
  return <section className="callback callback--split crm" id="lead-form" data-form={forms[form][0]}>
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
      {preview ? <div className="crm-widget">
        <p>CRM-форма Битрикс24 №{forms[form][0]}</p>
        {topic && <p>{topic}</p>}
        <p>Форма доступна на сайте. В режиме редактирования и предпросмотра отправка отключена.</p>
      </div> : <Widget key={form} form={form} topic={topic} />}
    </div>
  </section>
}

