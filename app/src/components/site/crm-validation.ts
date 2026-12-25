import { contactNumber, phoneDraft, validEmail } from '@/lib/contact-validation'

const contacts = '.b24-form-content input.b24-form-control:is([type=tel], [type=email])'
const phoneHint = 'Проверьте номер. Например, +7 (912) 345-67-89'
const emailHint = 'Проверьте почту. Например, name@example.ru'

type Field = {
  type: string
  normalizers?: Array<(value: string) => string>
  filters?: Array<(value: string) => string>
  validators?: Array<(value: string) => boolean>
}

function configureField(field: Field) {
  if (!Array.isArray(field.validators)) return
  if (field.type === 'phone') {
    field.validators.push(value => !value || !!contactNumber(value, true))
  }
  if (field.type !== 'email') return

  // The legacy email rules silently change a+b to ab and collapse double dots.
  // Preserve other field-specific rules, including length and required flags.
  const alias = 'a+b@example.ru'
  for (const list of [field.normalizers, field.filters]) {
    if (!Array.isArray(list)) continue
    const index = list.findIndex(fn => fn(alias) === 'ab@example.ru')
    if (index >= 0) list.splice(index, 1)
  }
  const index = field.validators.findIndex(fn => fn('ab@example.ru') && !fn(alias) && fn('a..b@example.ru'))
  if (index >= 0) field.validators.splice(index, 1)
  field.validators.push(value => !value || validEmail(value))
}

// Delegate to the frame document so rebuilt and repeated Bitrix fields work too.
export function installCrmValidation(doc: Document) {
  const win = doc.defaultView
  if (!win) return
  win.addEventListener('b24:form:init', event => {
    const form = (event as CustomEvent).detail.object
    for (const field of Object.values<Field>(form.getFields?.() ?? {})) configureField(field)
  })

  function contact(event: Event) {
    const input = event.target as HTMLInputElement | null
    return input?.matches?.(contacts) ? input : null
  }
  function check(input: HTMLInputElement) {
    const phone = input.type === 'tel'
    const value = input.value
    const valid = !input.dataset.rejectedPhone && (!value || (phone ? !!contactNumber(value, true) : validEmail(value)))
    const container = input.parentElement!
    let hint = container.querySelector<HTMLElement>('.r59-contact-error')
    if (valid) {
      if (hint) {
        hint.remove()
        input.removeAttribute('aria-errormessage')
        input.removeAttribute('aria-invalid')
      }
      return true
    }
    if (!hint) {
      hint = doc.createElement('span')
      hint.className = 'r59-contact-error'
      hint.id = input.id + '-format'
      hint.setAttribute('role', 'alert')
      hint.textContent = phone ? phoneHint : emailHint
      container.append(hint)
    }
    input.setAttribute('aria-invalid', 'true')
    input.setAttribute('aria-errormessage', hint.id)
    return false
  }

  doc.addEventListener('beforeinput', event => {
    const input = contact(event)
    if (input?.type !== 'tel' || event.inputType !== 'insertText' || event.data?.length !== 1) return
    const next = input.value.slice(0, input.selectionStart!) + event.data + input.value.slice(input.selectionEnd!)
    if (phoneDraft(next, true) === null) event.preventDefault()
  }, true)
  doc.addEventListener('input', event => {
    const input = contact(event)
    if (!input) return
    if (input.type === 'tel') {
      // Convert 8 and national numbers before the CRM guesses a foreign code.
      const number = phoneDraft(input.value, true)
      if (number === null) {
        input.value = ''
        input.dataset.rejectedPhone = 'true'
      } else {
        delete input.dataset.rejectedPhone
        if (!input.value.startsWith('+')) input.value = number
      }
    }
    if (input.dataset.rejectedPhone || input.hasAttribute('aria-errormessage')) check(input)
  }, true)
  doc.addEventListener('blur', event => {
    const input = contact(event)
    if (input) check(input)
  }, true)
  doc.addEventListener('submit', event => {
    const form = event.target as HTMLFormElement
    const invalid = Array.from(form.querySelectorAll<HTMLInputElement>(contacts))
      .filter(input => !input.disabled && input.getClientRects().length && !check(input))
    if (!invalid.length) return
    event.preventDefault()
    event.stopImmediatePropagation()
    invalid[0].focus()
  }, true)
}
