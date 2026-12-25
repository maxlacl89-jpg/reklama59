import { InlineText, useInlineEditing } from '@/components/site/InlineField'
import { contentKey } from '@/lib/site-fields'
import { useTextStyle } from '@/lib/typography'
import { formattedText } from '@/components/site/FormattedText'
import { createElement, useEffect, useRef } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'

type Tag = 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div' | 'a' | 'blockquote'

interface EditableTextProps {
  path?: string
  value: string
  onChange: (value: string) => void
  editing: boolean
  as?: Tag
  className?: string
  multiline?: boolean
  live?: boolean
  placeholder?: string
  style?: CSSProperties
  href?: string
}

interface InnerProps {
  tag: Tag
  className?: string
  style?: CSSProperties
  href?: string
  value: string
  editing: boolean
  multiline: boolean
  live: boolean
  placeholder?: string
  onCommit: (value: string) => void
}

function Inner(props: InnerProps) {
  const { tag, className, style, href, value, editing, multiline, live, placeholder, onCommit } = props
  const innerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const el = innerRef.current
    if (el && document.activeElement !== el && el.innerText !== value) {
      el.innerText = value
    }
  }, [value, editing])

  const editableProps: Record<string, unknown> = editing
    ? {
        contentEditable: live ? 'plaintext-only' : true,
        onInput: live ? () => onCommit(innerRef.current?.textContent ?? '') : undefined,
        suppressContentEditableWarning: true,
        spellCheck: true,
        lang: 'ru',
        'data-placeholder': placeholder,
        onBlur: () => {
          const el = innerRef.current
          if (el) onCommit(el.textContent?.replace(/\n{3,}/g, '\n\n').trimEnd() ?? '')
        },
        onKeyDown: (e: KeyboardEvent) => {
          if (!multiline && e.key === 'Enter') {
            e.preventDefault()
            ;(e.target as HTMLElement).blur()
          }
          if (e.key === 'Escape') (e.target as HTMLElement).blur()
        },
      }
    : {}

  const Element = tag
  return <Element data-text-align={style?.textAlign} className={className} style={style} href={href}
    ref={(node: HTMLElement | null) => { innerRef.current = node }} {...editableProps} />
}

/** Текст, который в режиме редактирования меняется прямо по клику. */
export default function EditableText({
  value,
  onChange,
  editing,
  path,
  as = 'span',
  className,
  multiline = false,
  live = false,
  placeholder,
  style,
  href,
}: EditableTextProps) {
  const inline = useInlineEditing()
  const format = useTextStyle(path ? contentKey(path) : '')
  if (inline.active && path) return createElement(as, { className, style, href },
    <InlineText fieldKey={contentKey(path)} fallback={value} />)

  if (!editing && format.runs.length) return createElement(as, {
    className, style: { ...style, ...format.style }, href, 'data-text-align': format.style?.textAlign,
  }, formattedText(value, format.runs))

  return (
    <Inner
      tag={as}
      className={className}
      style={format.style ? { ...style, ...format.style } : style}
      href={href}
      value={value}
      editing={editing}
      multiline={multiline}
      live={live}
      placeholder={placeholder}
      onCommit={onChange}
    />
  )
}
