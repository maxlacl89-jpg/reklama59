import originals from '@/data/privacy.json'
import { orderedIds } from './item-order'
import { blockIds } from './page-blocks'
import { textAt, type CmsContent, type CmsPatch } from './site-cms'
import { rebaseFormat } from './text-ranges'
import { typeKey } from './typography'

export const privacyOrder = 'site.privacy.order'
const sectionPrefix = (id: string) => 'site.privacy.' + id + '.'
const titleNumber = /^\d{1,3}\.\s+/
const clauseNumber = /^\d{1,3}\.\d{1,3}\.\s+/
const extraId = /^s-[a-f0-9]{12}$/
export const extraPrivacyField = /^site\.privacy\.(s-[a-f0-9]{12}|[1-9]\d*)\.(title|text\.\d+)$/

// Original field keys and URL fragments are permanent, even when a section moves.
export const privacyDefaults = originals.map(({ title, paragraphs, rows }, index) => ({
  id: String(index + 1),
  title: title.replace(titleNumber, ''),
  paragraphs: paragraphs.map(text => ({ numbered: clauseNumber.test(text), text: text.replace(clauseNumber, '') })),
  rows,
}))

// Older edits may include the printed number. Project them into the editor's
// unnumbered text without mutating the stored draft or shifting styled words.
export function privacyCopy(content: CmsContent) {
  let result = content
  function strip(key: string, pattern: RegExp) {
    const raw = content[key]
    if (typeof raw !== 'string' || !pattern.test(raw)) return
    if (result === content) result = { ...content }
    result[key] = raw.replace(pattern, '')
    const style = typeKey(key)
    const format = content[style]
    if (typeof format === 'string') {
      const next = rebaseFormat(format, raw, result[key])
      if (next) result[style] = next
      else delete result[style]
    }
  }
  const ids = [...privacyDefaults.map(chapter => chapter.id), ...blockIds(content, privacyOrder + '.extras')]
  for (const id of ids) {
    const prefix = sectionPrefix(id)
    const chapter = privacyDefaults[Number(id) - 1]
    if (!chapter && !extraId.test(id)) continue
    strip(prefix + 'title', titleNumber)
    chapter?.paragraphs.forEach(({ numbered }, i) => {
      if (numbered) strip(prefix + 'text.' + i, clauseNumber)
    })
    for (const n of blockIds(content, prefix + 'numbered')) {
      if (/^\d{1,5}$/.test(n)) strip(prefix + 'text.' + n, clauseNumber)
    }
  }
  return result
}

export function privacyDocument(content: CmsContent) {
  const extras = [...blockIds(content, privacyOrder + '.extras')].filter(id => extraId.test(id))
  const ids = orderedIds(content, privacyOrder, [...privacyDefaults.map(chapter => chapter.id), ...extras])
  const removed = blockIds(content, privacyOrder + '.removed')
  const entries = ids.map(id => {
    const prefix = sectionPrefix(id)
    const original = privacyDefaults[Number(id) - 1]
    const title = textAt(content, prefix + 'title', original?.title ?? '').trim() || 'Без названия'
    const paragraphs = original?.paragraphs ?? []
    const extra = [...blockIds(content, prefix + 'paragraphs')].filter(n => /^(0|[1-9]\d{0,4})$/.test(n) && Number(n) >= paragraphs.length)
    const clauses = blockIds(content, prefix + 'numbered')
    const texts = [
      ...paragraphs.map(({ numbered }, i) => ({ key: prefix + 'text.' + i, numbered })),
      ...extra.map(n => ({ key: prefix + 'text.' + n, numbered: clauses.has(n) })),
    ]
    return { id, prefix, title, texts, rows: original?.rows ?? [], extra }
  })
  return { ids, extras, current: entries.filter(e => !removed.has(e.id)), removed: entries.filter(e => removed.has(e.id)) }
}

export type PrivacyDocument = ReturnType<typeof privacyDocument>
export type PrivacySection = PrivacyDocument['current'][number]

export function addPrivacySection(doc: PrivacyDocument, name: string, body: string) {
  const title = name.trim().replace(titleNumber, '').trim()
  const parts = body.trim().split(/\r?\n[ \t]*\r?\n+|\r?\n(?=\d{1,3}\.\d{1,3}\.\s+)/).map(s => s.trim()).filter(Boolean)
  if (!title || !parts.length) return { error: 'Введите название и текст раздела.' }
  if ([title, ...parts].some(s => Array.from(s).length > 4000)) {
    return { error: 'Разделите длинный текст пустой строкой. Один абзац может содержать до 4000 символов.' }
  }
  const id = 's-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('')
  const prefix = sectionPrefix(id)
  const order = [...doc.ids, id].join(',')
  const paragraphs = parts.map((_, i) => i).join(',')
  if (order.length > 4000 || paragraphs.length > 4000) return { error: 'Слишком много разделов или абзацев.' }
  const patch: CmsPatch = {
    [privacyOrder]: order,
    [privacyOrder + '.extras']: [...doc.extras, id].join(','),
    [prefix + 'title']: title,
    [prefix + 'paragraphs']: paragraphs,
  }
  const clauses: number[] = []
  parts.forEach((text, i) => {
    if (clauseNumber.test(text)) clauses.push(i)
    patch[prefix + 'text.' + i] = text.replace(clauseNumber, '')
  })
  if (clauses.length) patch[prefix + 'numbered'] = clauses.join(',')
  return { id, patch }
}

export function setPrivacyRemoved(doc: PrivacyDocument, id: string, remove: boolean): CmsPatch {
  const removed = new Set(doc.removed.map(chapter => chapter.id))
  if (remove) removed.add(id)
  else removed.delete(id)
  return { [privacyOrder + '.removed']: doc.ids.filter(key => removed.has(key)).join(',') || undefined }
}
