import { createContext, useContext } from 'react'
import { createClient } from '@supabase/supabase-js'

export const legacyEditor = import.meta.env.DEV && import.meta.env.VITE_LEGACY_CONTENT_EDITOR === 'true' && !import.meta.env.VITE_CMS_URL

const url = import.meta.env.VITE_CMS_URL
const key = import.meta.env.VITE_CMS_PUBLISHABLE_KEY
export const cms = url && key ? createClient(new URL(url, window.location.origin).href, key) : null

export interface CmsPhoto {
  object?: string
  alt: string
  x: number
  y: number
}

export type DirectionsContent = Record<string, string | CmsPhoto>
export interface DirectionsDraft {
  revision: number
  draft: DirectionsContent
  canRollback: boolean
}

export function textAt(content: DirectionsContent, field: string, fallback: string) {
  const value = content[field]
  return typeof value === 'string' ? value : fallback
}

export function photoAt(content: DirectionsContent, field: string) {
  const value = content[field]
  return typeof value === 'object' && value !== null ? value : undefined
}

export function safeLink(value: string, fallback: string) {
  if (/^\/(?![/\\])[^\\\s]*$/.test(value) || /^https:\/\/[^\s]+$/i.test(value)) return value
  return fallback
}

export async function signedPhotos(content: DirectionsContent) {
  const paths = [...new Set(Object.values(content).flatMap((value) =>
    typeof value === 'object' && value?.object ? [value.object] : [],
  ))]
  if (!paths.length || !cms) return {}
  const { data, error } = await cms.storage.from('directions').createSignedUrls(paths, 86400)
  if (error || data.some((photo) => !photo.signedUrl)) throw error ?? new Error('Не удалось открыть фотографии')
  return Object.fromEntries(data.map((photo) => [photo.path, photo.signedUrl]))
}

export async function directionsAdmin(operation: 'read' | 'save' | 'publish' | 'rollback', revision?: number, payload?: DirectionsContent) {
  if (!cms) throw new Error('Админка не подключена')
  const { data, error } = await cms.rpc('cms_directions_admin', {
    operation, expected_revision: revision, payload,
  })
  if (error) throw error
  return data as DirectionsDraft
}

export interface DirectionsSnapshot {
  content: DirectionsContent
  urls: Record<string, string>
}

export const defaultSnapshot: DirectionsSnapshot = { content: {}, urls: {} }
export const PublishedDirections = createContext<DirectionsSnapshot & {
  refresh: () => Promise<void>
  failed: boolean
}>({ ...defaultSnapshot, refresh: async () => {}, failed: false })
export const useDirectionsPublished = () => useContext(PublishedDirections)
