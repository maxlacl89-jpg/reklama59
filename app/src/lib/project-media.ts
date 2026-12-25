import type { Project } from '@/data/content'
import { allProjects, projectState } from './project-catalog'
import { studioServices } from '@/data/studio'
import { directionSliders, projectSlides, type SliderSource } from './project-slider'
import { photoAt, type CmsContent, type CmsPhoto } from './site-cms'
import {
  fields, heroCards, heroPlacement, homeDirectionPhoto, homeDirections, mediaVideoKey,
  photoProject, placementVideo, projectCase, projectGallery, resolveProjectPhoto,
} from './site-fields'
import { studioGallery } from './studio-gallery'

// Never split a pair of tall photographs or change the editor's saved order.
// Landscape runs keep the existing wide / half / half rhythm.
export function galleryLayout(portraits: boolean[]) {
  const layout: ('wide' | 'half' | 'portrait' | 'single')[] = []
  for (let start = 0; start < portraits.length;) {
    const portrait = portraits[start]
    let end = start + 1
    while (end < portraits.length && portraits[end] === portrait) end++
    if (portrait) {
      while (layout.length + 2 <= end) layout.push('portrait', 'portrait')
      if (layout.length < end) layout.push('single')
    } else {
      while (layout.length < end) {
        layout.push('wide')
        if (layout.length + 2 <= end) layout.push('half', 'half')
      }
    }
    start = end
  }
  return layout
}

// Copy IDs and framing only. A later edit or removal of the gallery block must
// never break the cover or persist temporary URLs or a nested navigation link.
export function galleryCover(content: CmsContent, key: string): CmsPhoto | undefined {
  const project = photoProject(key, content, true)
  if (!project || content[key] === '') return
  const video = photoAt(content, mediaVideoKey(key))
  if (video) return { ...video, gallerySource: key }
  const frame = photoAt(content, key)
  if (!frame && project.motion && key.endsWith('.images.0')) {
    return { motion: project.motion, alt: project.title, x: 50, y: 50, gallerySource: key }
  }
  const source = resolveProjectPhoto(content, '', key)
  if (!source) return
  const still = photoAt(content, source)
  const image = still?.object ? { object: still.object } : { originalPhoto: still?.originalPhoto ?? source }
  return {
    ...image, gallerySource: key, alt: frame?.alt || still?.alt || '',
    x: frame?.x ?? 50, y: frame?.y ?? 50,
  }
}

export function currentGalleryCover(content: CmsContent, data: ReturnType<typeof projectCase>, indices: number[]) {
  const video = photoAt(content, mediaVideoKey(data.coverKey))
  const cover = video ?? photoAt(content, data.coverKey)
  const original = cover?.originalPhoto ?? data.coverKey
  return indices.find(index => {
    const key = data.galleryPrefix + index
    if (cover?.gallerySource && !cover.projectPhoto && key !== cover.gallerySource) return false
    const candidate = galleryCover(content, key)
    if (!candidate) return false
    if (video) return video.motion ? video.motion === candidate.motion : video.object === candidate.object
    if (candidate.motion || photoAt(content, mediaVideoKey(key))) return false
    if (cover?.projectPhoto) return cover.projectPhoto === key
    if (cover?.object) return cover.object === candidate.object
    return candidate.originalPhoto && fields[original]?.value === fields[candidate.originalPhoto]?.value
  })
}

export type ProjectClip = {
  key: string
  project?: Project
  video: CmsPhoto
  label: string
}

const sliders: SliderSource[] = ['home', 'company', ...directionSliders.values(), ...studioServices]

// Read the current draft. Each placement stores a file ID, never a signed URL.
// The same file can belong to several projects, but only needs one tile per project.
export function projectClips(content: CmsContent) {
  const clips: ProjectClip[] = []
  const seen = new Set<string>()
  const visited = new Set<string>()
  function add(key: string, label: string, project?: Project, explicit?: CmsPhoto) {
    if (visited.has(key) || (!explicit && !content[key])) return
    visited.add(key)
    const video = explicit ?? (key.endsWith('.video') ? placementVideo(content, key.slice(0, -6), key) : photoAt(content, key))
    if (!video) return
    if (!video.motion && !video.object?.match(/\.(mp4|webm)$/i)) return
    const id = (project?.slug ?? '') + ':' + (video.object ?? video.motion)
    if (seen.has(id)) return
    seen.add(id)
    clips.push({ key, label, project, video })
  }
  const catalog = allProjects(content)
  const projects = catalog.filter(project => projectState(content, project.slug) === 'visible')
  const visible = new Set(projects.map(project => project.slug))
  for (const project of projects) {
    const data = projectCase(project)
    add(mediaVideoKey(data.coverKey), 'Обложка', project)
    projectGallery(data, content).indices.forEach((index, i) => {
      add(mediaVideoKey(data.galleryPrefix + index), 'Галерея · ' + (i + 1), project)
    })
    if (project.motion) {
      add('motion.' + project.motion, 'Встроенная анимация', project,
        { motion: project.motion, alt: project.title, x: 50, y: 50 })
    }
  }
  for (const slider of sliders) {
    for (const { project, videoKey } of projectSlides(slider, catalog)) {
      if (visible.has(project.slug)) add(videoKey, 'Слайдер', project)
      else visited.add(videoKey) // Don't relist a hidden slide under “other videos”.
    }
  }
  for (const work of studioGallery(content)) {
    add(work.key + 'video', 'Студия дизайна', projects.find(p => work.path === '/projects/' + p.slug))
  }
  for (const card of heroCards) {
    const { photoKey, project } = heroPlacement(card, content)
    if (visible.has(project.slug)) add(mediaVideoKey(photoKey), 'Первый экран', project)
    else visited.add(mediaVideoKey(photoKey))
  }
  for (const direction of homeDirections) {
    const key = homeDirectionPhoto(direction.slug)
    add(mediaVideoKey(key), direction.menu, photoProject(photoAt(content, key)?.projectPhoto, content))
  }
  for (const key of Object.keys(content)) {
    // Inactive studio overrides are retained for undo, not offered as live work.
    if (key.endsWith('.video') && !key.startsWith('site.project.') && !key.startsWith('site.content.projects.')
      && !key.startsWith('site.studio.gallery.')) {
      add(key, 'Другие блоки сайта')
    }
  }
  return clips
}
