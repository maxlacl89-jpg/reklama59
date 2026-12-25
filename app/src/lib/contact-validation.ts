import { isValidPhoneNumber, validatePhoneNumberLength } from 'libphonenumber-js/min'

// Keep incomplete edits, but never silently submit a truncated paste.
export function phoneDraft(value: string, international = false): string | null {
  const raw = value.trim().replace(/[\s()–-]/g, '')
  if (!raw) return ''
  if (!/^\+?\d*$/.test(raw)) return null
  const number = raw.startsWith('+') ? raw : '+7' + raw.replace(/^[78]/, '')
  if (number.startsWith('+7')) return number.length <= 12 ? number : null
  if (number === '+') return number
  if (!international || number.length > 16 || validatePhoneNumberLength(number) === 'TOO_LONG') return null
  return number
}

export function contactNumber(value: string, international = false) {
  const number = phoneDraft(value, international)
  if (!number || /[()]/.test(value.replace(/\(\d{2,5}\)/g, ''))) return ''
  if (number.startsWith('+7') && (number.length !== 12 || /^\+7(\d)\1{9}$/.test(number))) return ''
  return isValidPhoneNumber(number) ? number : ''
}

export function validEmail(value: string) {
  if (value.length > 254 || value.includes('..')) return false
  const [user, domain, extra] = value.split('@')
  if (extra !== undefined || !user || user.length > 64 || !domain) return false
  if (user.startsWith('.') || user.endsWith('.') || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(user)) return false
  const labels = domain.split('.')
  return labels.length >= 2 && /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/i.test(labels.at(-1)!) &&
    labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
}
