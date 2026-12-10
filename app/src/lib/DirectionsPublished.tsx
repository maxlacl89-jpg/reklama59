import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { cms, defaultSnapshot, PublishedDirections, signedPhotos } from './directions-cms'
import type { DirectionsContent } from './directions-cms'

export function DirectionsPublished({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState(defaultSnapshot)
  const [failed, setFailed] = useState(false)
  const refresh = useCallback(async () => {
    if (!cms) return
    try {
      const { data, error } = await cms.rpc('cms_directions_public')
      if (error) throw error
      const content = data as DirectionsContent
      const urls = await signedPhotos(content)
      setSnapshot({ content, urls })
      setFailed(false)
    } catch (error) {
      setFailed(true)
      throw error
    }
  }, [])

  useEffect(() => {
    void refresh().catch(() => {})
  }, [refresh])

  return <PublishedDirections.Provider value={{ ...snapshot, refresh, failed }}>{children}</PublishedDirections.Provider>
}
