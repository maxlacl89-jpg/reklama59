import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { cms, defaultSnapshot, siteAdmin, PublishedSite, signedPhotos } from './site-cms'
import type { CmsContent } from './site-cms'

export function SitePublished({ children }: { children: ReactNode }) {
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

  if (!loaded && !location.pathname.startsWith('/admin')) return <p className="p-6" role="status">Загрузка…</p>
  if (preview && failed) return <p role="alert">Черновик доступен после входа в админку.</p>
  return <PublishedSite.Provider value={{ ...snapshot, refresh, failed }}>{children}</PublishedSite.Provider>
}
