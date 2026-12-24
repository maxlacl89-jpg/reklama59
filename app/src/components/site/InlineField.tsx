import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import { contentKey, editorField } from '@/lib/site-fields'
import { textAt, useSiteSnapshot, type CmsPatch, type CmsPhoto } from '@/lib/site-cms'
import { useTextStyle } from '@/lib/typography'
import { formattedText } from './FormattedText'
import { selectedRange, syncEditable } from './text-selection'

export const InlineEditing = createContext<{
  active: boolean
  preview?: boolean
  blockPanel?: HTMLDivElement | null
  busy: boolean
  changeBatch?: (patch: CmsPatch) => void
  change: (key: string, value: string | CmsPhoto | undefined, previous?: string, caret?: number) => void
  upload?: (file: File) => Promise<string>
  uploadVideo?: (file: File, makePoster: boolean) => Promise<{ object: string; poster?: string }>
  choose: (key: string) => void
  openCrm?: () => void
  openMaterials?: () => void
  focusText: (node: HTMLElement) => void
}>({ active: false, busy: false, change: () => {}, choose: () => {}, focusText: () => {} })
export const useInlineEditing = () => useContext(InlineEditing)

export function InlineText({ fieldKey, fallback }: { fieldKey: string; fallback?: string }) {
  const { active, change, busy, focusText } = useInlineEditing()
  const { key, style, runs } = useTextStyle(fieldKey)
  const { content } = useSiteSnapshot()
  const field = editorField(fieldKey)
  const value = textAt(content, fieldKey, fallback ?? field?.value ?? '')
  const automatic = fieldKey.startsWith('site.auto.')
  const ref = useRef<HTMLSpanElement>(null)
  const customLines = typeof style?.lineHeight === 'number' || undefined
  const [composing, setComposing] = useState(false)
  useLayoutEffect(() => {
    const node = ref.current
    if (node && !composing) syncEditable(node, value, runs)
  }, [active, composing, value, runs])
  if (!active) {
    const text = formattedText(value, runs)
    return style ? <span style={style} data-text-lines={customLines} data-text-align={style.textAlign}>{text}</span> : <>{text}</>
  }
  return <span ref={ref} data-edit-text={fieldKey} data-type-key={key} data-text-lines={customLines} style={style} role="textbox"
    data-text-align={style?.textAlign}
    aria-label={field?.label ?? fallback} tabIndex={0} aria-multiline
    title={automatic ? 'Очистите поле, чтобы вернуть автоматическое значение' : undefined}
    onBlur={automatic ? event => {
      if (!event.currentTarget.textContent?.trim() || event.currentTarget.textContent === fallback) change(fieldKey, undefined)
    } : undefined}
    contentEditable={busy ? false : 'plaintext-only'} suppressContentEditableWarning
    onFocus={event => { if (!busy) focusText(event.currentTarget) }}
    onClick={event => { event.preventDefault(); event.stopPropagation(); if (!busy) focusText(event.currentTarget) }}
    onKeyDown={event => {
      event.stopPropagation()
      if (event.key === 'Escape' || (event.key === 'Enter' && !event.shiftKey)) {
        event.preventDefault(); event.currentTarget.blur()
      }
    }}
    onCompositionStart={() => setComposing(true)}
    onCompositionEnd={() => setComposing(false)}
    onInput={event => {
      const node = event.currentTarget
      change(fieldKey, node.innerText.replace(/\r/g, ''), value, selectedRange(node)?.end)
    }} />
}

export const textField = (key: string, fallback?: string) => <InlineText fieldKey={key} fallback={fallback} />
export const contentField = (path: string, fallback?: string) => textField(contentKey(path), fallback)
