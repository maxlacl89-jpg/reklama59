import { DEFAULT_CONTENT, type HistoryItem } from '@/data/content'
import { orderedIds } from './item-order'
import { blockIds } from './page-blocks'
import { textAt, type CmsContent, type CmsPatch } from './site-cms'

export const historyOrder = 'site.company.historyOrder'
export const historyPrefix = 'site.content.company.history.'
export const extraHistoryField = /^site\.content\.company\.history\.y-[a-f0-9]{12}\.(year|text)$/

// Numeric IDs belong to the original rows. Keep them and their text styles
// stable even if the editor changes a year or moves it to another position.
export function companyHistory(content: CmsContent, originals: HistoryItem[] = DEFAULT_CONTENT.company.history) {
  const extras = [...blockIds(content, historyOrder + '.extras')].filter(id => /^y-[a-f0-9]{12}$/.test(id))
  const hidden = blockIds(content, historyOrder + '.hidden')
  const removed = blockIds(content, historyOrder + '.removed')
  const ids = orderedIds(content, historyOrder, [...originals.map((_, i) => String(i)), ...extras])
  const entries = ids.map(id => {
    const original = originals[Number(id)]
    const prefix = historyPrefix + id + '.'
    const year = textAt(content, prefix + 'year', original?.year ?? '')
    const text = textAt(content, prefix + 'text', original?.text ?? '')
    return { id, prefix, year, text, hidden: hidden.has(id), removed: removed.has(id) }
  })
  const current = entries.filter(entry => !entry.removed)
  return { ids, extras, entries, current, visible: current.filter(entry => !entry.hidden) }
}

export type HistoryList = ReturnType<typeof companyHistory>

export function addHistoryYear(list: HistoryList, input: string, text: string) {
  const year = input.trim()
  if (!/^[1-9]\d{3}$/.test(year)) return { error: 'Введите год четырьмя цифрами.' }
  const existing = list.current.find(entry => entry.year.trim() === year)
  if (existing) return { error: existing.hidden ? 'Этот год уже есть в истории. Нажмите «Показать» у скрытой записи.' : 'Этот год уже есть в истории.' }
  const id = 'y-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('')
  const order = [...list.ids, id].join(',')
  if (order.length > 4000) return { error: 'Список событий слишком длинный.' }
  const prefix = historyPrefix + id + '.'
  return { patch: {
    [historyOrder]: order, [historyOrder + '.extras']: [...list.extras, id].join(','),
    [prefix + 'year']: year, [prefix + 'text']: text.trim(),
  } }
}

export function changeHistoryState(list: HistoryList, id: string, action: 'hide' | 'show' | 'remove' | 'restore'): CmsPatch {
  // Removal is reversible, including the previous visibility and position.
  const flag = action === 'remove' || action === 'restore' ? 'removed' : 'hidden'
  const ids = list.entries.filter(entry => entry.id === id ? action === 'hide' || action === 'remove' : entry[flag])
    .map(entry => entry.id)
  return { [historyOrder + '.' + flag]: ids.join(',') || undefined }
}
