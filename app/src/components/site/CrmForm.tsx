import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { formPreviewFrame, useFormDesign } from '@/lib/form-preview'
import { Phone } from 'lucide-react'
import { tourList } from '@/lib/tours'
import { crmEmbed, type CrmCode } from '@/data/crm-forms'
import { crmTransport } from './crm-transport'
import { installCrmValidation } from './crm-validation'
import { useContent } from '@/lib/content'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { contentField, textField, useInlineEditing } from './InlineField'
import { AnimatedField } from './WordReveal'
import { FormDisclosure } from './FormDisclosure'
import { PrivacyReader, privacyUrl } from './Privacy'
import manrope from '@/fonts/Manrope.ttf'
import widgetStyles from './CrmWidget.css?inline'
import './LeadForm.css'
import './CrmForm.css'

const FormConcept = lazy(() => import('./FormConcept'))

const topicLabel = /^(?:какая экскурсия|экскурсия|название экскурсии|тема экскурсии|выберите экскурсию)[\s?*]*$/i

// The iframe has its own document. Vite resolves the same local font as the
// parent page, while the field values and submission stay with Bitrix.
function formDocument(form: CrmCode, privacyTitle: string, preview?: typeof import('./crm-preview'), topic?: string) {
  const topicSource = preview ? JSON.stringify(topic ?? '').replaceAll('<', '\\u003c') : 'window.frameElement.dataset.topic'
  const relay = !preview && 'R59_CRM_RELAY' in window && window.R59_CRM_RELAY === true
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
      ${preview && formPreviewFrame ? preview.demoStyles : ''}
    </style></head><body>
    <script>
      ${preview?.script ?? ''}
      ${relay ? crmTransport(form[0]) : ''}
      ${preview && formPreviewFrame ? preview.demoTheme : ''}

      // Bitrix can rebuild its agreement fields. Keep its confirmation UI intact
      // and add a separate action only for personal data, not mailing lists.
      const personal = /персональн|обработк[а-яё]* (?:моих |ваших |своих )?данн|ПДн|конфиденциальност|personal data|privacy policy/i
      function syncPrivacyLinks() {
        for (const field of document.querySelectorAll('.b24-form-field-agreement')) {
          const label = field.querySelector('label')
          const previous = field.querySelector('.r59-consent-policy')
          if (!label?.querySelector('input[type=checkbox]') || !personal.test(label.textContent.replace(/\\s+/g, ' '))) {
            previous?.remove()
            continue
          }
          if (previous) continue
          const link = document.createElement('a')
          link.href = '${privacyUrl}'
          link.className = 'r59-consent-policy'
          link.textContent = ${JSON.stringify(privacyTitle).replaceAll('<', '\\u003c')}
          link.setAttribute('aria-haspopup', 'dialog')
          link.addEventListener('click', event => {
            event.preventDefault()
            event.stopPropagation()
            parent.postMessage({ type: 'r59-crm-privacy' }, '*')
          })
          label.after(link)
        }
      }

      // Bitrix centres overlays within the full iframe, which can be much
      // taller than the visible area below the site's fixed header.
      let activeOverlay
      function syncOverlays() {
        const dialog = document.querySelector('[data-testid="crm-agreement-popup"]')?.closest('.b24-window-popup-wrapper')
        const loader = document.querySelector('.b24-form-loader')
        const overlay = dialog?.offsetHeight ? dialog : loader?.offsetHeight ? loader : null
        if (overlay === activeOverlay) return
        activeOverlay = overlay
        if (!overlay) return
        // The CRM title can be truncated mid-word. Keep the document itself intact.
        const title = overlay.querySelector('.b24-window-popup-title')
        if (title && /^согласие на получение рекламно-информационной расс/i.test(title.textContent.trim())) {
          title.textContent = 'Согласие на рассылку'
        }
        const frame = window.frameElement
        if (!frame) return
        const header = 84
        const box = frame.getBoundingClientRect()
        if (overlay === loader) {
          const top = Math.max(header, box.top)
          const bottom = Math.min(parent.innerHeight, box.bottom)
          if (bottom > top) loader.style.setProperty('--crm-loader-top', (top + bottom) / 2 - box.top + 'px')
          return
        }
        const available = parent.innerHeight - header
        dialog.style.setProperty('--crm-dialog-height', Math.max(180, available - 24) + 'px')
        const shift = box.top + box.height / 2 - (header + available / 2)
        if (Math.abs(shift) + dialog.offsetHeight / 2 > available / 2) {
          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
          parent.scrollBy({ top: shift, behavior: reduced ? 'instant' : 'smooth' })
        }
      }

      // Report as soon as the controls render, even when a dependent script or
      // image is holding up the iframe load event. Never post field values.
      let lastHeight = 0
      function measureForm() {
        const failed = document.body.hasAttribute('data-failed')
        if (failed && !lastHeight) {
          parent.postMessage({ type: 'r59-crm-size', failed: true }, '*')
          return
        }
        const controls = document.querySelectorAll('.b24-form-control, .b24-form-state, .b24-form-btn-container')
        if (!lastHeight && !Array.from(controls).some(node => node.getBoundingClientRect().height > 0)) return
        const height = Math.ceil(document.body.getBoundingClientRect().height)
        if (height <= 0 || lastHeight === height) return
        lastHeight = height
        parent.postMessage({ type: 'r59-crm-size', height }, '*')
      }
      new ResizeObserver(measureForm).observe(document.body)
      new MutationObserver(() => {
        syncPrivacyLinks()
        syncOverlays()
        measureForm()
      }).observe(document.body, {
        subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-failed', 'class']
      })
      window.addEventListener('load', measureForm)
      window.addEventListener('b24:form:send:success', () => {
        // Bitrix renders the confirmation after dispatching the event.
        requestAnimationFrame(() => {
          if (!document.querySelector('.b24-form-state-success')) return
          measureForm()
          parent.postMessage({ type: 'r59-crm-confirmed' }, '*')
        })
      })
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
    ${preview?.validationScript ?? ''}
    ${crmEmbed(form)}</body></html>`
}

type CrmProps = { form: CrmCode; topic?: string; booking?: boolean }

function Widget({ form, topic, booking, preview = false }: CrmProps & { preview?: boolean }) {
  const [id, code, signature] = form
  const frame = useRef<HTMLIFrameElement>(null)
  const design = useFormDesign()
  const field = useSiteValue()
  // A background CMS refresh must not replace the iframe while a visitor is typing.
  const [privacyTitle] = useState(() => field('site.shared.privacy') || 'Политика конфиденциальности')
  const [reading, setReading] = useState(false)
  const { content } = useSiteSnapshot()
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (formPreviewFrame && preview && status === 'ready') {
      frame.current?.contentWindow?.postMessage({ type: 'r59-design', dark: design === 'talk' }, '*')
    }
  }, [design, preview, status])
  const retry = useCallback(() => {
    setStatus('idle')
    setAttempt(n => n + 1)
  }, [])

  useEffect(() => {
    const target = frame.current!
    let active = true
    let ready = false
    let started = false
    let timeout: number | undefined
    function fail() {
      if (!active || ready) return
      clearTimeout(timeout)
      // Only remount a frame that has never been usable. Never retry submissions.
      if (attempt === 0) {
        active = false
        retry()
      } else setStatus('failed')
    }
    function receive(event: MessageEvent) {
      if (!active || !started || event.source !== target.contentWindow) return
      if (event.origin !== (preview ? 'null' : window.location.origin)) return
      if (event.data?.type === 'r59-crm-privacy' && ready) {
        setReading(true)
        return
      }
      if (event.data?.type === 'r59-crm-confirmed' && ready && !preview) {
        // After a long form collapses, the receipt can be behind the fixed header.
        const box = target.getBoundingClientRect()
        if (box.height && (box.top < 84 || box.bottom > window.innerHeight)) {
          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
          target.scrollIntoView({ block: 'center', behavior: reduced ? 'instant' : 'smooth' })
        }
        return
      }
      if (event.data?.type !== 'r59-crm-size') return
      const { failed, height } = event.data
      if (failed) { fail(); return }
      if (!Number.isFinite(height) || height <= 0 || height > 30000) return
      clearTimeout(timeout)
      target.style.height = height + 'px'
      if (!ready) {
        ready = true
        setStatus('ready')
      }
    }
    async function start() {
      if (!active || started) return
      started = true
      setStatus('loading')
      timeout = window.setTimeout(fail, attempt === 0 ? 12000 : 25000)
      try {
        const config = preview ? await import('./crm-preview') : undefined
        if (!active) return
        const html = formDocument([id, code, signature], privacyTitle, config, topic)
        if (preview) {
          target.srcdoc = html
        } else {
          // A live reCAPTCHA widget needs the page URL. In about:srcdoc it sees
          // only "about:" instead of the site's domain. Initialize the fresh
          // same-origin frame from this page, keeping previews sandboxed above.
          const doc = target.contentDocument
          if (!doc) return fail()
          doc.open()
          installCrmValidation(doc)
          doc.write(html)
          doc.close()
        }
      } catch { fail() }
    }
    window.addEventListener('message', receive)
    // A hidden or zero-height frame is an unreliable intersection target.
    const near = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        near.disconnect()
        void start()
      }
    }, { rootMargin: '1200px' })
    // The closed disclosure has no layout box. Wait for the first reveal, then retain
    // the same frame and any entered data across subsequent collapses.
    if ((preview || attempt || window.location.hash === '#lead-form') && !target.closest('details:not([open])')) void start()
    else near.observe(target.parentElement!)
    return () => {
      active = false
      clearTimeout(timeout)
      near.disconnect()
      window.removeEventListener('message', receive)
    }
  }, [id, code, signature, topic, preview, attempt, retry, privacyTitle])

  useEffect(() => {
    if (!booking || preview || status !== 'ready') return
    const doc = frame.current?.contentDocument
    if (!doc?.body) return
    const input = Array.from(doc.querySelectorAll<HTMLInputElement>('.b24-form-field-string input.b24-form-control'))
      .find(node => {
        const label = node.closest('.b24-form-field-string')?.querySelector('.b24-form-control-label')
        return topicLabel.test(label?.textContent?.trim() ?? '')
      })
    if (!input || input.list) return
    const list = doc.createElement('datalist')
    list.id = 'excursion-topics'
    for (const tour of tourList(content)) {
      if (!tour.visible) continue
      const option = doc.createElement('option')
      option.value = tour.title
      list.append(option)
    }
    doc.body.append(list)
    input.setAttribute('list', list.id)
    return () => { input.removeAttribute('list'); list.remove() }
  }, [booking, preview, status, content])

  return <div className="crm-widget" data-status={status} data-preview={preview || undefined}>
    {status === 'failed' ? <div role="alert">
      <p>{preview ? 'Не удалось загрузить форму №' + id + '. Проверьте код и доступность формы в Битрикс24.'
        : 'Не удалось загрузить форму. Попробуйте ещё раз или позвоните нам.'}</p>
      <button type="button" onClick={retry}>Загрузить ещё раз</button>
    </div> : status !== 'ready' && <p role="status">Загружаем форму…</p>}
    <iframe key={attempt} ref={frame} data-topic={topic} aria-hidden={status !== 'ready'}
      sandbox={preview ? 'allow-scripts' : undefined}
      tabIndex={status !== 'ready' ? -1 : undefined}
      title={preview ? 'Предпросмотр CRM-формы №' + id : booking ? 'Предварительная запись на экскурсию' : 'Заявка на проект'} />
    {reading && <PrivacyReader onClose={() => setReading(false)} />}
  </div>
}

export function CrmPreview({ form, topic }: CrmProps) {
  return <Widget key={form.join('/') + ':' + (topic ?? '')} form={form} topic={topic} preview />
}

export function CrmForm({ form, topic, booking }: CrmProps) {
  const inline = useInlineEditing()
  const { t, editing } = useContent()
  if (formPreviewFrame) return <Suspense fallback={null}>
    <FormConcept booking={booking} crm={<CrmPreview form={form} topic={topic} />} />
  </Suspense>
  const preview = inline.preview || new URLSearchParams(location.search).get('cms-preview') === 'draft'
  const publicForm = <a className="crm-public" href={location.pathname + '#lead-form'} target="_blank" rel="noopener noreferrer">
    Открыть форму на сайте ↗
  </a>
  const body = <section className="callback callback--split crm" data-form={form[0]}>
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
        <p>В режиме «Просмотр» можно проверить заполнение полей. Для отправки откройте опубликованную форму.</p>
        {publicForm}
        {inline.active && <button type="button" disabled={inline.busy} onClick={inline.openCrm}>Изменить код формы</button>}
      </div> : preview ? <div className="crm-draft">
        <div className="crm-draft-note">В черновике отправка отключена. {publicForm}</div>
        <CrmPreview form={form} topic={topic} />
      </div>
        : <Widget key={form.join('/') + ':' + (topic ?? '')} form={form} topic={topic} booking={booking} />}
    </div>
  </section>
  return <FormDisclosure kind={booking ? 'tour' : 'project'}>{body}</FormDisclosure>
}

