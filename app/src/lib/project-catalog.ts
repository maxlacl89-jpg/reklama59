import { PROJECTS, type Project } from '@/data/content'
import { textAt, type CmsContent } from './site-cms'

// Built-in projects keep their published IDs. A new project's ID never depends
// on its title or position, so moving and renaming it won't break links.
export const customSlug = /^p-[a-f0-9]{12}$/
export const projectStateKey = (slug: string) => 'site.project.' + slug + '.state'
export const projectKindKey = (slug: string) => 'site.project.' + slug + '.kind'
export const projectPrefix = (slug: string) => 'site.content.projects.' + slug + '.'
export const projectPath = (project: Project) => customSlug.test(project.slug)
  ? 'projects.' + project.slug : 'projects.items.' + PROJECTS.indexOf(project)

export function projectState(content: CmsContent, slug: string) {
  const value = content[projectStateKey(slug)]
  return value === 'hidden' || value === 'deleted' ? value : 'visible'
}

export function projectBySlug(content: CmsContent, slug: string): Project | undefined {
  if (!customSlug.test(slug)) return PROJECTS.find(p => p.slug === slug)
  const kind = content[projectKindKey(slug)]
  if (kind !== 'case' && kind !== 'concept') return
  const prefix = projectPrefix(slug)
  return {
    slug, concept: kind === 'concept',
    title: textAt(content, prefix + 'title', ''),
    client: textAt(content, prefix + 'client', ''),
    category: textAt(content, prefix + 'category', ''),
    text: textAt(content, prefix + 'text', ''),
    cover: '', images: [], tags: [],
  }
}

export function allProjects(content: CmsContent) {
  const projects = PROJECTS.slice()
  for (const key of Object.keys(content)) {
    if (!key.startsWith('site.project.') || !key.endsWith('.kind')) continue
    const slug = key.split('.')[2]
    if (!customSlug.test(slug) || key !== projectKindKey(slug)) continue
    const project = projectBySlug(content, slug)
    if (project) projects.push(project)
  }
  return projects
}

export function visibleProjects(content: CmsContent) {
  return allProjects(content).filter(p => projectState(content, p.slug) === 'visible')
}

// Keep suppressed entries in their previous slots when the visible selection changes.
export function retainSuppressed(before: string[], shown: string[], updated: string[]) {
  const active = new Set(shown)
  let cursor = 0
  const order = before.flatMap(id => {
    if (!active.has(id)) return [id]
    return cursor < updated.length ? [updated[cursor++]] : []
  })
  return [...order, ...updated.slice(cursor)].join(',')
}
