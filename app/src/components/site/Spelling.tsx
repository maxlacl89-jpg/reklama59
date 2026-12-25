import { useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { wordsToCheck, type SpellReply, type SpellRequest, type SpellingIssue } from '@/lib/spelling'
import { domRange, selectedRange } from './text-selection'
import './Spelling.css'

type Field = HTMLInputElement | HTMLTextAreaElement
const isField = (node: HTMLElement): node is Field => node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement
const personalKey = 'r59.spelling.ru'
function readDictionary(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(personalKey) || '[]')
    return Array.isArray(list) ? list.filter(word => typeof word === 'string') : []
  } catch { return [] }
}

let worker: Worker | undefined
let counter = 0
let idle: number
// Load the dictionary only for staff editing Russian text. Release it after inactivity.
function ask(request: { words: string[] } | { suggest: string }, done: (values?: string[]) => void) {
  const id = ++counter
  clearTimeout(idle)
  try {
    worker ??= new Worker(new URL('../../lib/spelling.worker.ts', import.meta.url), { type: 'module' })
    const current = worker
    const reply = (event: MessageEvent<SpellReply>) => {
      if (event.data.id === id) done(event.data.values)
    }
    const fail = () => {
      current.terminate()
      if (current === worker) worker = undefined
      done()
    }
    current.addEventListener('message', reply)
    current.addEventListener('error', fail)
    current.postMessage({ ...request, id } satisfies SpellRequest)
    idle = window.setTimeout(() => { worker?.terminate(); worker = undefined }, 90000)
    return () => {
      current.removeEventListener('message', reply)
      current.removeEventListener('error', fail)
    }
  } catch { done() }
}

// Highlight ranges without wrapping text nodes, which would break selections and links.
function underline(node: HTMLElement, issues: SpellingIssue[]) {
  if (!CSS.highlights || typeof Highlight === 'undefined') return
  const paint = () => {
    const mark = new Highlight()
    for (const issue of issues) {
      const range = domRange(node, issue)
      if (range?.toString() === issue.word) mark.add(range)
    }
    CSS.highlights.set('r59-spelling', mark)
  }
  paint()
  const observer = new MutationObserver(paint)
  observer.observe(node, { childList: true, subtree: true, characterData: true })
  return () => { observer.disconnect(); CSS.highlights.delete('r59-spelling') }
}

const empty: SpellingIssue[] = []
export function Spelling({ node, text, disabled, replace }: {
  node: HTMLElement
  text: string
  disabled: boolean
  replace?: (next: string, caret: number) => void
}) {
  const [personal, setPersonal] = useState(readDictionary)
  const [result, setResult] = useState<{ text: string; issues: SpellingIssue[]; failed?: boolean }>()
  const [position, setPosition] = useState(0)
  const [options, setOptions] = useState<{ word: string; values: string[] }>()
  const issues = result?.text === text ? result.issues : empty
  const index = Math.max(0, issues.findIndex(i => i.start === position))
  const issue = issues[index]
  const word = issue?.word
  const choices = options?.word === word ? options?.values : undefined

  // Avoid a second browser underline and browser-based checking of drafts.
  useLayoutEffect(() => {
    const previous = node.getAttribute('spellcheck')
    node.setAttribute('spellcheck', 'false')
    return () => {
      if (previous === null) node.removeAttribute('spellcheck')
      else node.setAttribute('spellcheck', previous)
    }
  }, [node])

  useEffect(() => {
    let cancel: (() => void) | undefined
    const timer = window.setTimeout(() => {
      const tokens = wordsToCheck(text).filter(i => !personal.includes(i.word.toLowerCase()))
      if (!tokens.length) { setResult({ text, issues: [] }); return }
      cancel = ask({ words: [...new Set(tokens.map(i => i.word))] }, values => {
        const mistakes = new Set(values)
        const found = tokens.filter(i => mistakes.has(i.word))
        setResult({ text, issues: found, failed: !values })
        const caret = isField(node) ? node.selectionStart : selectedRange(node)?.start
        setPosition(found.find(i => caret != null && caret >= i.start && caret <= i.end)?.start ?? 0)
      })
    }, 350)
    return () => { clearTimeout(timer); cancel?.() }
  }, [node, personal, text])

  useEffect(() => {
    if (word) return ask({ suggest: word }, values => setOptions({ word, values: values ?? [] }))
  }, [word])

  useLayoutEffect(() => {
    if (!issues.length) return
    const clear = isField(node) ? mirrorField(node, text, issues) : underline(node, issues)
    const pick = () => {
      const caret = isField(node) ? node.selectionStart : selectedRange(node)?.start
      const hit = issues.find(i => caret != null && caret >= i.start && caret <= i.end)
      if (hit) setPosition(hit.start)
    }
    node.addEventListener('click', pick)
    node.addEventListener('keyup', pick)
    return () => {
      clear?.()
      node.removeEventListener('click', pick)
      node.removeEventListener('keyup', pick)
    }
  }, [node, issues, text])

  if (result?.text === text && result.failed) return <small role="status">Не удалось загрузить русский словарь.</small>
  if (!issue) return null

  function correct(value: string) {
    if (disabled || !node.isConnected || (isField(node) ? node.value : node.textContent) !== text) return
    const { start, end } = issue
    const caret = start + value.length
    node.focus({ preventScroll: true })
    if (isField(node)) {
      if (node.maxLength >= 0 && text.length + value.length - (end - start) > node.maxLength) return
      node.setRangeText(value, start, end, 'end')
      node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: value }))
    } else {
      replace?.(text.slice(0, start) + value + text.slice(end), caret)
      requestAnimationFrame(() => {
        if (document.activeElement !== node) return
        const range = domRange(node, { start: caret, end: caret })
        if (range) {
          window.getSelection()?.removeAllRanges()
          window.getSelection()?.addRange(range)
        }
      })
    }
  }

  function remember() {
    const next = [...personal, issue.word.toLowerCase()]
    setPersonal(next)
    try { localStorage.setItem(personalKey, JSON.stringify(next)) } catch { /* Session only. */ }
  }

  return <div className="spell-bar" role="group" aria-label="Орфография" onMouseDown={e => e.preventDefault()}>
    {issues.length > 1 && <>
      <button type="button" aria-label="Предыдущая опечатка" onClick={() => setPosition(issues.at(index - 1)!.start)}><ChevronLeft size={16} /></button>
      <span>{index + 1} / {issues.length}</span>
      <button type="button" aria-label="Следующая опечатка" onClick={() => setPosition(issues[(index + 1) % issues.length].start)}><ChevronRight size={16} /></button>
    </>}
    <strong aria-live="polite">{word}</strong>
    {choices ? choices.length ? choices.map(value => <button key={value} type="button" disabled={disabled}
      onClick={() => correct(value)}>{value}</button>) : <span>Нет вариантов</span> : <span>Подбираем…</span>}
    <button className="spell-remember" type="button" title="Больше не подчёркивать это слово в этом браузере" onClick={remember}>В словарь</button>
  </div>
}

// Textareas and inputs do not expose DOM ranges. Mirror the focused field with
// transparent text, leaving selection, IME, scrolling and form submission native.
function mirrorField(field: Field, text: string, issues: SpellingIssue[]) {
  const parent = field.parentElement!
  const original = parent.style.position
  if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative'
  const mirror = document.createElement('span')
  mirror.setAttribute('aria-hidden', 'true')
  mirror.className = 'spell-mirror'
  let offset = 0
  for (const issue of issues) {
    const mark = document.createElement('span')
    mark.textContent = issue.word
    mirror.append(text.slice(offset, issue.start), mark)
    offset = issue.end
  }
  mirror.append(text.slice(offset) + '\u200b')
  parent.append(mirror)
  const scroll = () => { mirror.scrollTop = field.scrollTop; mirror.scrollLeft = field.scrollLeft }
  const resize = () => {
    const style = getComputedStyle(field)
    Object.assign(mirror.style, {
      left: field.offsetLeft + field.clientLeft + 'px', top: field.offsetTop + field.clientTop + 'px',
      width: field.clientWidth + 'px', height: field.clientHeight + 'px', padding: style.padding,
      font: style.font, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing,
      wordSpacing: style.wordSpacing, textAlign: style.textAlign, textTransform: style.textTransform,
      whiteSpace: field instanceof HTMLInputElement ? 'pre' : 'pre-wrap', overflowWrap: style.overflowWrap,
    })
    scroll()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(field)
  resize()
  field.addEventListener('scroll', scroll)
  return () => {
    observer.disconnect()
    field.removeEventListener('scroll', scroll)
    mirror.remove()
    parent.style.position = original
  }
}

// One checker for all CMS creation dialogs, including uncontrolled form fields.
export function FormSpelling() {
  const [active, setActive] = useState<{ field: Field; slot: HTMLElement; text: string }>()
  useEffect(() => {
    let dispose: (() => void) | undefined
    let field: Field | undefined
    function focus() {
      const el = document.activeElement
      if (el === field || el?.closest('.spell-bar')) return
      if (el?.closest('[data-edit-text]')) { dispose?.(); return }
      if (!(el instanceof HTMLElement) || !isField(el) || el.getAttribute('spellcheck') === 'false' ||
        !el.closest('dialog, .step-add, .history-manage, .print-create, .project-tag-form, [data-spelling]')) return
      if (el instanceof HTMLInputElement && (el.type !== 'text' || el.maxLength < 40 ||
        el.inputMode === 'url' || el.inputMode === 'numeric' || el.closest('.type-tools'))) return
      const label = el.closest('label') ?? el
      dispose?.()
      field = el
      const slot = document.createElement('div')
      slot.className = 'spell-slot'
      label.after(slot)
      const update = () => setActive({ field: el, slot, text: el.value })
      const dialog = el.closest('dialog')
      const form = el.form
      const observer = new MutationObserver(() => {
        if (!el.isConnected || !slot.isConnected) clear()
      })
      const clear = () => {
        observer.disconnect()
        el.removeEventListener('input', update)
        dialog?.removeEventListener('close', clear)
        form?.removeEventListener('reset', clear)
        field = undefined
        slot.remove()
        dispose = undefined
        setActive(undefined)
      }
      dispose = clear
      el.addEventListener('input', update)
      dialog?.addEventListener('close', clear)
      form?.addEventListener('reset', clear)
      observer.observe(document.body, { childList: true, subtree: true })
      update()
    }
    document.addEventListener('focusin', focus)
    return () => { document.removeEventListener('focusin', focus); dispose?.() }
  }, [])
  if (!active) return null
  const { field, slot, text } = active
  return createPortal(<Spelling node={field} text={text} disabled={field.disabled} />, slot)
}
