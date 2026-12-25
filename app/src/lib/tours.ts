import { speakers, tourGallery, tourKey, tours, type Speaker, type Tour } from '@/data/excursions'
import { textAt, type CmsContent, type CmsPatch } from './site-cms'
import { orderedIds } from './item-order'
import { blockIds, blockVisible } from './page-blocks'

export const tourOrderKey = 'site.excursions.order'
const originalIds = Object.keys(speakers) as Speaker[]
const extraKey = 'site.excursions.speakerExtras'
const removedKey = 'site.excursions.speakerRemoved'
export const overviewKey = 'site.excursions.speakerSelection'
export const speakerOrder = 'site.excursions.speakerOrder'
export const speakerPrefix = (id: Speaker) => 'site.speaker.' + id + '.'
export const speakerHidden = (content: CmsContent, id: Speaker) => content[speakerPrefix(id) + 'hidden'] === '1'
export const speakerVisibilityPatch = (id: Speaker, hidden: boolean): CmsPatch => ({
  [speakerPrefix(id) + 'hidden']: hidden ? '1' : undefined,
})

// Keep assignments intact, including when switching to a manual overview or reordering.
export function visibleSpeakers(content: CmsContent, assigned: Speaker[]) {
  return assigned.filter(id => !speakerHidden(content, id))
}

export const speakerInitials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map(s => s.charAt(0)).join('').toUpperCase() || '…'
export const customSpeakerField = /^site\.speaker\.sp-[a-f0-9]{12}\.(name|role|company|photo)$/

export function speakerCatalog(content: CmsContent) {
  const extras = [...blockIds(content, extraKey)].filter((id): id is Speaker => /^sp-[a-f0-9]{12}$/.test(id))
  const all = [...originalIds, ...extras]
  const removed = blockIds(content, removedKey)
  return { extras, ids: all.filter(id => !removed.has(id)), removed: all.filter(id => removed.has(id)) }
}

export function toggleSpeaker(ids: Speaker[], id: Speaker, show: boolean) {
  return show ? [...new Set([...ids, id])] : ids.filter(item => item !== id)
}

function readSpeakers(value: string, ids: Speaker[]) {
  const known = new Set<string>(ids)
  return [...new Set(value.split(','))].filter((id): id is Speaker => known.has(id))
}
const originals = new Map(tours.map(tour => [tour.slug, tour]))

// URLs, photos and text formatting belong to a slug, never to a list position.
export function tourDefaults(slug: string): Tour | undefined {
  if (originals.has(slug)) return originals.get(slug)
  if (!/^tour-[a-z0-9]{1,14}$/.test(slug)) return
  return {
    slug, title: '', cover: 'workshop', summary: '', description: '',
    steps: ['', '', ''], speakers: ['manager', 'coordinator'], gallery: tourGallery,
  }
}

export function tourList(content: CmsContent) {
  const { ids } = speakerCatalog(content)
  // A saved empty order means that the last card was deliberately removed.
  const order = textAt(content, tourOrderKey, tours.map(item => item.slug).join(','))
  return [...new Set(order.split(','))].flatMap(slug => {
    const defaults = tourDefaults(slug)
    if (!defaults) return []
    const key = tourKey(slug)
    const title = textAt(content, key + 'title', defaults.title).trim()
    const hidden = content[key + 'hidden'] === '1'
    const presenters = textAt(content, key + 'speakers', defaults.speakers.join(','))
    return [{
      ...defaults, key, title, hidden, visible: !hidden && !!title,
      speakers: readSpeakers(presenters, ids),
    }]
  })
}

export type TourCardData = ReturnType<typeof tourList>[number]

export function showsSpeakers(content: CmsContent, tour: TourCardData) {
  return tour.visible && blockVisible(content, tour.key + 'blockOrder', 'speakers')
}

// Missing selection keeps the original automatic union. An empty string is
// an explicit choice to show nobody. The old sort order is never a selection.
export function speakerOverview(content: CmsContent, cards = tourList(content)) {
  const { ids } = speakerCatalog(content)
  const visible = cards.filter(tour => showsSpeakers(content, tour))
  const selected = content[overviewKey]
  const automatic = typeof selected !== 'string'
  const chosen = automatic ? ids.filter(id => visible.some(t => t.speakers.includes(id))) : readSpeakers(selected, ids)
  return { automatic, visible, ids: orderedIds(content, speakerOrder, chosen) as Speaker[] }
}

export function speakerAssignments(content: CmsContent, id: Speaker, slugs: Set<string>, onOverview: boolean): CmsPatch {
  const cards = tourList(content)
  const overview = speakerOverview(content, cards)
  const patch: CmsPatch = {}
  const catalog = speakerCatalog(content)
  if (!catalog.ids.includes(id)) patch[extraKey] = [...catalog.extras, id].join(',')
  for (const card of cards) {
    const show = slugs.has(card.slug)
    if (show !== card.speakers.includes(id)) patch[card.key + 'speakers'] = toggleSpeaker(card.speakers, id, show).join(',')
  }
  const wouldShow = overview.visible.some(card => slugs.has(card.slug))
  if (overview.automatic ? wouldShow !== onOverview : overview.ids.includes(id) !== onOverview) {
    patch[overviewKey] = toggleSpeaker(overview.ids, id, onOverview).join(',')
  }
  return patch
}

export function removeSpeaker(content: CmsContent, id: Speaker, remove: boolean): CmsPatch {
  const { removed } = speakerCatalog(content)
  // Restoring a profile should never silently reassign it to a programme.
  const patch: CmsPatch = { [removedKey]: toggleSpeaker(removed, id, remove).join(',') || undefined }
  if (remove) {
    for (const tour of tourList(content)) {
      if (tour.speakers.includes(id)) patch[tour.key + 'speakers'] = toggleSpeaker(tour.speakers, id, false).join(',')
    }
    if (typeof content[overviewKey] === 'string') patch[overviewKey] = toggleSpeaker(speakerOverview(content).ids, id, false).join(',')
  }
  return patch
}

export function tourKeysToRemove(content: CmsContent, slug: string) {
  const prefix = tourKey(slug)
  return Object.keys(content).filter(key => key.startsWith(prefix)
    || (key.startsWith('site.type.') && key.includes('.' + prefix)))
}

