import type { CmsContent } from './site-cms'
import { textLinks } from './text-links'
import { availableWeights, readTypography, type TextFormat, type TextRange, type TextRun } from './typography'

type Raw = CmsContent[string] | undefined

// Windows includes a trailing space on double click. Keep the surrounding spacing unstyled.
export function trimSelection(text: string, range?: TextRange): TextRange | undefined {
  if (!range || range.start === range.end) return
  const fragment = text.slice(range.start, range.end)
  const start = range.start + fragment.length - fragment.trimStart().length
  const end = range.start + fragment.trimEnd().length
  if (end > start) return { start, end }
}

// Fill the gaps so changing one attribute never wipes other formatting inside a selection.
export function segments(runs: TextRun[], start: number, end: number) {
  const result: TextRun[] = []
  let cursor = start
  for (const run of runs) {
    if (run.end <= start) continue
    if (run.start >= end) break
    if (cursor < run.start) result.push({ start: cursor, end: run.start, format: {} })
    cursor = Math.min(end, run.end)
    result.push({ start: Math.max(start, run.start), end: cursor, format: run.format })
  }
  if (cursor < end) result.push({ start: cursor, end, format: {} })
  return result
}

function serialize(block: TextFormat, runs: TextRun[]) {
  const packed: [number, number, TextFormat][] = []
  for (const { start, end, format } of runs) {
    if (end <= start) continue
    const style = JSON.stringify(format)
    if (style === '{}') continue
    const prev = packed.at(-1)
    if (prev && prev[1] === start && JSON.stringify(prev[2]) === style) prev[1] = end
    else packed.push([start, end, format])
  }
  const value = JSON.stringify(packed.length ? { ...block, runs: packed } : block)
  return value === '{}' ? undefined : value
}

export function selectionFormat(raw: Raw, selection?: TextRange): TextFormat {
  const { block, runs } = readTypography(raw)
  if (!selection) return block
  const parts = segments(runs, selection.start, selection.end)
  const shared: TextFormat = { ...parts[0]?.format }
  for (const { format } of parts) {
    for (const key of Object.keys(shared) as (keyof TextFormat)[]) {
      if (format[key] !== shared[key]) delete shared[key]
    }
  }
  if (!shared.unit || !shared.size) { delete shared.unit; delete shared.size }
  return shared
}

function apply(format: TextFormat, patch: TextFormat | undefined): TextFormat {
  // Resetting visual styles should never unlink the selected words.
  if (!patch) return format.href ? { href: format.href, newTab: format.newTab } : {}
  const next = { ...format, ...patch }
  if (patch.font && next.weight) {
    const current = next.weight
    const options = availableWeights(patch.font)
    next.weight = (options.find(([n]) => n >= current) ?? options[options.length - 1])[0]
  }
  return next
}

export function updateFormat(raw: Raw, selection: TextRange | undefined, patch?: TextFormat) {
  const { block, runs } = readTypography(raw)
  if (!selection) return serialize(apply(block, patch), runs)
  const { start, end } = selection
  const before = runs.filter(r => r.start < start).map(r => ({ ...r, end: Math.min(start, r.end) }))
  const inside = segments(runs, start, end).map(r => ({ ...r, format: apply(r.format, patch) }))
  const after = runs.filter(r => r.end > end).map(r => ({ ...r, start: Math.max(end, r.start) }))
  return serialize(block, [...before, ...inside, ...after])
}

// A normal input event replaces a single contiguous range. The caret disambiguates repeated words.
export function rebaseFormat(raw: string, previous: string, next: string, caret?: number) {
  const { block, runs } = readTypography(raw)
  if (!runs.length || previous === next) return raw
  let start = 0
  const limit = Math.min(previous.length, next.length, caret ?? next.length)
  while (start < limit && previous[start] === next[start]) start++
  let from = previous.length
  let to = next.length
  while (from > start && to > start && previous[from - 1] === next[to - 1]) { from--; to-- }
  const delta = next.length - previous.length
  const result: TextRun[] = []
  for (const run of runs) {
    if (run.end <= start) result.push(run)
    else if (run.start >= from) result.push({ ...run, start: run.start + delta, end: run.end + delta })
    else if (run.start <= start && run.end >= from) result.push({ ...run, end: run.end + delta })
    else if (run.start < start) result.push({ ...run, end: start })
    else if (run.end > from) result.push({ ...run, start: to, end: run.end + delta })
  }
  const updated = serialize(block, result)
  if (to > start) {
    // Inserting at a colour/font boundary must not split a continuous link.
    const link = textLinks(runs).find(item => start === from
      ? item.start < start && from < item.end
      : item.start <= start && from <= item.end)
    if (link && !result.some(r => r.start <= start && r.end >= to && r.format.href === link.href)) {
      return updateFormat(updated, { start, end: to }, { href: link.href, newTab: link.newTab })
    }
  }
  return updated
}
