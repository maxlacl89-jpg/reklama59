import { useCallback, useEffect, useReducer, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { readHhJobs, type HhJob } from './vacancies'
import { cms, defaultSnapshot, siteAdmin, PublishedSite, signedPhotos } from './site-cms'
import type { CmsContent } from './site-cms'

// The worker owns the public feed. Never persist its values in CMS drafts or rollbacks.
function useVacancyFeed(active: boolean) {
  const [jobs, setJobs] = useState<HhJob[]>()
  const [revision, refreshVacancies] = useReducer(value => value + 1, 0)
  useEffect(() => {
    if (!active) return
    let disposed = false
    let loading = false
    async function check() {
      if (loading) return
      loading = true
      try {
        const response = await fetch('/hh-feed/vacancies.json', { cache: 'no-store', signal: AbortSignal.timeout(4000) })
        const next = response.ok ? readHhJobs(await response.json()) : undefined
        if (next && !disposed) setJobs(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next)
      } catch {
        // A missing file on first start must not block local listings.
      } finally {
        loading = false
        if (!disposed) setJobs(previous => previous ?? [])
      }
    }
    void check()
    const refreshVisible = () => { if (!document.hidden) void check() }
    const timer = window.setInterval(refreshVisible, 60000)
    document.addEventListener('visibilitychange', refreshVisible)
    return () => {
      disposed = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshVisible)
    }
  }, [active, revision])
  return { hhJobs: jobs, refreshVacancies }
}

export function SitePublished({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const showVacancies = /^\/(career|company)\/?$/.test(pathname)
  const vacancies = useVacancyFeed(showVacancies)
  const [snapshot, setSnapshot] = useState(defaultSnapshot)
  const [loaded, setLoaded] = useState(!cms)
  const [failed, setFailed] = useState(false)
  const preview = new URLSearchParams(location.search).get('cms-preview') === 'draft'
  const refresh = useCallback(async () => {
    if (!cms) return
    try {
      const { data, error } = preview ? { data: (await siteAdmin('read')).draft, error: null } : await cms.rpc('cms_directions_public')
      if (error) throw error
      const content = data as CmsContent
      const urls = await signedPhotos(content)
      setSnapshot({ content, urls })
      setFailed(false)
    } catch (error) {
      setFailed(true)
      throw error
    } finally { setLoaded(true) }
  }, [preview])

  useEffect(() => {
    void refresh().catch(() => {})
    if (!preview || !cms) return
    const { data } = cms.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { setFailed(true); setSnapshot(defaultSnapshot) }
    })
    return () => data.subscription.unsubscribe()
  }, [refresh, preview])

  if (!loaded && !pathname.startsWith('/admin')) return <p className="p-6" role="status">Загрузка…</p>
  if (preview && failed) return <p role="alert">Черновик доступен после входа в админку.</p>
  return <PublishedSite.Provider value={{ ...snapshot, refresh, failed, ...vacancies }}>{children}</PublishedSite.Provider>
}
