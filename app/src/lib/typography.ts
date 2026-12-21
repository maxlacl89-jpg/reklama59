import { createContext, useContext, useMemo, type CSSProperties } from 'react'
import { useSiteSnapshot, type CmsContent } from './site-cms'
import { normalizeTextLink } from './text-links'

// A field can share its text across the site while keeping different styles in cards and menus.
export const TextPlacement = createContext('')
export function typeKey(field: string, placement = '') {
  return 'site.type.' + (placement ? placement + '.' : '') + field
}

const siteFonts = {
  'Makro XM': '"Makro XM", Manrope, sans-serif',
  Manrope: 'Manrope, Arial, sans-serif',
  Unbounded: 'Unbounded, Manrope, sans-serif',
}
const systemFonts = {
  Arial: 'Arial, sans-serif',
  Verdana: 'Verdana, sans-serif',
  Tahoma: 'Tahoma, sans-serif',
  Georgia: 'Georgia, serif',
  'Times New Roman': '"Times New Roman", serif',
  'Courier New': '"Courier New", monospace',
}
export const fontFamilies = { ...siteFonts, ...systemFonts }
export const fontGroups = [
  { label: 'Шрифты сайта', fonts: Object.entries(siteFonts) },
  { label: 'Системные шрифты', fonts: Object.entries(systemFonts) },
]

export const weights = [
  [100, 'Тонкое'], [200, 'Сверхлёгкое'], [300, 'Лёгкое'],
  [400, 'Обычное'], [500, 'Среднее'], [600, 'Полужирное'],
  [700, 'Жирное'], [800, 'Сверхжирное'], [900, 'Чёрное'],
] as const

export interface TextFormat {
  href?: string
  newTab?: boolean
  font?: keyof typeof fontFamilies
  size?: number
  unit?: 'px' | '%'
  weight?: number
  italic?: boolean
  color?: string
  letterSpacing?: number
  lineHeight?: number
  textAlign?: 'left' | 'center' | 'right' | 'justify'
}

export function isTextAlignment(value: unknown): value is NonNullable<TextFormat['textAlign']> {
  return value === 'left' || value === 'center' || value === 'right' || value === 'justify'
}

// Both controls use percentages of the font size so the settings scale on narrow screens.
export const spacingOptions = {
  letterSpacing: { min: -20, max: 50, step: 0.1, initial: 0, label: 'Межбуквенный' },
  lineHeight: { min: 70, max: 300, step: 1, initial: 140, label: 'Межстрочный' },
}

export type SpacingKey = keyof typeof spacingOptions
export function validSpacing(key: SpacingKey, value: unknown): value is number {
  const { min, max } = spacingOptions[key]
  return typeof value === 'number' && value >= min && value <= max &&
    Number.isInteger(key === 'letterSpacing' ? value * 10 : value)
}

export function availableWeights(font: TextFormat['font']) {
  if (font === 'Makro XM') return weights.filter(([n]) => n >= 300 && n !== 600)
  if (font === 'Manrope') return weights.filter(([n]) => n >= 200 && n <= 800)
  return weights
}

export function validSize(size: number, unit: TextFormat['unit']) {
  return Number.isInteger(size) && (unit === '%' ? size >= 25 && size <= 300 : size >= 8 && size <= 240)
}

export interface TextRange { start: number; end: number }
export interface TextRun extends TextRange { format: TextFormat }

function cleanFormat(input: unknown, fragment = false): TextFormat {
  if (!input || typeof input !== 'object') return {}
  const data = input as TextFormat
  const format: TextFormat = {}
  const href = fragment && normalizeTextLink(data.href)
  if (href) {
    format.href = href
    if (data.newTab === true && !/^(?:tel|mailto):/i.test(href)) format.newTab = true
  }
  if (typeof data.font === 'string' && Object.hasOwn(fontFamilies, data.font)) format.font = data.font
  if (weights.some(([value]) => value === data.weight)) format.weight = data.weight
  if (typeof data.size === 'number' && (data.unit === 'px' || data.unit === '%') && validSize(data.size, data.unit)) {
    format.size = data.size
    format.unit = data.unit
  }
  if (typeof data.italic === 'boolean') format.italic = data.italic
  if (validSpacing('letterSpacing', data.letterSpacing)) format.letterSpacing = data.letterSpacing
  if (!fragment && validSpacing('lineHeight', data.lineHeight)) format.lineHeight = data.lineHeight
  if (!fragment && isTextAlignment(data.textAlign)) format.textAlign = data.textAlign
  if (typeof data.color === 'string' && /^#[\da-f]{6}$/i.test(data.color)) format.color = data.color
  return format
}

// The existing CMS entry holds the block defaults and optional, non-overlapping UTF-16 ranges.
export function readTypography(raw: CmsContent[string] | undefined) {
  const runs: TextRun[] = []
  let data
  if (typeof raw === 'string') {
    try { data = JSON.parse(raw) } catch { /* Treat invalid data as unformatted text. */ }
  }
  if (Array.isArray(data?.runs)) {
    let cursor = 0
    for (const item of data.runs) {
      if (!Array.isArray(item)) continue
      const [start, end, properties] = item
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < cursor || end <= start || end > 8000) continue
      const format = cleanFormat(properties, true)
      if (!Object.keys(format).length) continue
      runs.push({ start, end, format })
      cursor = end
    }
  }
  return { block: cleanFormat(data), runs }
}

export function readFormat(raw: CmsContent[string] | undefined) {
  return readTypography(raw).block
}

export function textStyle(raw: CmsContent[string] | undefined): CSSProperties | undefined {
  return raw ? formatStyle(readFormat(raw)) : undefined
}

export function formatStyle(format: TextFormat, fragment = false): CSSProperties | undefined {
  if (!Object.keys(format).length) return
  const style: CSSProperties & { '--block-tracking'?: string; '--block-leading'?: number } = {}
  if (format.font) style.fontFamily = fontFamilies[format.font]
  // Tracking inherited in pixels from a display heading can overlap letters at smaller sizes.
  if (format.font || format.size) style.letterSpacing = fragment ? 'var(--block-tracking, normal)' : 'normal'
  if (format.size) {
    style.fontSize = String(format.size) + format.unit
    style.lineHeight = fragment ? 'var(--block-leading, normal)' : 'normal'
  }
  if (format.letterSpacing !== undefined) {
    style.letterSpacing = format.letterSpacing / 100 + 'em'
    if (!fragment) style['--block-tracking'] = style.letterSpacing
  }
  if (!fragment && format.lineHeight !== undefined) {
    style.lineHeight = format.lineHeight / 100
    style['--block-leading'] = style.lineHeight
  }
  if (!fragment && format.textAlign) {
    style.textAlign = format.textAlign
    // Let justified lines use the full measure, even in balanced display headings.
    if (format.textAlign === 'justify') style.textWrapStyle = 'auto'
  }
  if (format.weight) style.fontWeight = format.weight
  if (format.italic !== undefined) style.fontStyle = format.italic ? 'italic' : 'normal'
  if (format.color) style.color = format.color
  return style
}

export function useTextStyle(field: string) {
  const { content } = useSiteSnapshot()
  const key = typeKey(field, useContext(TextPlacement))
  const raw = content[key]
  const { block, runs } = useMemo(() => readTypography(raw), [raw])
  return { key, style: formatStyle(block), runs, raw }
}
