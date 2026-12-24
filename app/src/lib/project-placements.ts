import { DIRECTIONS, type Project } from '@/data/content'
import { studioServices } from '@/data/studio'
import { navDirections, orderedSlugs, projectCatalog } from './item-order'
import { blockVisible } from './page-blocks'
import { projectPrefix, projectState } from './project-catalog'
import { directionSliders, sliderMembership, sliderOrderKey, type SliderSource } from './project-slider'
import { textAt, type CmsContent, type CmsPatch } from './site-cms'

export const projectDirectionsKey = (slug: string) => 'site.project.' + slug + '.directions'
export const directionChoice = (slug: string) => 'direction-' + slug

export function directionOptions(content: CmsContent) {
  return navDirections(content).map(d => ({
    slug: d.slug, name: textAt(content, 'card.' + d.slug + '.title', d.menu).trim() || d.menu,
  }))
}

// Start from the original categories, never from a curated slider's current
// contents. Removing a slide must not recategorize the underlying project.
export function projectDirections(content: CmsContent, project: Project) {
  const saved = content[projectDirectionsKey(project.slug)]
  const ids = typeof saved === 'string' ? new Set(saved.split(',')) : undefined
  const label = textAt(content, projectPrefix(project.slug) + 'category', project.category).trim().toLowerCase()
  return DIRECTIONS.filter(d => ids ? ids.has(d.slug) :
    d.projectSlugs.includes(project.slug) || (d.slug === 'design' && project.concept) ||
    [d.title, d.menu, textAt(content, 'card.' + d.slug + '.title', '')].some(name => label && name.trim().toLowerCase() === label)
  ).map(d => d.slug)
}

export function matchesDirection(directions: string[], filter: string) {
  return !filter || (filter === 'none' ? !directions.length : directions.includes(filter))
}

export function projectSliders(content: CmsContent) {
  function entry(name: string, slider: SliderSource, prefix: string, block = 'projects') {
    return {
      name, key: sliderOrderKey(slider), ids: sliderMembership(slider, content),
      hidden: !blockVisible(content, prefix + 'blockOrder', block),
    }
  }
  return {
    main: [
      entry('Главная · Выбранные проекты', 'home', 'site.home.', 'featured'),
      entry('Компания', 'company', 'site.company.'),
      entry('Все направления', directionSliders.get('directions')!, 'site.directions.'),
    ],
    directions: directionOptions(content).map(({ slug, name }) => ({
      slug, ...entry(name, directionSliders.get(directionChoice(slug))!, 'site.direction.' + slug + '.'),
    })),
    studio: orderedSlugs(content, 'site.studio.serviceOrder', studioServices).map(service =>
      entry(textAt(content, service.titleKey, service.name).trim() || service.name, service, service.prefix, 'portfolio')),
  }
}

export type ProjectSliders = ReturnType<typeof projectSliders>
export function allSliders(groups: ProjectSliders) {
  return [...groups.main, ...groups.directions, ...groups.studio]
}

// Unset means "leave each project's own choice alone" (including partial selections).
export type PlacementEdits = Record<string, boolean | undefined>

export function planPlacements(content: CmsContent, selected: string[], edits: PlacementEdits, groups = projectSliders(content)) {
  const wanted = new Set(selected)
  const projects = projectCatalog(content, true).filter(p => wanted.has(p.slug) && projectState(content, p.slug) !== 'deleted')
  const ids = projects.map(p => p.slug)
  const changes: CmsPatch = {}
  let added = 0, removed = 0
  const overflow: string[] = []
  const counts = new Map<string, number>()
  for (const project of projects) {
    const current = new Set(projectDirections(content, project))
    const next = new Set(current)
    for (const { slug } of groups.directions) {
      const key = directionChoice(slug)
      if (current.has(slug)) counts.set(key, (counts.get(key) ?? 0) + 1)
      if (edits[key] === true && !current.has(slug)) { next.add(slug); added++ }
      if (edits[key] === false && next.delete(slug)) removed++
    }
    const value = [...next].join(',')
    if (value !== [...current].join(',')) changes[projectDirectionsKey(project.slug)] = value
  }
  for (const slider of allSliders(groups)) {
    const { key } = slider
    const members = new Set(slider.ids)
    const existing = ids.filter(slug => members.has(slug))
    counts.set(key, existing.length)
    if (edits[key] === undefined) continue
    if (edits[key]) {
      if (existing.length === ids.length) continue
      ids.forEach(slug => members.add(slug))
      added += ids.length - existing.length
    } else {
      if (!existing.length) continue
      existing.forEach(slug => members.delete(slug))
      removed += existing.length
    }
    const order = [...members].join(',')
    if (order.length > 4000) overflow.push(slider.name)
    changes[key] = order
  }
  return { changes: overflow.length ? {} : changes, counts, added, removed, overflow, projects }
}
