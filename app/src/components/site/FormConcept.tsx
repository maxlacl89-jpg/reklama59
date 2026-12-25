import { useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { ArrowUpRight, Asterisk, Check, ChevronDown, Phone, Plus, X } from 'lucide-react'
import { callbackNumber, callSlots, displayPhone, editCallbackPhone } from '@/lib/callback'
import { useContent } from '@/lib/content'
import { useSiteValue } from '@/lib/site-fields'
import { useFormDesign } from '@/lib/form-preview'
import { ConsentField } from './Privacy'
import './FormConcept.css'

type Props = {
  career?: boolean
  construction?: boolean
  topics?: ReactNode
  order?: boolean
  modal?: boolean
  booking?: boolean
  crm?: ReactNode
  choice?: ReactNode
  phoneRef?: RefObject<HTMLInputElement | null>
  commentLimit?: number
}

function Voice() {
  return <svg className="concept-voice" viewBox="0 0 124 54" fill="none" stroke="currentColor"
    strokeWidth="3.3" strokeLinecap="round" aria-hidden>
    {[2,4,8,14,24,34,21,13,22,39,48,30,14,7,5,9,15,23,29,17,11,6,3,2].map((h,i) =>
      <line key={i} x1={3+5.1*i} x2={3+5.1*i} y1={27-h/2} y2={27+h/2} style={{animationDelay:-i*.12+'s'}} />)}
  </svg>
}

function Time({ talk }: { talk: boolean }) {
  const [slot, setSlot] = useState('any')
  const labels = Object.entries(callSlots).map(([id,label]) => ({ id, label: !talk ? label :
    id === 'any' ? 'в рабочее время' : 'с ' + label.replace('–',' до ') }))
  return <label className="concept-field concept-time">
    <span>{talk ? 'Позвоните' : 'Время звонка по Перми'}</span>
    <span className="concept-select">
      <span aria-hidden>{labels.find(item => item.id === slot)?.label}</span>
      <select aria-label="Время звонка по Перми" value={slot} onChange={event => setSlot(event.target.value)}>
        {labels.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      <ChevronDown aria-hidden />
    </span>
    {talk && <small>по Перми</small>}
  </label>
}

// A local rehearsal only. No submit handler or callback from the live site is accepted here.
function TryFields({ choice, topics, order, phoneRef, commentLimit, talk }: Props & { talk: boolean }) {
  const field = useSiteValue()
  const [invalid, setInvalid] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [done, setDone] = useState(false)
  const [more, setMore] = useState(false)
  const [phone, setPhone] = useState('')
  const number = callbackNumber(phone)
  function tryForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (number && agreed) {
      setDone(true)
      return
    }
    setInvalid(true)
    event.currentTarget.querySelector<HTMLInputElement>(number ? '.concept-agree input' : 'input[type=tel]')?.focus()
  }

  return <>
    <form className="concept-form" autoComplete="off" noValidate onSubmit={tryForm} tabIndex={-1}
      data-choice={!!choice} hidden={done}>
      {topics}
      {choice}
      <label className="concept-field concept-phone">
        <span>{talk ? 'Мой номер' : 'Ваш телефон'}</span>
        <input ref={phoneRef} type="tel" id={order ? 'metal-lead-phone' : 'lead-phone'} inputMode="tel"
          placeholder="+7 (___) ___-__-__" required aria-invalid={invalid && !number}
          value={phone} onChange={e => setPhone(editCallbackPhone(e, phone))}
          onBlur={() => { if (number) setPhone(displayPhone(number)) }} />
      </label>
      <Time talk={talk} />
      <div className="concept-lower">
        <ConsentField className="concept-agree" checked={agreed} aria-invalid={invalid && !agreed}
          onChange={e => setAgreed(e.target.checked)}>{field('site.form.consent')}</ConsentField>
        <button className="concept-more" type="button" aria-expanded={more} onClick={() => setMore(!more)}>
          {!talk && choice ? 'Время звонка и детали' : 'Имя и комментарий'}<Plus size={18} aria-hidden />
        </button>
      </div>
      <div className="concept-notes" hidden={!more}>
        <label className="concept-field"><span>Имя</span><input type="text" maxLength={80} placeholder="Как к вам обращаться?" /></label>
        <label className="concept-field"><span>Комментарий</span><textarea rows={1} maxLength={commentLimit}
          placeholder={order ? 'Пожелания к заказу' : 'Что хотите уточнить?'} /></label>
      </div>
      {invalid && (!number || !agreed) && <p role="alert">{field(!number ? 'form.phoneError' : 'site.form.consentError')}</p>}
      <button className="concept-go" type="submit">{order ? 'Отправить заявку' : 'Перезвоните мне'}<ArrowUpRight aria-hidden /></button>
    </form>
    {done && <div className="concept-done" role="status">
      <Check aria-hidden /><strong>Спасибо за заявку!</strong>
      <p>Это предпросмотр. Данные не отправлены.</p>
      <button type="button" onClick={() => { setDone(false); setInvalid(false) }}>Вернуться к форме</button>
    </div>}
  </>
}

export default function FormConcept(props: Props) {
  const { career, construction, topics, order, modal, booking, crm } = props
  const { t } = useContent()
  const design = useFormDesign()
  const talk = design === 'talk'
  const fold = design === 'fold' && !modal
  const [opened, setOpened] = useState(false)
  const [loadCrm, setLoadCrm] = useState(!fold)
  const heading = career ? 'Обсудим вакансию' : booking ? 'Бизнес-экскурсия' : construction ? 'Рассчитаем стоимость'
    : order ? 'Оформить заявку' : crm || topics ? 'Обсудить проект' : 'Созвонимся'
  const action = booking ? 'Записаться' : crm || order ? 'Оставить заявку' : 'Заказать звонок'
  const contact = <a href={'tel:' + t('contacts.phone').replace(/[^+0-9]/g, '')}><Phone size={18} aria-hidden />{t('contacts.phone')}</a>
  const showTitle = !topics && !order
  const title = <h2 className="concept-title">
    {talk && <Asterisk aria-hidden />}{talk && !crm && !career && !construction ? 'Обратный звонок' : heading}
    {!talk && !crm && <span>?</span>}
  </h2>
  return <section className="concept" data-concept={design} data-embedded={!!topics || !!order} data-modal={modal}
      id={topics || order || modal ? undefined : 'lead-form'}>
    <details className="concept-fold" open={!fold || opened}
      onToggle={event => {
        if (crm && event.currentTarget.open) setLoadCrm(true)
        if (fold) setOpened(event.currentTarget.open)
      }}>
      <summary hidden={!fold}>
        <svg viewBox="0 0 320 210" preserveAspectRatio="xMidYMid slice" aria-hidden>
          {Array.from({ length: 34 }, (_,i) => <path key={i} d={'M -35 '+(120+i*4)+' C '+(195+i*1.7)+' '+(232+i*4)+' '+(62+i*2.7)+' '+(-57+i*2.5)+' 374 '+(-80+i*3)} fill="none" stroke="currentColor" strokeWidth=".85" />)}
        </svg>
        <strong>{order ? 'Всё выбрали?' : booking ? 'На экскурсию?' : topics ? 'Есть задача?' : 'Есть вопросы?'}</strong>
        <span>{action}<ArrowUpRight aria-hidden /></span>
      </summary>
      <div className="concept-surface">
        {showTitle && <div className="concept-heading">
          {title}
          {!fold && (talk ? contact : <Voice />)}
        </div>}
        {fold && <button className="concept-hide" type="button" onClick={() => setOpened(false)} aria-label="Свернуть форму">
          <X size={19} aria-hidden />
        </button>}
        {crm ? loadCrm && crm : <TryFields {...props} talk={talk} />}
        {!talk && showTitle && <div className="concept-direct">{contact}<span>{t('contacts.hours')} по Перми</span></div>}
      </div>
    </details>
  </section>
}
