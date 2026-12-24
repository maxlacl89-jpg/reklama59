import { printTitleKey } from '@/data/printing'
import { blockVisible } from './page-blocks'
import { printCatalog, printDefinition, printSamplesKey, sampleIds } from './print-catalog'
import type { CmsContent } from './site-cms'
import { orderedIds } from './item-order'

export const materialPrefix = (slug: string) => 'site.print.' + slug + '.material.'
export const materialOrder = (slug: string) => 'site.print.' + slug + '.order'
export const customMaterialField = /^site\.print\.([a-z0-9-]+)\.material\.(media-[a-f0-9]{12})\.(title|text|photo)$/

export const libraryPrefix = materialPrefix('library')
export const materialDeletedKey = (id: string) => libraryPrefix + id + '.deleted'
export const selectionKey = (slug: string, id: string) => materialPrefix(slug) + id + '.selected'
export const visibilityKey = (slug: string, id: string) => materialPrefix(slug) + id + '.hidden'

export type Material = { id: string; key: string; local: boolean }

// Keep old uploads in place: their original keys also own any formatting,
// crop and project references. Removing a placement must never erase the source.
function materialSources(content: CmsContent, slug?: string) {
  const localPrefix = slug && materialPrefix(slug)
  const custom = new Map<string, Material>()
  const local = new Set<string>()
  for (const [key, value] of Object.entries(content)) {
    if (localPrefix && (key.startsWith(localPrefix) || key.startsWith('site.type.'))) {
      const field = key.split(localPrefix)[1]
      if (field && /\.(title|text|photo)$/.test(field)) local.add(field.split('.')[0])
    }
    if (typeof value !== 'object' || !(value?.object || value?.projectPhoto || value?.originalPhoto)) continue
    const match = customMaterialField.exec(key)
    if (!match || match[3] !== 'photo') continue
    custom.set(match[2], { id: match[2], key: key.slice(0, -'photo'.length), local: false })
  }
  const supplied = sampleIds.map(id => ({
    id, key: (localPrefix && local.has(id) ? localPrefix : libraryPrefix) + id + '.', local: local.has(id),
  }))
  return [...supplied, ...custom.values()]
}

// A single tombstone removes a sample from every picker and page without
// destroying its assets, selections, formatting or per-page visibility.
export function materialLibrary(content: CmsContent, slug?: string) {
  return materialSources(content, slug).filter(item => content[materialDeletedKey(item.id)] !== '1')
}

export function selectedMaterials(content: CmsContent, slug: string, editing = false, library = materialLibrary(content, slug)) {
  const page = printDefinition(content, slug)
  if (!page) return []
  const saved = content[printSamplesKey(slug)]
  const defaults = new Set<string>(typeof saved === 'string' ? saved.split(',') : page.materials)
  const byId = new Map(library.map(item => [item.id, item]))
  const ids = [...defaults].filter(id => byId.has(id))
  for (const { id, key } of library) {
    if (defaults.has(id)) continue
    if ((key.startsWith(materialPrefix(slug)) && id.startsWith('media-')) || content[selectionKey(slug, id)] === '1') ids.push(id)
  }
  return orderedIds(content, materialOrder(slug), ids)
    .filter(id => content[selectionKey(slug, id)] !== '0' && (editing || content[visibilityKey(slug, id)] !== '1'))
    .map(id => byId.get(id)!)
}

export function materialIds(content: CmsContent, slug: string, editing = false) {
  return selectedMaterials(content, slug, editing).map(item => item.id)
}

export type Placement = {
  slug: string
  titleKey: string
  status: 'visible' | 'hidden' | 'block-hidden' | 'page-hidden' | 'page-deleted'
  local: boolean
}

export function materialInventory(content: CmsContent) {
  const inventory = materialSources(content).map(item => ({
    ...item, deleted: content[materialDeletedKey(item.id)] === '1', uses: [] as Placement[],
  }))
  const byId = new Map(inventory.map(item => [item.id, item]))
  // Include inactive pages and trashed materials so restoring either is predictable.
  for (const page of printCatalog(content, 'all')) {
    const { slug } = page
    const blockOff = !blockVisible(content, 'site.print.' + slug + '.blockOrder', 'materials')
    const placements = selectedMaterials(content, slug, true, materialSources(content, slug))
    for (const { id, local } of placements) {
      byId.get(id)?.uses.push({
        slug, local, titleKey: printTitleKey(page.id),
        status: page.deleted ? 'page-deleted' : page.hidden ? 'page-hidden' : blockOff ? 'block-hidden'
          : content[visibilityKey(slug, id)] === '1' ? 'hidden' : 'visible',
      })
    }
  }
  return inventory
}

export type MaterialDestination = {
  slug: string
  titleKey: string
  pageHidden: boolean
  blockHidden: boolean
  local: boolean
  selected: boolean
  hidden: boolean
}

// Inactive print types can be prepared in advance. Types in the trash retain
// their saved placements and are excluded from both the UI and writes.
export function materialDestinations(content: CmsContent, id?: string): MaterialDestination[] {
  return printCatalog(content, 'editor').map(({ id: pageId, slug, hidden }) => {
    const library = id ? materialLibrary(content, slug) : []
    const selected = !!id && selectedMaterials(content, slug, true, library).some(item => item.id === id)
    return {
      slug, titleKey: printTitleKey(pageId), pageHidden: hidden,
      blockHidden: !blockVisible(content, 'site.print.' + slug + '.blockOrder', 'materials'),
      local: library.some(item => item.id === id && item.local),
      selected, hidden: !!id && selected && content[visibilityKey(slug, id)] === '1',
    }
  })
}

export function placementChanges(content: CmsContent, id: string, destinations: MaterialDestination[]) {
  const changes: Record<string, string | undefined> = {}
  if (content[materialDeletedKey(id)] === '1' || !destinations.length) return changes
  const allowed = new Set(printCatalog(content, 'editor').map(page => page.slug))
  for (const { slug, selected, hidden } of destinations) {
    if (!allowed.has(slug)) continue
    // Keep trashed samples in the order, so restoring one also restores its slot.
    const previous = selectedMaterials(content, slug, true, materialSources(content, slug)).map(item => item.id)
    if (previous.includes(id) !== selected) {
      const next = selected ? [...previous, id] : previous.filter(item => item !== id)
      if (next.join(',').length > 4000) {
        throw new Error('В одном из выбранных видов печати слишком много материалов. Сократите список.')
      }
      Object.assign(changes, selectionChanges(slug, previous, next))
    }
    const key = visibilityKey(slug, id)
    if (selected && (content[key] === '1') !== hidden) changes[key] = hidden ? '1' : undefined
  }
  return changes
}

export type MaterialBatchMode = 'add' | 'remove' | 'replace' | 'hide' | 'show'
export type MaterialPatch = Record<string, string | undefined>

// Build a single order per page. Combining one patch per item would cause
// each successive order to overwrite the previous one.
export function planMaterialBatch(content: CmsContent, ids: string[], mode: MaterialBatchMode, targets: string[]) {
  const requested = new Set(ids)
  const selected = materialLibrary(content).filter(item => requested.has(item.id)).map(item => item.id)
  const selectedSet = new Set(selected)
  const pages = printCatalog(content, 'editor')
  const targetSet = new Set(targets)
  const hasTargets = pages.some(page => targetSet.has(page.slug))
  const changes: MaterialPatch = {}
  let added = 0, removed = 0, hidden = 0, shown = 0
  let overflow = ''
  const rows = pages.map(page => {
    const { slug } = page
    const sources = materialSources(content, slug)
    const previous = selectedMaterials(content, slug, true, sources).map(item => item.id)
    const existing = new Set(previous)
    const linked = selected.filter(id => existing.has(id))
    const missing = selected.filter(id => !existing.has(id))
    const concealed = linked.filter(id => content[visibilityKey(slug, id)] === '1')
    const checked = targetSet.has(slug)
    const attach = checked && (mode === 'add' || mode === 'replace')
    const detach = (checked && mode === 'remove') || (hasTargets && !checked && mode === 'replace')
    if ((attach && missing.length) || (detach && linked.length)) {
      const next = attach ? [...previous, ...missing] : previous.filter(id => !selectedSet.has(id))
      if (next.join(',').length > 4000) overflow = printTitleKey(page.id)
      Object.assign(changes, selectionChanges(slug, previous, next))
      if (attach) added += missing.length
      else removed += linked.length
    }
    if (checked && (mode === 'hide' || mode === 'show')) {
      for (const id of linked) {
        const key = visibilityKey(slug, id)
        if ((content[key] === '1') === (mode === 'hide')) continue
        changes[key] = mode === 'hide' ? '1' : undefined
        if (mode === 'hide') hidden++
        else shown++
      }
    }
    return {
      slug, titleKey: printTitleKey(page.id), checked, linked: linked.length, concealed: concealed.length,
      pageHidden: page.hidden, blockHidden: !blockVisible(content, 'site.print.' + slug + '.blockOrder', 'materials'),
      local: sources.some(item => item.local && selectedSet.has(item.id)),
      difference: attach ? missing.length : detach ? -linked.length : 0,
    }
  })
  return { rows, changes: overflow ? {} : changes, added, removed, hidden, shown, overflow }
}

export { applyCmsPatch as applyMaterialPatch } from './site-cms'

// The shared catalog can also be opened from page settings while a picker is
// open. Keep tentative choices, discard trashed IDs and include restored links.
export function currentChoices(initial: string[], choices: string[], placed: string[], library: Material[]) {
  const available = new Set(library.map(item => item.id))
  const known = new Set([...initial, ...choices])
  const removed = new Set(initial.filter(id => !placed.includes(id)))
  return [...choices.filter(id => available.has(id) && !removed.has(id)), ...placed.filter(id => !known.has(id))]
}

// Only change membership for the current page. Existing hidden selections
// retain their state, and re-adding a removed card makes it visible again.
export function selectionChanges(slug: string, previous: string[], next: string[]) {
  const before = new Set(previous)
  const after = new Set(next)
  const changes: Record<string, string | undefined> = { [materialOrder(slug)]: [...after].join(',') || undefined }
  for (const id of before) {
    if (!after.has(id)) {
      changes[selectionKey(slug, id)] = '0'
      changes[visibilityKey(slug, id)] = undefined
    }
  }
  for (const id of after) {
    if (!before.has(id)) {
      changes[selectionKey(slug, id)] = '1'
      changes[visibilityKey(slug, id)] = undefined
    }
  }
  return changes
}

export function matchesMaterial(query: string, title: string, description: string) {
  const clean = (value: string) => value.toLowerCase().replaceAll('ё', 'е')
  const haystack = clean(title + ' ' + description)
  // Match common Russian plurals and cases, e.g. «таблички» → «табличек».
  return clean(query).trim().split(/\s+/).every(word => {
    if (haystack.includes(word)) return true
    const stem = word.replace(/(ки|ка|ку|ке|ок|ек|ов|ей|ые|ая|ый|ой|и|ы|а|у|е)$/, '')
    return stem.length >= 5 && haystack.includes(stem)
  })
}
