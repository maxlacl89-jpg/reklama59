import { isReducedMotion } from '@/lib/motion'
import { lazy, Suspense, useImperativeHandle, useRef, useState, type CSSProperties, type FormEvent, type ReactElement, type Ref } from 'react'
import { formPreviewFrame } from '@/lib/form-preview'
import * as Dialog from '@radix-ui/react-dialog'
import * as Select from '@radix-ui/react-select'
import { ArrowUpRight, Check, ChevronDown, Phone, X } from 'lucide-react'
import { useContent } from '@/lib/content'
import { cms, useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { TextPlacement, textStyle, typeKey } from '@/lib/typography'
import { callbackNumber, callSlots, displayPhone, editCallbackPhone, orderLimit, type CallSlot } from '@/lib/callback'
import { contentField, textField, useInlineEditing } from './InlineField'
import { AnimatedField } from './WordReveal'
import { contactTopics, topicKey } from '@/lib/contact-topics'
import { careerVacancies } from '@/lib/vacancies'
import TopicEditor from './TopicEditor'
import { FormDisclosure } from './FormDisclosure'
import { ConsentField } from './Privacy'
import './LeadForm.css'

const FormConcept = lazy(() => import('./FormConcept'))

function focusInView(node: HTMLElement | null) {
  if (!node) return
  node.focus({ preventScroll: true })
  // Wait until the error text or confirmation has taken up its final space.
  requestAnimationFrame(() => {
    if (!node.isConnected) return
    const rect = node.getBoundingClientRect()
    const height = window.visualViewport?.height ?? window.innerHeight
    if (rect.top < 90 || rect.bottom > height - 60) {
      node.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  })
}

export function CallbackDialog({ children }: { children: ReactElement }) {
  const panel = useRef<HTMLDivElement>(null)
  return <Dialog.Root>
    <Dialog.Trigger asChild>{children}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="callback-overlay" data-lenis-prevent>
        <Dialog.Content className="callback-modal" ref={panel} tabIndex={-1}
          onOpenAutoFocus={event => {
            event.preventDefault()
            const node = panel.current
            const phone = node?.querySelector<HTMLInputElement>('input[type="tel"]')
            // Avoid bringing up the virtual keyboard over the form on small screens.
            const target = window.matchMedia('(pointer: fine) and (min-width: 761px)').matches ? phone : node
            target?.focus({ preventScroll: true })
          }}>
          <Dialog.Close className="callback-close" aria-label="Закрыть"><X size={21} /></Dialog.Close>
          <LeadForm modal />
        </Dialog.Content>
      </Dialog.Overlay>
    </Dialog.Portal>
  </Dialog.Root>
}

function ProjectTopics({ disabled }: { disabled: boolean }) {
  const field = useSiteValue()
  const { active } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const topics = contactTopics(content).filter(id => active || field(topicKey(id)).trim())
  if (!topics.length && !active) return null
  return <fieldset className="contacts-topics" disabled={disabled} data-no-text-link>
    <legend><AnimatedField fieldKey="site.contacts.interest" delay={140} /></legend>
    {!!topics.length && <div>
      {topics.map((topic, index) => {
        const key = topicKey(topic)
        const value = field(key).trim()
        return <label key={topic} style={{ animationDelay: 170 + Math.min(index, 9) * 36 + 'ms' }}>
          {!active && <input type="checkbox" name="topic" value={value} />}
          <span>{textField(key)}</span>
        </label>
      })}
    </div>}
    {active && <TopicEditor ids={topics} />}
  </fieldset>
}

export type LeadFormHandle = { apply: (title: string) => void }
export type CareerFormHandle = LeadFormHandle

function choiceTitle(title: string) {
  return title.trim().replace(/\s+/g, ' ')
}

function LeadChoice({ titles, value, onChange, disabled, career }: {
  career: boolean
  titles: string[]; value: string; onChange: (title: string) => void; disabled: boolean
}) {
  const field = useSiteValue()
  const trigger = useRef<HTMLButtonElement>(null)
  return <div className="callback-field callback-vacancy">
    <label id="lead-choice-label" htmlFor="lead-choice">{textField(career ? 'site.career.vacancy' : 'site.advertising.product')}</label>
    <div className="callback-vacancy-row">
      <Select.Root name={career ? 'vacancy' : 'construction'} value={value} onValueChange={onChange} disabled={disabled}>
        <Select.Trigger id="lead-choice" ref={trigger} aria-labelledby="lead-choice-label" className="callback-vacancy-trigger">
          <Select.Value placeholder={field(career ? 'site.career.chooseVacancy' : 'site.advertising.choose')} />
          <Select.Icon asChild><ChevronDown size={20} aria-hidden /></Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content className="callback-vacancy-menu" position="popper" sideOffset={6} collisionPadding={12}>
            <Select.Viewport data-lenis-prevent>
              {titles.map(title => (
                <Select.Item key={title} value={title} className="callback-vacancy-option">
                  <Select.ItemText>{title}</Select.ItemText>
                  <Select.ItemIndicator><Check size={18} aria-hidden /></Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      {value && <button type="button" className="callback-vacancy-clear" aria-label={field(career ? 'site.career.clearVacancy' : 'site.advertising.clear')}
        disabled={disabled} onClick={() => { onChange(''); trigger.current?.focus({ preventScroll: true }) }}>
        <X size={17} aria-hidden />
      </button>}
    </div>
  </div>
}

export function LeadForm({ modal = false, project = false, careerRef, order, construction }: {
  construction?: { ref: Ref<LeadFormHandle>; titles: string[] }
  order?: { message: string; invalid: boolean; onSuccess: () => void; onPending: (busy: boolean) => void }
  modal?: boolean; project?: boolean; careerRef?: Ref<CareerFormHandle>
}) {
  const lead = order ? 'metal-lead' : 'lead'
  const layout = order ? 'callback callback--order' : modal ? 'callback callback--modal' : project ? 'callback' : 'callback callback--split'
  const career = Boolean(careerRef)
  const [selectedChoice, setChoice] = useState('')
  const inline = useInlineEditing()
  const field = useSiteValue()
  const { t, editing, content: site } = useContent()
  const { content, hhJobs } = useSiteSnapshot()
  const titles = career ? careerVacancies(content, site.career.items, hhJobs)
    .filter(item => item.visible).map(item => item.title) : construction?.titles ?? []
  const choices = [...new Set(titles.map(choiceTitle).filter(Boolean))]
  const choice = choices.includes(selectedChoice) ? selectedChoice : ''
  const subject = choice && (career ? 'Вакансия: ' : 'Вид конструкции: ') + choice
  const messageLimit = order ? orderLimit : 600
  const commentLimit = order || subject ? Math.min(600, Math.max(0, messageLimit - 1 - (order?.message ?? subject).length)) : 600
  const [phone, setPhone] = useState('')
  const [slot, setSlot] = useState<CallSlot>('any')
  const [attempted, setAttempted] = useState(false)
  const [consent, setConsent] = useState(false)
  const [tooLong, setTooLong] = useState(false)
  const [status, setStatus] = useState<'idle' | 'pending' | 'error' | 'success'>('idle')
  const phoneRef = useRef<HTMLInputElement>(null)
  const consentRef = useRef<HTMLInputElement>(null)
  const normalized = callbackNumber(phone)
  const pending = status === 'pending'
  const invalid = attempted && !normalized
  const needsConsent = attempted && !consent
  const preview = inline.preview || new URLSearchParams(location.search).get('cms-preview') === 'draft'
  const title = <h2 className="callback-title"><AnimatedField fieldKey="form.heading" fallback={t('form.heading')} heading /></h2>
  const note = <p className="callback-note">
    <AnimatedField fieldKey={career ? 'site.career.callbackNote' : 'form.note'} fallback={career ? undefined : t('form.note')} delay={110} />
  </p>

  function resetRequest() {
    setPhone(''); setConsent(false); setAttempted(false); setSlot('any'); setStatus('idle')
    setTooLong(false); setChoice('')
  }

  useImperativeHandle(careerRef ?? construction?.ref, () => ({
    apply(title) {
      if (editing || inline.active || pending) return
      if (status === 'success') resetRequest()
      setChoice(choiceTitle(title))
      setTooLong(false)
      requestAnimationFrame(() => {
        const phone = phoneRef.current
        if (!phone?.form) return
        const fold = phone.closest<HTMLDetailsElement>('details')
        if (fold) fold.open = true
        const desktop = matchMedia('(min-width: 761px) and (pointer: fine)').matches
        const target = desktop ? phone : phone.form
        target.focus({ preventScroll: true })
        phone.form.scrollIntoView({
          block: 'start',
          behavior: isReducedMotion() ? 'instant' : 'smooth',
        })
      })
    },
  }))

  function placeholderProps(key: string) {
    const format = textStyle(content[typeKey(key)])
    return {
      placeholder: field(key),
      style: format ? {
        '--hint-font': format.fontFamily, '--hint-weight': format.fontWeight,
        '--hint-style': format.fontStyle, '--hint-size': format.fontSize, '--hint-color': format.color,
        '--hint-tracking': format.letterSpacing, '--hint-leading': format.lineHeight, '--hint-align': format.textAlign,
      } as CSSProperties : undefined,
      onClick: inline.active ? () => inline.choose(key) : undefined,
      readOnly: inline.active || pending,
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (editing || inline.active || preview || pending || order?.invalid) return
    setAttempted(true)
    if (!normalized || !consent) {
      const first = !normalized ? phoneRef : consentRef
      focusInView(first.current)
      return
    }
    const form = new FormData(event.currentTarget)
    const services = form.getAll('topic').join(', ')
    const comment = String(form.get('message') ?? '').trim()
    const message = [order?.message, subject, services && 'Услуги: ' + services, comment].filter(Boolean).join('\n')
    if (message.length > messageLimit || comment.length > commentLimit) {
      setTooLong(true)
      const extra = event.currentTarget.querySelector('details')
      if (extra) extra.open = true
      focusInView(event.currentTarget.querySelector('textarea'))
      return
    }
    order?.onPending(true)
    setStatus('pending')
    try {
      if (!cms) throw new Error()
      const { data, error } = await cms.rpc('request_callback', {
        phone_number: normalized,
        caller_name: String(form.get('name') ?? '').trim(),
        preferred_slot: slot,
        comment_text: message,
        source_page: order ? location.pathname.replace(/\/$/, '') : location.pathname,
        consent,
      }).abortSignal(AbortSignal.timeout(15000))
      setStatus(!error && data === true ? 'success' : 'error')
      if (!error && data === true) order?.onSuccess()
    } catch { setStatus('error') }
    finally { order?.onPending(false) }
  }

  const selection = choices.length > 0 && <LeadChoice career={career} titles={choices} value={choice}
    disabled={pending || inline.active || editing}
    onChange={title => { setChoice(title); setTooLong(false) }} />
  if (formPreviewFrame) return <>
    {modal && <>
      <Dialog.Title className="sr-only">Заказать звонок</Dialog.Title>
      <Dialog.Description className="sr-only">Предпросмотр без отправки данных</Dialog.Description>
    </>}
    <Suspense fallback={null}>
      <FormConcept career={career} construction={!!construction} modal={modal} order={!!order}
        choice={selection} topics={project && <ProjectTopics disabled={false} />} phoneRef={phoneRef} commentLimit={commentLimit} />
    </Suspense>
  </>

  const body = <section className={layout}>
    <div className="callback-panel">
      {!project && !order && <div className="callback-intro">
        <div>
          {modal ? <Dialog.Title asChild>{title}</Dialog.Title> : title}
          {modal ? <Dialog.Description asChild>{note}</Dialog.Description> : note}
        </div>
        <TextPlacement.Provider value="lead">
          <div className="callback-contact">
            <span className="callback-direct">{textField('site.form.direct')}</span>
            <a href={'tel:' + t('contacts.phone').replace(/[^+\d]/g, '')}>
              <Phone aria-hidden size={21} strokeWidth={1.8} />{contentField('contacts.phone', t('contacts.phone'))}
            </a>
            <span>{contentField('contacts.hours', t('contacts.hours'))}</span>
          </div>
        </TextPlacement.Provider>
      </div>}
      {status === 'success' ? (
        <div className="callback-success" role="status" tabIndex={-1} ref={focusInView}>
          <Check size={52} aria-hidden />
          <h3>{textField('site.form.success')}</h3>
          <p>{textField('site.form.followUp')} <strong>{displayPhone(normalized)}</strong></p>
          <p>{slot === 'any' ? t('contacts.hours') : callSlots[slot] + ' ч · ' + field('site.form.timezone')}</p>
          <button type="button" onClick={() => {
            resetRequest()
            requestAnimationFrame(() => focusInView(phoneRef.current))
          }}>{textField('site.form.again')}</button>
        </div>
      ) : (
        <form className="editorial-inquiry__form callback-form" onSubmit={submit} noValidate aria-busy={pending}
          tabIndex={career || construction ? -1 : undefined} aria-describedby={choice ? 'lead-choice' : undefined}
          onChange={tooLong ? () => setTooLong(false) : undefined}>
          {project && <ProjectTopics disabled={pending} />}
          {selection}
          <div className="callback-field">
            <label htmlFor={lead + '-phone'}>{textField('form.phone')} <span aria-hidden="true">*</span></label>
            <input id={lead + '-phone'} ref={phoneRef} type="tel" inputMode="tel" name="tel" autoComplete="tel"
              {...placeholderProps('form.phonePlaceholder')} required
              value={phone} onChange={event => setPhone(editCallbackPhone(event, phone))}
              onBlur={() => { if (normalized) setPhone(displayPhone(normalized)) }}
              aria-invalid={invalid} aria-describedby={invalid ? lead + '-phone-error' : choice ? 'lead-choice' : undefined} />
            {invalid && <p className="callback-error" id={lead + '-phone-error'} role="alert">{textField('form.phoneError')}</p>}
          </div>
          <div className="callback-field">
            <label htmlFor={lead + '-name'}>{textField('form.name')} <small>{textField('site.form.optional')}</small></label>
            <input id={lead + '-name'} type="text" name="name" autoComplete="name" maxLength={80}
              {...placeholderProps('form.namePlaceholder')} />
          </div>
          {project && <div className="callback-field contacts-message">
            <label htmlFor="lead-message">{textField('site.contacts.message')}</label>
            <textarea id="lead-message" name="message" rows={2} maxLength={600}
              aria-invalid={tooLong} aria-describedby={tooLong ? 'lead-message-error' : undefined}
              {...placeholderProps('site.form.messagePlaceholder')} />
            {tooLong && <p className="callback-error" id="lead-message-error" role="alert">{textField('site.contacts.tooLong')}</p>}
          </div>}
          <fieldset disabled={pending} className="callback-time">
            <legend>{textField('site.form.when')} <small>{textField('site.form.timezone')}</small></legend>
            <div className="callback-options">
              {(Object.keys(callSlots) as CallSlot[]).map(id => (
                <label key={id}>
                  <input type="radio" name="slot" value={id} checked={slot === id} onChange={() => setSlot(id)} />
                  <span>{id === 'any' ? textField('site.form.any') : callSlots[id]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {!project && <details className="callback-extra">
            <summary><ChevronDown size={16} aria-hidden />{textField('site.form.message')}</summary>
            <textarea name="message" rows={2} maxLength={commentLimit} aria-label={field('site.form.message')}
              aria-invalid={tooLong} aria-describedby={tooLong ? lead + '-message-error' : undefined}
              {...placeholderProps(choice && career ? 'site.career.commentPlaceholder' : career ? 'site.career.messagePlaceholder' : 'site.form.messagePlaceholder')} />
            {order && commentLimit < 600 && <p className="callback-hint">Для комментария доступно символов — {commentLimit}</p>}
            {tooLong && <p className="callback-error" id={lead + '-message-error'} role="alert">{order || construction ? 'Сократите комментарий, чтобы отправить заявку.' : textField('site.career.tooLong')}</p>}
          </details>}
          <div>
            <ConsentField className="callback-consent" ref={consentRef} checked={consent} disabled={pending}
              onChange={event => setConsent(event.target.checked)} aria-invalid={needsConsent}
              aria-describedby={needsConsent ? lead + '-consent-error' : undefined}>
              {textField('site.form.consent')}
            </ConsentField>
            {needsConsent && <p className="callback-error" id={lead + '-consent-error'} role="alert">{textField('site.form.consentError')}</p>}
          </div>
          <button className="callback-send" type="submit" disabled={pending || editing || preview || order?.invalid}>
            {pending ? textField('site.form.sending') : order ? 'Отправить заявку' : textField('form.submit')} <ArrowUpRight size={21} aria-hidden />
          </button>
          {preview && <p className="callback-hint">В предпросмотре заявки не отправляются.</p>}
          {status === 'error' && <p role="alert" className="callback-error" tabIndex={-1} ref={focusInView}>
            {textField('site.form.failure')}{' '}
            <a href={'mailto:' + encodeURIComponent(t('contacts.email')).replace(/%40/g, '@')}>{t('contacts.email')}</a>
          </p>}
        </form>
      )}
    </div>
  </section>
  // The project enquiry stays visible next to the map on the Contacts page.
  if (modal || project) return body
  const kind = order ? 'order' : career ? 'career' : construction ? 'construction' : 'call'
  return <FormDisclosure kind={kind}>{body}</FormDisclosure>
}
