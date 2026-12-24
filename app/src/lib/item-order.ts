import { allProjects, projectState } from './project-catalog'
import { DIRECTIONS } from '@/data/content'
import type { CmsContent } from './site-cms'

// Position is separate from identity. Keep new items and ignore stale or repeated IDs.
export function orderedIds(content: CmsContent, key: string, ids: string[]) {
  const saved = content[key]
  if (typeof saved !== 'string') return ids
  const rest = new Set(ids)
  return [...saved.split(',').filter(id => rest.delete(id)), ...rest]
}

export function orderedSlugs<T extends { slug: string }>(content: CmsContent, key: string, items: readonly T[]) {
  const byId = new Map(items.map(item => [item.slug, item]))
  return orderedIds(content, key, [...byId.keys()]).map(id => byId.get(id)!)
}

// Filtering (e.g. by press category) must leave the other cards in their slots.
export function moveInOrder(ids: string[], from: number, to: number, all = ids) {
  const next = ids.slice()
  next.splice(to, 0, ...next.splice(from, 1))
  if (all === ids) return next
  const included = new Set(ids)
  let i = 0
  return all.map(id => included.has(id) ? next[i++] : id)
}

export const projectGroupKey = (concepts: boolean) => concepts ? 'site.projects.conceptsOrder' : 'site.projects.order'

export function projectCatalog(content: CmsContent, includeInactive = false) {
  const projects = allProjects(content).filter(p => includeInactive || projectState(content, p.slug) === 'visible')
  return [false, true].flatMap(concepts => {
    const group = projects.filter(project => !!project.concept === concepts)
    return orderedSlugs(content, projectGroupKey(concepts), group)
  })
}

const directionIds = DIRECTIONS.map(item => item.slug)
export const navLists = {
  menu: { title: 'Главное меню', ids: ['company', 'directions', 'production', 'projects', 'excursions', 'career', 'articles', 'contacts'] },
  dropdown: { title: 'Подменю «Направления»', ids: directionIds },
  footerDirections: { title: 'Подвал · Направления', ids: directionIds },
  footerCompany: { title: 'Подвал · Компания', ids: ['company', 'projects', 'excursions', 'career', 'articles'] },
  footerContacts: { title: 'Подвал · Контакты', ids: ['phone', 'email', 'address', 'hours'] },
}
export type NavList = keyof typeof navLists
export const navOrderKey = (name: NavList) => 'site.shared.order.' + name

export function navIds(content: CmsContent, name: NavList) {
  return orderedIds(content, navOrderKey(name), navLists[name].ids)
}

export function navDirections(content: CmsContent, name: 'dropdown' | 'footerDirections' = 'dropdown') {
  return orderedSlugs(content, navOrderKey(name), DIRECTIONS)
}
