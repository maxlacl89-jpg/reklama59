export const callSlots = {
  any: 'В любое время',
  '09-12': '9–12',
  '12-15': '12–15',
  '15-18': '15–18',
}
export type CallSlot = keyof typeof callSlots

// Accept the national number, trunk prefix 8 and international prefix +7.
export function callbackNumber(value: string) {
  const raw = value.trim().replace(/[\s()–-]/g, '')
  const match = /^(?:\+7|[78])?(\d{10})$/.exec(raw)
  return match && !/^(\d)\1{9}$/.test(match[1]) ? '+7' + match[1] : ''
}

export function displayPhone(value: string) {
  return value.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, '+7 ($1) $2-$3-$4')
}
