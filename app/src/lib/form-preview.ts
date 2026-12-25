import { useSyncExternalStore } from 'react'

export const designs = { line: 'В одну строку', talk: 'Как в разговоре', fold: 'По кнопке' }
export type Design = keyof typeof designs

export function designFrom(value?: string | null): Design {
  return value === 'talk' || value === 'fold' ? value : 'line'
}

// An ordinary visit, including a URL copied from the inner page, never enables the mock form.
export const formPreviewFrame = window.frameElement?.hasAttribute('data-r59-forms') ? window.frameElement : null

function subscribe(update: () => void) {
  const observer = new MutationObserver(update)
  if (formPreviewFrame) observer.observe(formPreviewFrame, { attributes: true, attributeFilter: ['data-r59-forms'] })
  return () => observer.disconnect()
}

export function useFormDesign() {
  return useSyncExternalStore(subscribe, () => designFrom(formPreviewFrame?.getAttribute('data-r59-forms')))
}
