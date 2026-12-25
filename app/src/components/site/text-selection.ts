import { useEffect, useLayoutEffect, useState } from 'react'
import { formatStyle, type TextRange, type TextRun } from '@/lib/typography'
import { segments, trimSelection } from '@/lib/text-ranges'

export function selectedRange(node: HTMLElement): TextRange | undefined {
  const selection = window.getSelection()
  if (!selection?.rangeCount) return
  const range = selection.getRangeAt(0)
  if (!node.contains(range.commonAncestorContainer)) return
  const prefix = document.createRange()
  prefix.selectNodeContents(node)
  prefix.setEnd(range.startContainer, range.startOffset)
  const start = prefix.toString().length
  return { start, end: start + range.toString().length }
}

export function domRange(node: HTMLElement, offsets: TextRange) {
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let offset = 0
  let found = false
  for (let child = walker.nextNode(); child; child = walker.nextNode()) {
    const next = offset + (child.textContent?.length ?? 0)
    if (!found && offsets.start <= next) {
      range.setStart(child, offsets.start - offset)
      found = true
    }
    if (offsets.end <= next) {
      range.setEnd(child, offsets.end - offset)
      return range
    }
    offset = next
  }
}

// Let the browser own the editable DOM and caret. Never interpret pasted text as HTML.
export function syncEditable(node: HTMLElement, text: string, runs: TextRun[]) {
  const parts = segments(runs, 0, text.length)
  if (node.childNodes.length === parts.length && parts.every(({ start, end, format }, i) => {
    const child = node.childNodes[i]
    const styled = Object.keys(format).length > 0
    return child.textContent === text.slice(start, end) && (styled
      ? child instanceof HTMLElement && child.dataset.textRun === JSON.stringify(format)
      : child.nodeType === Node.TEXT_NODE)
  })) return

  const previous = document.activeElement === node && selectedRange(node)
  const children = parts.map(({ start, end, format }) => {
    const part = text.slice(start, end)
    const style = formatStyle(format, true)
    if (!style) return document.createTextNode(part)
    const span = document.createElement('span')
    span.dataset.textRun = JSON.stringify(format)
    if (format.href) {
      span.dataset.textLink = ''
      span.title = format.href
    }
    Object.assign(span.style, style)
    span.textContent = part
    return span
  })
  node.replaceChildren(...children)
  const range = previous && domRange(node, previous)
  if (range) {
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  }
}

interface SelectionState extends TextRange { node: HTMLElement }

// Keep the last text selection while the user moves between controls, including the colour picker.
export function useTextSelection(target: HTMLElement | null, raw: unknown) {
  const [saved, setSaved] = useState<SelectionState>()
  const selection = saved?.node === target ? saved : undefined
  useEffect(() => {
    if (!target) return
    const node = target
    function capture() {
      if (document.activeElement !== node) return
      const range = trimSelection(node.textContent ?? '', selectedRange(node))
      setSaved(previous => {
        if (!range || range.start === range.end) return undefined
        if (previous?.node === node && previous.start === range.start && previous.end === range.end) return previous
        return { ...range, node }
      })
    }
    const frame = requestAnimationFrame(capture)
    document.addEventListener('selectionchange', capture)
    node.addEventListener('pointerup', capture)
    node.addEventListener('keyup', capture)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('selectionchange', capture)
      node.removeEventListener('pointerup', capture)
      node.removeEventListener('keyup', capture)
    }
  }, [target])
  useLayoutEffect(() => {
    if (!selection || !('highlights' in CSS) || typeof Highlight === 'undefined') return
    const range = domRange(selection.node, selection)
    if (range) CSS.highlights.set('editor-selection', new Highlight(range))
    return () => { CSS.highlights.delete('editor-selection') }
  }, [selection, raw])
  return { selection, clearSelection: () => {
    setSaved(undefined)
    if (target && selectedRange(target)) window.getSelection()?.removeAllRanges()
  } }
}
