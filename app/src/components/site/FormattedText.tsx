import { Fragment, type ReactNode } from 'react'
import { InlineLink } from './InlineLink'
import { formatStyle, type TextRun } from '@/lib/typography'
import { segments } from '@/lib/text-ranges'
import { textLinks } from '@/lib/text-links'

export function linkedText(text: string, runs: TextRun[], offset: number, render: (part: string, start: number) => ReactNode) {
  const links = textLinks(runs)
  if (!links.length) return render(text, offset)
  const parts: ReactNode[] = []
  let cursor = offset
  const end = offset + text.length
  for (const link of links) {
    if (link.end <= cursor || link.start >= end) continue
    const start = Math.max(cursor, link.start)
    if (cursor < start) parts.push(<Fragment key={cursor}>{render(text.slice(cursor - offset, start - offset), cursor)}</Fragment>)
    cursor = Math.min(end, link.end)
    parts.push(<InlineLink key={start} link={link}>{render(text.slice(start - offset, cursor - offset), start)}</InlineLink>)
  }
  if (cursor < end) parts.push(<Fragment key={cursor}>{render(text.slice(cursor - offset), cursor)}</Fragment>)
  return parts
}

export function formattedText(text: string, runs: TextRun[], offset = 0, fit?: '--copy-fit' | '--fit') {
  return linkedText(text, runs, offset, (part, start) => styledText(part, runs, start, fit))
}

// Animated headings pass the original index of each word so their existing wrappers stay intact.
export function styledText(text: string, runs: TextRun[], offset: number, fit?: '--copy-fit' | '--fit') {
  if (!runs.length) return text
  return segments(runs, offset, offset + text.length).map(({ start, end, format }) => {
    const part = text.slice(start - offset, end - offset)
    const style = formatStyle(format, true)
    if (!style) return part
    if (fit && format.unit === 'px') style.fontSize = 'calc(' + format.size + 'px * var(' + fit + ', 1))'
    return <span data-text-run="" key={start} style={style}>{part}</span>
  })
}
