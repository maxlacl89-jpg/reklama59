import { speakers, tourGallery, tourKey, tours, type Speaker, type Tour } from '@/data/excursions'
import { textAt, type CmsContent } from './site-cms'

export const tourOrderKey = 'site.excursions.order'
export const speakerIds = Object.keys(speakers) as Speaker[]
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
  // A saved empty order means that the last card was deliberately removed.
  const order = textAt(content, tourOrderKey, tours.map(item => item.slug).join(','))
  return [...new Set(order.split(','))].flatMap(slug => {
    const defaults = tourDefaults(slug)
    if (!defaults) return []
    const key = tourKey(slug)
    const title = textAt(content, key + 'title', defaults.title).trim()
    const hidden = content[key + 'hidden'] === '1'
    const presenters = textAt(content, key + 'speakers', defaults.speakers.join(',')).split(',')
    return [{
      ...defaults, key, title, hidden, visible: !hidden && !!title,
      speakers: [...new Set(presenters)].filter((id): id is Speaker => Object.hasOwn(speakers, id)),
    }]
  })
}

export type TourCardData = ReturnType<typeof tourList>[number]

export function tourKeysToRemove(content: CmsContent, slug: string) {
  const prefix = tourKey(slug)
  return Object.keys(content).filter(key => key.startsWith(prefix)
    || (key.startsWith('site.type.') && key.includes('.' + prefix)))
}

