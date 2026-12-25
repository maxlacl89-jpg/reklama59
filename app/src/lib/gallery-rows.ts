import { galleryLayout } from './project-media'
import type { CmsContent, CmsPatch } from './site-cms'

export type GalleryMode = 'auto' | 'one' | 'two'
export type GalleryRow = {
  start: number
  size: 1 | 2
  layout: ReturnType<typeof galleryLayout>[number] | 'full' | 'paired'
}

function mode(value: CmsContent[string] | undefined): GalleryMode {
  return value === 'one' || value === 'two' ? value : 'auto'
}

// An absent value uses the responsive CSS spacing. Zero is an explicit choice.
export function gallerySpacing(content: CmsContent, prefix: string) {
  function gap(name: string, max: number) {
    const key = prefix + name
    const raw = content[key]
    const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Math.min(Number(raw), max) : undefined
    return { key, max, value }
  }
  return { row: gap('rowGap', 160), column: gap('columnGap', 96) }
}

// Widths follow stable media IDs through drag, replacement, save and publication.
// Calculate the automatic rows before applying overrides so editing one row
// doesn't restart the landscape rhythm or move other pairs further down.
export function galleryRows(content: CmsContent, prefix: string, items: { key: string; portrait: boolean }[]) {
  const presetKey = prefix + 'layout'
  const preset = mode(content[presetKey])
  const keys = items.map(item => item.key + '.layout')
  const overrides = keys.map(key => mode(content[key]))
  const auto = galleryLayout(items.map(item => item.portrait))
  const rows: GalleryRow[] = []
  for (let start = 0; start < items.length;) {
    const choice = overrides[start] === 'auto' ? preset : overrides[start]
    let layout: GalleryRow['layout'] = auto[start]
    if (choice !== 'auto') {
      layout = choice === 'two' && overrides[start + 1] === overrides[start] ? 'paired' : 'full'
    } else if (layout === 'half' || layout === 'portrait') {
      if (overrides[start + 1] !== 'auto' || auto[start + 1] !== layout) {
        layout = layout === 'portrait' ? 'single' : 'wide'
      }
    }
    const size = layout === 'paired' || layout === 'half' || layout === 'portrait' ? 2 : 1
    rows.push({ start, size, layout })
    start += size
  }
  return { rows, keys, presetKey, preset, overrides, custom: overrides.some(value => value !== 'auto') }
}

type Gallery = ReturnType<typeof galleryRows>

export function setGalleryMode(gallery: Gallery, choice: GalleryMode): CmsPatch {
  const patch: CmsPatch = { [gallery.presetKey]: choice === 'auto' ? undefined : choice }
  for (const key of gallery.keys) patch[key] = undefined
  return patch
}

export function setGalleryRow({ rows, keys, overrides }: Gallery, index: number, choice: 'one' | 'two'): CmsPatch {
  const row = rows[index]
  if (!row) return {}
  const { start, size } = row
  if (choice === 'one') {
    return Object.fromEntries(keys.slice(start, start + size).map(key => [key, 'one']))
  }
  if (keys.length < 2) return {}
  // The final unpaired item can join its predecessor. Preserve the order, even
  // when the chosen neighbour was part of a different pair.
  const left = Math.min(start, keys.length - 2)
  const patch: CmsPatch = { [keys[left]]: 'two', [keys[left + 1]]: 'two' }
  const previous = rows.find(item => item.start === left - 1)
  if (previous && (previous.size === 2 || overrides[left - 1] === 'two')) patch[keys[left - 1]] = 'one'
  if (size === 1 && rows[index + 1]?.size === 2) patch[keys[left + 2]] = 'one'
  return patch
}
