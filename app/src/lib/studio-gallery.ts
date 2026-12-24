import { PROJECTS, type Project } from '@/data/content'
import { allProjects, projectState, retainSuppressed, visibleProjects } from './project-catalog'
import { studioServices } from '@/data/studio'
import { photoAt, textAt, type CmsContent, type CmsPhoto } from './site-cms'

export const studioOrderKey = 'site.studio.gallery.order'
export const studioKinds = ['concepts', 'cases'] as const

export function galleryCatalog(projects: Project[] = PROJECTS) {
  const studioTargets = [
    ...studioServices.map(service => ({ path: service.path, titleKey: service.titleKey })),
    ...projects.map(project => ({
      path: '/projects/' + project.slug,
      titleKey: 'site.content.projects.' + project.slug + '.title',
    })),
  ]

  const studioSources = [
    ...studioServices.flatMap(service => service.examples.map(({ image }, i) => ({
      id: 'art-' + image, kind: 'concepts' as const, path: service.path, project: undefined,
      titleKey: service.titleKey, labelKey: service.prefix + 'caption' + i, photoKey: service.prefix + 'image' + i,
    }))),
    ...projects.map(project => {
      const { slug, concept } = project
      const prefix = 'site.content.projects.' + slug + '.'
      return {
        project,
        id: 'project-' + slug, kind: concept ? 'concepts' as const : 'cases' as const, path: '/projects/' + slug,
        titleKey: prefix + 'title', labelKey: prefix + 'title', photoKey: prefix + 'cover',
      }
    }),
  ]

  return { studioTargets, studioSources }
}

export const { studioTargets, studioSources } = galleryCatalog()
export const availableGallery = (content: CmsContent) => galleryCatalog(visibleProjects(content))

export const studioWorkKey = (id: string) => 'site.studio.gallery.' + id + '.'

// A card may still own the old project's key after being pointed at another project.
// Re-adding that project needs a separate key so its edits and removal stay isolated.
export function newStudioWorkId(works: StudioWork[], sourceId?: string) {
  if (!sourceId) return 'work-' + Date.now().toString(36)
  let id = sourceId
  for (let n = 1; works.some(work => work.id === id); n++) id = 'slot' + n + '-' + sourceId
  return id
}

// Keep edited placements on sites that still use the original implicit order.
function initialOrder(content: CmsContent) {
  const edited = (id: string) => Object.keys(content).some(key => key.includes(studioWorkKey(id)))
  return [
    'art-poster', 'art-sprint', 'art-mug', 'project-goodlife',
    edited('project-harats') ? 'project-harats' : 'project-pulse',
    edited('art-metal') || content['site.studio.motion.image1'] ? 'art-metal' : 'project-orbita',
    'project-blogers', 'art-identity', 'art-sign', 'art-prints', 'project-may9', 'art-wayfinding',
  ].join(',')
}

// Project cards inherit the current cover, including a video. A deliberate
// still takes precedence even if its file matches the original motion poster.
export function projectPreviewVideo(content: CmsContent, project?: Project): CmsPhoto | undefined {
  if (!project) return
  const key = 'site.content.projects.' + project.slug + '.cover'
  const video = photoAt(content, key + '.video')
  if (video) return video
  const still = photoAt(content, key)
  if (project.motion && !still?.object && !still?.projectPhoto && !still?.originalPhoto) {
    return { motion: project.motion, alt: project.title, x: 50, y: 50 }
  }
}

export function studioGallery(content: CmsContent, includeInactive = false) {
  const { studioSources, studioTargets } = galleryCatalog(allProjects(content))
  const order = textAt(content, studioOrderKey, initialOrder(content))
  return [...new Set(order.split(','))].flatMap(id => {
    const sourceId = id.replace(/^slot\d+-/, '')
    const original = studioSources.find(item => item.id === sourceId)
    const root = studioWorkKey(id)
    if (!original && (!/^work-[a-z0-9]+$/.test(id) || !photoAt(content, root + 'photo')?.object)) return []
    const path = studioTargets.find(page => page.path === content[root + 'path'])?.path
      ?? original?.path ?? studioTargets[0].path
    if (!includeInactive && path.startsWith('/projects/') && projectState(content, path.slice(10)) !== 'visible') return []
    // The slot owns its overrides, but its inherited fields follow the selected project.
    // Two illustrations can share a service URL. Keep the exact one when unchanged.
    const source = original && original.path !== path ? studioSources.find(item => item.path === path) : original
    // Older entries keep their existing overrides until the first switch.
    // Switching back restores the photo, clip, text and typography for that source.
    const basePath = textAt(content, root + 'basePath', path)
    const key = source && path !== basePath ? root + 'by.' + source.id + '.' : root
    const kind = studioKinds.find(k => k === content[root + 'kind']) ?? source?.kind ?? 'concepts'
    const customPhoto = !!photoAt(content, key + 'photo')
    const video = photoAt(content, key + 'video') ?? (customPhoto ? undefined : projectPreviewVideo(content, source?.project))
    return [{ id, root, key, source, kind, path, customPhoto, video }]
  })
}

export function updatedStudioOrder(content: CmsContent, shown: StudioWork[], updated: string[]) {
  return retainSuppressed(studioGallery(content, true).map(work => work.id), shown.map(work => work.id), updated)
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
  return Object.keys(content).filter(key => key.startsWith(work.root)
    || (key.startsWith('site.type.') && key.includes('.' + work.root)))
}
