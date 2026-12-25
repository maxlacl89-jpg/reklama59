import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { toast } from 'sonner'
import { readHhJobs, type HhJob } from './vacancies'
import { cms, defaultSnapshot, siteAdmin, PublishedSite, publishedPhotos, signedPhotos } from './site-cms'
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
  const [missingMedia, setMissingMedia] = useState(false)
  const request = useRef(0)
  const last = useRef({ json: '', time: 0 })
  const preview = new URLSearchParams(location.search).get('cms-preview') === 'draft'
  const refresh = useCallback(async (background = false) => {
    if (!cms) return
    const id = ++request.current
    try {
      const { data, error } = preview ? { data: (await siteAdmin('read')).draft, error: null } : await cms.rpc('cms_directions_public')
      if (error) throw error
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Не удалось загрузить страницу')
      if (id !== request.current) return
      const content = data as CmsContent
      const json = JSON.stringify(content)
      if (background && json === last.current.json && Date.now() - last.current.time < 3600000) return
      const { urls, missing } = preview ? { urls: await signedPhotos(content), missing: [] } : await publishedPhotos(content)
      if (id !== request.current) return
      // Only a complete response may skip the next refresh. Reuse an old URL
      // solely for the same object if the signing service is temporarily down.
      last.current = { json, time: missing.length ? 0 : Date.now() }
      setSnapshot(previous => {
        const next = { ...urls }
        for (const path of missing) if (previous.urls[path]) next[path] = previous.urls[path]
        return { content, urls: next }
      })
      setMissingMedia(missing.length > 0)
      setFailed(false)
    } catch (error) {
      if (id === request.current && !background) setFailed(true)
      throw error
    } finally { if (id === request.current) setLoaded(true) }
  }, [preview])

  useEffect(() => {
    void refresh().catch(() => {})
    if (!preview || !cms) return
    const { data } = cms.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') { request.current++; setFailed(true); setSnapshot(defaultSnapshot) }
    })
    return () => data.subscription.unsubscribe()
  }, [refresh, preview])

  useEffect(() => {
    if (!missingMedia || preview) return
    // Retry once per outage. Further attempts use the existing online/focus events.
    const timer = window.setTimeout(() => { void refresh(true).catch(() => {}) }, 8000)
    return () => window.clearTimeout(timer)
  }, [missingMedia, preview, refresh])

  // An open tab can outlive a publication or even an entire web container.
  // Never force a reload over unsaved work or form input.
  useEffect(() => {
    if (!cms || !loaded || (failed && preview)) return
    const bundle = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src')
    async function resume() {
      if (document.hidden || !navigator.onLine) return
      void refresh(true).catch(() => {})
      if (!bundle?.startsWith('/assets/')) return
      try {
        const response = await fetch('/index.html', { cache: 'no-store' })
        if (!response.ok) return
        const html = await response.text()
        if (html.includes('<div id="root"') && !html.includes(bundle)) {
          toast('Доступна новая версия сайта. Сохраните правки перед обновлением.', {
            id: 'site-update', duration: Infinity, closeButton: true,
            action: { label: 'Обновить', onClick: () => window.location.reload() },
          })
        }
      } catch { /* Keep the current tab usable during a restart. */ }
    }
    const restore = (event: PageTransitionEvent) => { if (event.persisted) void resume() }
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pageshow', restore)
    window.addEventListener('online', resume)
    return () => {
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('online', resume)
    }
  }, [loaded, failed, preview, refresh])

  if (!loaded && !pathname.startsWith('/admin')) return <p className="p-6" role="status">Загрузка…</p>
  if (preview && failed) return <p role="alert">Черновик доступен после входа в админку.</p>
  if (failed && snapshot === defaultSnapshot && !pathname.startsWith('/admin')) {
    return <main className="grid min-h-screen place-content-center gap-6 p-6 text-center">
      <h1 className="text-3xl font-semibold" role="alert">Не удалось загрузить страницу</h1>
      <button type="button" className="mx-auto rounded-full bg-black px-6 py-3 text-white"
        onClick={() => { void refresh().catch(() => {}) }}>Попробовать снова</button>
    </main>
  }
  return <PublishedSite.Provider value={{ ...snapshot, refresh, failed, ...vacancies }}>{children}</PublishedSite.Provider>
}
