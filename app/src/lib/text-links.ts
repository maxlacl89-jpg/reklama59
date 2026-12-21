import type { TextRange, TextRun } from './typography'

// Apply the same rules to pasted addresses and previously saved CMS values.
export function normalizeTextLink(input: unknown): string | undefined {
  if (typeof input !== 'string') return
  const raw = input.trim()
  if (!raw || raw.length > 2048 || /[\\<>"\p{Cc}]/u.test(raw)) return
  if (/^tel:/i.test(raw)) {
    const phone = raw.slice(4).replace(/[\s().-]/g, '')
    return /^\+?\d{3,20}$/.test(phone) ? 'tel:' + phone : undefined
  }
  if (/\s/.test(raw)) return
  if (/^[^/@:?#]+@[^/@:?#]+\.[^/@:?#]+$/.test(raw)) return normalizeTextLink('mailto:' + raw)
  if (/^mailto:/i.test(raw)) {
    if (/%0[ad]/i.test(raw)) return
    return /^mailto:[^/@:?#]+@[^/@:?#]+\.[^/@:?#]+(\?.*)?$/i.test(raw) ? raw : undefined
  }
  if (/^\/(?!\/)|^[?#].+/.test(raw)) return raw
  const address = /^[\p{L}\d.-]+\.[\p{L}\d-]{2,}(?::\d+)?(?:[/?#]|$)/u.test(raw) ? 'https://' + raw : raw
  if (address.length > 2048 || !/^https?:\/\/[^/]/i.test(address)) return
  try {
    const url = new URL(address)
    if (url.hostname && !url.username && !url.password) return address
  } catch { return }
}

export type TextLink = TextRange & { href: string; newTab?: boolean }

// A single link may span several colours, fonts or animated words.
export function textLinks(runs: TextRun[]) {
  const links: TextLink[] = []
  for (const { start, end, format: { href, newTab } } of runs) {
    if (!href) continue
    const previous = links.at(-1)
    if (previous?.end === start && previous.href === href && previous.newTab === newTab) previous.end = end
    else links.push({ start, end, href, newTab })
  }
  return links
}

// Keep built-in navigation, cards and buttons as a single interactive target.
export function insideControl(node: HTMLElement) {
  return !!node.closest('a,button,select,[role="button"],[role="link"],[data-no-text-link]')
}
