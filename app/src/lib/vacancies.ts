import { DEFAULT_CONTENT, type Vacancy } from '@/data/content'
import { textAt, type CmsContent } from './site-cms'
import { normalizeTextLink } from './text-links'

// Vacancy buttons must open an external posting, never a phone number or a page anchor.
export function vacancyLink(input: unknown) {
  const link = normalizeTextLink(input)
  if (!link || !/^https:\/\//i.test(link)) return
  const url = new URL(link)
  if (!url.hostname.includes('.') || (url.pathname === '/' && !url.search && !url.hash)) return
  if (/(^|\.)hh\.ru$/i.test(url.hostname) && !/^\/vacancy\/\d+\/?$/.test(url.pathname)) return
  if (url.href.length <= 2048) return url.href
}

export const vacancyOrderKey = 'site.career.order'
export const vacancyPrefix = 'site.content.career.items.'
export const vacancyFields = { title: 'Название вакансии', text: 'Описание вакансии', applyUrl: 'Ссылка на вакансию' }

export type HhJob = { id: string; title: string; text: string; archived: boolean }

export function readHhJobs(data: unknown): HhJob[] | undefined {
  if (!data || typeof data !== 'object' || !('employer' in data) || data.employer !== '927627' ||
      !('items' in data) || !Array.isArray(data.items)) return
  const valid = data.items.every(job => job && typeof job.id === 'string' && /^\d{1,15}$/.test(job.id)
    && typeof job.title === 'string' && job.title.trim() && typeof job.text === 'string'
    && typeof job.archived === 'boolean')
  if (valid) return data.items
}

export const excludedJobKey = (id: string) => 'site.career.exclude.' + id

function hhNumber(href?: string) {
  if (!href) return
  const url = new URL(href)
  if (/(^|\.)hh\.ru$/i.test(url.hostname)) return /^\/vacancy\/(\d+)\/?$/.exec(url.pathname)?.[1]
}

export function hhLink(job: Pick<HhJob, 'id'>) {
  return 'https://perm.hh.ru/vacancy/' + job.id
}

// Saved order is a list of stable CMS IDs. An HH posting can already have a manual card.
export function careerVacancies(content: CmsContent, items: Vacancy[] = DEFAULT_CONTENT.career.items, jobs: HhJob[] = []) {
  const order = content[vacancyOrderKey]
  const byId = new Map(jobs.map(job => [job.id, job]))
  const ids = typeof order === 'string'
    ? [...new Set(order.split(','))].filter(id => /^(?:0|[1-9]\d*)$/.test(id) ? !!items[Number(id)] :
        /^n[a-z0-9]{1,14}$/.test(id) || (id.startsWith('h') && byId.has(id.slice(1))))
    : items.map((_, index) => String(index))

  const linked = new Set<string>()
  const local = ids.filter(id => !id.startsWith('h'))
  for (const id of local) {
    const href = vacancyLink(textAt(content, vacancyPrefix + id + '.applyUrl', items[Number(id)]?.applyUrl ?? ''))
    const number = hhNumber(href)
    if (number) linked.add(number)
  }
  // Old drafts can omit a deleted built-in card without having an explicit exclusion.
  items.forEach((item, index) => {
    const number = hhNumber(vacancyLink(item.applyUrl))
    if (number && !local.includes(String(index))) linked.add(number)
  })
  const auto = jobs.filter(job => !linked.has(job.id) && content[excludedJobKey(job.id)] !== '1')
    .map(job => 'h' + job.id)
  const ordered = ids.filter(id => !id.startsWith('h') || auto.includes(id))
  const added = auto.filter(id => !ordered.includes(id))
  const result = typeof order === 'string' ? [...ordered, ...added] : [...added, ...ordered]

  const cards = result.map(id => {
    const original = items[Number(id)]
    const imported = id.startsWith('h') ? byId.get(id.slice(1)) : undefined
    const key = vacancyPrefix + id + '.'
    const defaultUrl = imported ? hhLink(imported) : original?.applyUrl ?? ''
    const applyUrl = textAt(content, key + 'applyUrl', defaultUrl)
    const href = vacancyLink(applyUrl)
    const hhId = imported?.id ?? hhNumber(href)
    const job = hhId ? byId.get(hhId) : undefined
    const defaults = {
      title: job?.title ?? original?.title ?? '',
      text: job?.text ?? original?.text ?? '',
      applyUrl: defaultUrl,
    }
    const title = textAt(content, key + 'title', defaults.title)
    const text = textAt(content, key + 'text', defaults.text)
    const hidden = content[key + 'hidden'] === '1'
    const archived = job?.archived ?? false
    return {
      id, key, path: 'career.items.' + id, title, text, applyUrl, href, defaults,
      hhId, synced: !!job, archived, hidden, visible: !hidden && !archived && !!title.trim(),
    }
  })
  return typeof order === 'string' ? cards : cards.sort((a, b) => Number(!!b.href) - Number(!!a.href))
}

export type CareerVacancy = ReturnType<typeof careerVacancies>[number]

export function vacancyKeysToRemove(content: CmsContent, id: string) {
  const prefixes = [vacancyPrefix + id + '.', 'site.content.company.vacancies.' + id + '.']
  return Object.keys(content).filter(key => prefixes.some(prefix =>
    key.startsWith(prefix) || (key.startsWith('site.type.') && key.includes('.' + prefix))))
}

// Keep any individually edited company summaries on their original cards.
export function companyVacancies(content: CmsContent, items?: Vacancy[], jobs?: HhJob[]) {
  const seen = new Set<string>()
  return careerVacancies(content, items, jobs).flatMap(card => {
    const id = card.hhId
    if (!card.visible || !card.synced || !id || seen.has(id) || content[excludedJobKey(id)] === '1') return []
    seen.add(id)
    const path = 'company.vacancies.' + card.id
    const prefix = 'site.content.' + path + '.'
    const custom = (field: 'title' | 'text') => typeof content[prefix + field] === 'string'
    return {
      ...card, href: hhLink({ id }),
      titlePath: (custom('title') ? path : card.path) + '.title',
      textPath: (custom('text') ? path : card.path) + '.text',
      title: textAt(content, prefix + 'title', card.title),
      text: textAt(content, prefix + 'text', card.text),
    }
  })
}
