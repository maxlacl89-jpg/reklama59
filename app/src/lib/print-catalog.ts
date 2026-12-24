import { printOrderKey, printTypes, samples, type PrintType } from '@/data/printing'
import { orderedIds } from './item-order'
import type { CmsContent } from './site-cms'

// Built-in cards keep their original numeric field IDs and saved positions.
// Custom cards use their permanent URL slug, even after a rename.
export const printStateKey = (slug: string) => 'site.print.' + slug + '.state'
export const printSamplesKey = (slug: string) => 'site.print.' + slug + '.samples'
export const customPrintSlug = /^p-[a-z0-9-]{1,48}$/
export const sampleIds = Object.keys(samples) as PrintType['materials']

export function newPrintSlug(content: CmsContent, name: string) {
  const latin = 'a b v g d e e zh z i y k l m n o p r s t u f kh ts ch sh sch _ y _ e yu ya'.split(' ')
  const base = name.toLowerCase().replace(/[а-яё]/g, c => latin['абвгдеёжзийклмнопрстуфхцчшщъыьэюя'.indexOf(c)].replace('_', ''))
    .replace(/[^a-z0-9]+/g, '-').slice(0, 38).replace(/^-|-$/g, '') || 'print'
  let slug = 'p-' + base
  for (let n = 2; printSamplesKey(slug) in content; n++) slug = 'p-' + base + '-' + n
  return slug
}

export function printTemplate(slug: string, materials: PrintType['materials']): PrintType {
  return {
    slug, materials, about: '', guide: 'Что подготовить для расчёта',
    tips: [
      ['Размер и тираж', 'Укажите ширину и высоту готового изделия и количество экземпляров.'],
      ['Место размещения', 'Расскажите, где будет находиться изделие и как долго оно должно прослужить.'],
      ['Макет', 'Приложите файл для печати или пример того, что хотите получить.'],
    ],
  }
}

export function printDefinition(content: CmsContent, slug: string) {
  const original = printTypes.find(type => type.slug === slug)
  if (original) return original
  const saved = content[printSamplesKey(slug)]
  if (!customPrintSlug.test(slug) || typeof saved !== 'string') return
  const ids = [...new Set(saved.split(','))].filter((id): id is keyof typeof samples => Object.hasOwn(samples, id))
  return printTemplate(slug, ids)
}

export function printCatalog(content: CmsContent, mode: 'public' | 'editor' | 'all' = 'public') {
  const pages = new Map(printTypes.map((page, index) => [String(index), page]))
  for (const key of Object.keys(content)) {
    if (!key.startsWith('site.print.p-') || !key.endsWith('.samples')) continue
    const slug = key.slice('site.print.'.length, -'.samples'.length)
    const page = printDefinition(content, slug)
    if (page) pages.set(slug, page)
  }
  return orderedIds(content, printOrderKey, [...pages.keys()]).flatMap(id => {
    const page = pages.get(id)!
    const state = content[printStateKey(page.slug)]
    const hidden = state === 'hidden'
    const deleted = state === 'deleted'
    if ((mode !== 'all' && deleted) || (mode === 'public' && hidden)) return []
    return [{ ...page, id, hidden, deleted }]
  })
}
