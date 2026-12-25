import type { Project } from '@/data/content'
import { orderedIds } from './item-order'
import { textAt, type CmsContent, type CmsPatch } from './site-cms'

// Keep existing numeric IDs, including those referenced by saved typography and tagOrder.
export function projectTags(project: Project, content: CmsContent) {
  const prefix = 'site.project.' + project.slug + '.tags.'
  const order = 'site.project.' + project.slug + '.tagOrder'
  const ids = new Set(project.tags.map((_, i) => String(i)))
  for (const key of Object.keys(content)) {
    if (!key.startsWith(prefix)) continue
    const id = key.slice(prefix.length)
    if (/^\d+$/.test(id)) ids.add(id)
  }
  const allIds = orderedIds(content, order, [...ids].sort((a, b) => Number(a) - Number(b)))
  const items = allIds.map(id => {
    const key = prefix + id
    const original = project.tags[Number(id)] ?? ''
    const value = textAt(content, key, original)
    // The school project used this note in place of a delete action in the old editor.
    const marked = key === 'site.project.aviateh.tags.1' && value.trim() === 'УБРАТЬ'
    return { id, key, name: marked ? original : value, marked, removed: marked || content[key + '.removed'] === '1' }
  })
  return { prefix, order, allIds, items }
}

export function addProjectTag(list: ReturnType<typeof projectTags>, value: string) {
  const name = value.trim().replace(/\s+/g, ' ')
  if (!name) return { error: 'Введите название вида работ.' }
  const match = list.items.find(item => item.name.trim().toLowerCase() === name.toLowerCase())
  if (match && !match.removed) return { error: 'Такой вид работ уже есть в списке.' }
  const id = match?.id ?? String(Math.max(-1, ...list.allIds.map(Number)) + 1)
  const order = [...list.allIds.filter(item => item !== id), id].join(',')
  if (order.length > 4000) return { error: 'Список видов работ слишком длинный.' }
  const key = list.prefix + id
  const patch: CmsPatch = { [list.order]: order, [key]: name, [key + '.removed']: undefined }
  return { patch }
}

export function setProjectTagRemoved(tag: ReturnType<typeof projectTags>['items'][number], removed: boolean): CmsPatch {
  const patch: CmsPatch = { [tag.key + '.removed']: removed ? '1' : undefined }
  if (tag.marked) patch[tag.key] = undefined
  return patch
}
