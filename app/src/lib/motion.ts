import { useSyncExternalStore } from 'react'

// Only an explicit choice on this site reduces motion. The system preference
// determines when to offer the control, not the initial animation state.
const key = 'r59-full-motion'
const media = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
const listeners = new Set<() => void>()
let full = true

function sync() {
  document.documentElement.toggleAttribute('data-reduced-motion', isReducedMotion())
  for (const listener of listeners) listener()
}

export function initMotion() {
  try { full = localStorage.getItem(key) !== 'no' } catch { /* Storage is optional. */ }
  sync()
  media?.addEventListener('change', sync)
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return
    full = event.newValue !== 'no'
    sync()
  })
}

export function setFullMotion(value: boolean) {
  full = value
  try {
    localStorage.setItem(key, value ? 'yes' : 'no')
  } catch { /* Use the in-memory preference for this page. */ }
  sync()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function isReducedMotion() {
  return !full
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribe, isReducedMotion, () => false)
}

export function useSystemReducedMotion() {
  return useSyncExternalStore(subscribe, () => Boolean(media?.matches), () => false)
}
