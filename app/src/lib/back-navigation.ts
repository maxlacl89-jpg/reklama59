type Visit = { key: string; pathname: string; search: string; hash: string }
type Action = 'PUSH' | 'REPLACE' | 'POP'

// Only go back through entries observed by this site, never into login or another origin.
export function visit(history: Visit[], location: Visit, action: Action) {
  const { key, pathname, search, hash } = location
  const entry = { key, pathname, search, hash }
  const last = history.at(-1)
  if (last?.key === key && last.pathname === pathname && last.search === search && last.hash === hash) return history
  if (action === 'PUSH') return [...history.slice(-99), entry]
  if (action === 'REPLACE') return [...history.slice(0, -1), entry]
  const index = history.findIndex(page => page.key === key)
  return index < 0 ? [entry] : [...history.slice(0, index), entry]
}

function parentPath({ pathname, search }: Visit) {
  const [, section, slug, service] = pathname.split('/')
  if (!slug) return '/'
  if (section === 'directions') {
    if (slug === 'design' && service) return '/directions/design#studio-works'
    if (slug === 'print' && service) return '/directions/print#print-types'
    return '/directions'
  }
  if (section === 'production') return '/production'
  if (section === 'excursions') return '/excursions'
  if (section === 'articles' || section === 'projects') {
    const key = section === 'articles' ? 'category' : 'direction'
    const filter = new URLSearchParams(search).get(key)
    return '/' + section + (filter ? '?' + new URLSearchParams({ [key]: filter }) : '')
  }
  return '/'
}

export function backTarget(history: Visit[]) {
  const current = history[history.length - 1]
  for (let i = history.length - 2; i >= 0; i--) {
    const previous = history[i]
    if (previous.pathname.replace(/\/$/, '') === current.pathname.replace(/\/$/, '')) continue
    return { to: previous.pathname + previous.search + previous.hash, delta: i - history.length + 1 }
  }
  return { to: parentPath(current), delta: 0 }
}
