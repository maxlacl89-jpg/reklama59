import { DIRECTIONS } from '@/data/content'
import { orderedIds } from './item-order'
import { blockIds } from './page-blocks'
import type { CmsContent, CmsPatch } from './site-cms'

// Keep the original text, typographic overrides and sort IDs of both templates.
const companySteps = [
  ['site.company.studio', 'site.company.processPhoto2'],
  ['site.company.workshop', 'site.company.processPhoto0'],
  ['site.company.installers', 'site.company.processPhoto1'],
]
export const extraStepField = /^site\.(company|direction\.[a-z0-9-]+)\.step\.s-[a-f0-9]{12}\.(title|text|photo)$/

export function workSteps(content: CmsContent, slug?: string) {
  const prefix = slug ? 'site.direction.' + slug + '.' : 'site.company.'
  const order = prefix + (slug ? 'stepOrder' : 'serviceOrder')
  const builtIn = slug ? (DIRECTIONS.find(d => d.slug === slug)?.guide?.steps ?? []).map((_, i) => String(i))
    : companySteps.map(([key]) => key)
  const extras = [...blockIds(content, order + '.extras')].filter(id => /^s-[a-f0-9]{12}$/.test(id))
  const hidden = blockIds(content, order + '.hidden')
  const removed = blockIds(content, order + '.removed')
  const ids = orderedIds(content, order, [...builtIn, ...extras])
  const steps = ids.map(id => {
    const base = prefix + 'step.' + id + '.'
    const original = !slug && companySteps.find(([key]) => key === id)
    return {
      id, title: original ? id : base + 'title', text: original ? id + 'Note' : base + 'text',
      photo: slug ? '' : original ? original[1] : base + 'photo',
      hidden: hidden.has(id), removed: removed.has(id),
    }
  })
  return { order, prefix, ids, steps, extras }
}
export type Steps = ReturnType<typeof workSteps>

export function addWorkStep(list: Steps, title: string, text: string) {
  const id = 's-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), n => n.toString(16).padStart(2, '0')).join('')
  const order = [...list.ids, id].join(',')
  if (!title.trim() || order.length > 4000) return
  const prefix = list.prefix + 'step.' + id + '.'
  return {
    [list.order]: order, [list.order + '.extras']: [...list.extras, id].join(','),
    [prefix + 'title']: title.trim(), [prefix + 'text']: text.trim(),
  }
}

export function setStepState(list: Steps, id: string, state: 'show' | 'hide' | 'remove'): CmsPatch {
  const patch: CmsPatch = {}
  for (const flag of ['hidden', 'removed'] as const) {
    const ids = list.steps.filter(s => s.id !== id && s[flag]).map(s => s.id)
    if ((flag === 'hidden' && state === 'hide') || (flag === 'removed' && state === 'remove')) ids.push(id)
    patch[list.order + '.' + flag] = ids.join(',') || undefined
  }
  return patch
}
