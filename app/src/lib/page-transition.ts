import type { CmsContent, CmsPatch } from './site-cms'

// Preserve the original 840 ms sweep, peak tint alpha (#9c) and lens strength.
export const defaultCurtain = {
  enabled: true, speed: 100, width: 65, ribs: 16,
  color: '#203cfc', transparency: 39, refraction: 100,
}
export type CurtainSettings = typeof defaultCurtain
export const curtainRanges = {
  speed: { min: 50, max: 200, step: 5 },
  width: { min: 30, max: 100, step: 1 },
  ribs: { min: 6, max: 32, step: 1 },
  transparency: { min: 0, max: 100, step: 1 },
  refraction: { min: 0, max: 200, step: 1 },
}

export function curtainColor(raw: unknown) {
  if (typeof raw !== 'string') return
  const hex = raw.trim().replace(/^#/, '')
  if (/^[0-9a-f]{6}$/i.test(hex)) return '#' + hex.toLowerCase()
}

export function readCurtain(content: CmsContent): CurtainSettings {
  function number(key: keyof typeof curtainRanges) {
    const raw = content['site.curtain.' + key]
    const { min, max, step } = curtainRanges[key]
    const value = typeof raw === 'string' && raw.trim() ? Number(raw) : NaN
    return value >= min && value <= max && (value - min) % step === 0 ? value : defaultCurtain[key]
  }
  return {
    enabled: content['site.curtain.enabled'] !== '0',
    speed: number('speed'), width: number('width'), ribs: number('ribs'),
    color: curtainColor(content['site.curtain.color']) ?? defaultCurtain.color,
    transparency: number('transparency'), refraction: number('refraction'),
  }
}

export function curtainPatch(settings: CurtainSettings): CmsPatch {
  const color = curtainColor(settings.color)
  const patch: CmsPatch = {
    'site.curtain.enabled': settings.enabled ? undefined : '0',
    'site.curtain.color': color === defaultCurtain.color ? undefined : color,
  }
  for (const key of Object.keys(curtainRanges) as (keyof typeof curtainRanges)[]) {
    patch['site.curtain.' + key] = settings[key] === defaultCurtain[key] ? undefined : String(settings[key])
  }
  return patch
}

export const curtainDuration = (speed: number) => Math.round(840 * 100 / speed)

// Both the live transition and the editor's miniature use the same timing and optics.
export function curtainVariables({ speed, width, ribs, color, transparency }: Pick<CurtainSettings,
  'speed' | 'width' | 'ribs' | 'color' | 'transparency'>) {
  const tint = parseInt(color.slice(1), 16)
  return {
    '--glass-rgb': [tint >> 16, (tint >> 8) & 255, tint & 255].join(' '),
    '--glass-opacity': String((100 - transparency) / 100),
    '--glass-duration': curtainDuration(speed) + 'ms',
    '--glass-width': width + '%',
    '--glass-rib': (100 / ribs) + '%',
    '--glass-blend': (16.3 * width / (200 + width)) + '%',
  }
}

type Page = { pathname: string; search: string; hash: string }
type Action = 'PUSH' | 'REPLACE' | 'POP'

function skipPage({ pathname, search, hash }: Page) {
  if (/^\/(?:admin|cart|checkout|production\/(?:metal|advertising))(?:\/|$)/i.test(pathname)) return true
  // The old product links still redirect to a catalog.
  return /^\/production\/?$/i.test(pathname) &&
    (hash === '#metal' || hash === '#advertising' || new URLSearchParams(search).has('product'))
}

export function transitionDirection(from: Page, to: Page, action: Action, delta: number) {
  const before = from.pathname.replace(/\/+$/, '')
  const after = to.pathname.replace(/\/+$/, '')
  if (before === after || skipPage(from) || skipPage(to)) return null
  if (action === 'POP') return delta > 0 ? 'forward' : 'back'
  return action === 'REPLACE' || before.startsWith(after + '/') ? 'back' : 'forward'
}
