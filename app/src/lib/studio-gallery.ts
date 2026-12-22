import { PROJECTS } from '@/data/content'
import { studioServices } from '@/data/studio'
import { photoAt, textAt, type CmsContent } from './site-cms'

export const studioOrderKey = 'site.studio.gallery.order'
export const studioKinds = ['concepts', 'cases'] as const

export const studioTargets = [
  ...studioServices.map(service => ({ path: service.path, titleKey: service.titleKey })),
  ...PROJECTS.map(project => ({
    path: '/projects/' + project.slug,
    titleKey: 'site.content.projects.' + project.slug + '.title',
  })),
]

export const studioSources = [
  ...studioServices.flatMap(service => service.examples.map(({ image }, i) => ({
    id: 'art-' + image, kind: 'concepts' as const, path: service.path,
    titleKey: service.titleKey, labelKey: service.prefix + 'caption' + i, photoKey: service.prefix + 'image' + i,
  }))),
  ...PROJECTS.map(({ slug }) => {
    const prefix = 'site.content.projects.' + slug + '.'
    return {
      id: 'project-' + slug, kind: 'cases' as const, path: '/projects/' + slug,
      titleKey: prefix + 'title', labelKey: prefix + 'title', photoKey: prefix + 'cover',
    }
  }),
]

// Existing sites have no order field. An explicitly empty order means the gallery was cleared.
const initialOrder = [
  'art-poster', 'art-sprint', 'art-mug', 'project-goodlife',
  'project-harats', 'art-metal', 'project-blogers', 'art-identity',
  'art-sign', 'art-prints', 'project-may9', 'art-wayfinding',
]
export const studioWorkKey = (id: string) => 'site.studio.gallery.' + id + '.'

export function studioGallery(content: CmsContent) {
  const order = textAt(content, studioOrderKey, initialOrder.join(','))
  return [...new Set(order.split(','))].flatMap(id => {
    const source = studioSources.find(item => item.id === id)
    const key = studioWorkKey(id)
    if (!source && (!/^work-[a-z0-9]+$/.test(id) || !photoAt(content, key + 'photo')?.object)) return []
    const kind = studioKinds.find(k => k === content[key + 'kind']) ?? source?.kind ?? 'concepts'
    const path = studioTargets.find(page => page.path === content[key + 'path'])?.path
      ?? source?.path ?? studioTargets[0].path
    return [{ id, key, source, kind, path, customPhoto: !!photoAt(content, key + 'photo') }]
  })
}

export type StudioWork = ReturnType<typeof studioGallery>[number]

export function workDisplay(work: StudioWork, field: (name: string, fallback?: string) => string) {
  const { source, key } = work
  const title = field(key + 'title', source ? field(source.titleKey) : '')
  const original = source ? field(source.photoKey) : ''
  // Keep the original crop until this placement gets its own photo or framing.
  const src = work.customPhoto ? field(key + 'photo', original.split('#cms=')[0]) : original
  return { title, src }
}

export function studioKeysToRemove(content: CmsContent, work: StudioWork) {
  return Object.keys(content).filter(key => key.startsWith(work.key)
    || (key.startsWith('site.type.') && key.includes('.' + work.key)))
}
