import type { ChangeEvent } from 'react'
import { contactNumber, phoneDraft } from './contact-validation'

// Matches the catalog-only constraint in 20261223000000_catalog_orders.sql.
export const orderLimit = 6000

export const callSlots = {
  any: 'В любое время',
  '09-12': '9–12',
  '12-15': '12–15',
  '15-18': '15–18',
}
export type CallSlot = keyof typeof callSlots

// Accept the national number, trunk prefix 8 and international prefix +7.
export function callbackNumber(value: string) {
  return contactNumber(value)
}

export function editCallbackPhone(event: ChangeEvent<HTMLInputElement>, previous: string) {
  const { value } = event.currentTarget
  if (phoneDraft(value) !== null) return value
  const input = event.nativeEvent as InputEvent
  return input.inputType === 'insertText' && input.data?.length === 1 ? previous : ''
}

export function displayPhone(value: string) {
  return value.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, '+7 ($1) $2-$3-$4')
}
