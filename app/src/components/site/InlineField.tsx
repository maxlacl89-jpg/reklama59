import { createContext, useContext, useLayoutEffect, useRef } from 'react'
import { contentKey, editorField } from '@/lib/site-fields'
import { textAt, useSiteSnapshot } from '@/lib/site-cms'

export const InlineEditing = createContext<{
  active: boolean
  busy: boolean
  change: (key: string, value: string | undefined) => void
  choose: (key: string) => void
}>({ active: false, busy: false, change: () => {}, choose: () => {} })
export const useInlineEditing = () => useContext(InlineEditing)

export function InlineText({ fieldKey, fallback }: { fieldKey: string; fallback?: string }) {
  const { active, change, busy } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = editorField(fieldKey)
  const value = textAt(content, fieldKey, fallback ?? field?.value ?? '')
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const node = ref.current
    if (node && node.innerText !== value && document.activeElement !== node) node.textContent = value
  }, [active, value])
  if (!active) return <>{value}</>
  return <span ref={ref} data-edit-text={fieldKey} role="textbox"
    aria-label={field?.label ?? fallback} tabIndex={0} aria-multiline
    contentEditable={busy ? false : 'plaintext-only'} suppressContentEditableWarning
    onClick={event => { event.preventDefault(); event.stopPropagation() }}
    onKeyDown={event => {
      event.stopPropagation()
      if (event.key === 'Escape' || (event.key === 'Enter' && !event.shiftKey)) {
        event.preventDefault(); event.currentTarget.blur()
      }
    }}
    onInput={event => change(fieldKey, event.currentTarget.innerText.replace(/\r/g, ''))} />
}

export const textField = (key: string, fallback?: string) => <InlineText fieldKey={key} fallback={fallback} />
export const contentField = (path: string, fallback?: string) => textField(contentKey(path), fallback)
