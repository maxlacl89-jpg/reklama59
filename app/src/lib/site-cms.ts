import { createContext, useContext } from 'react'
import type { HhJob } from './vacancies'
import { createClient } from '@supabase/supabase-js'

export const legacyEditor = import.meta.env.DEV && import.meta.env.VITE_LEGACY_CONTENT_EDITOR === 'true' && !import.meta.env.VITE_CMS_URL

const url = import.meta.env.VITE_CMS_URL
const key = import.meta.env.VITE_CMS_PUBLISHABLE_KEY
export const cms = url && key ? createClient(new URL(url, window.location.origin).href, key) : null

export interface CmsPhoto {
  motion?: 'orbit' | 'pulse'
  object?: string
  // A catalog field ID, never a temporary signed URL. Keep the previous upload for undo.
  projectPhoto?: string
  // Project still paired with a clip in a linked home placement.
  linkedPhoto?: string
  // A gallery cover is a snapshot. Built-in photos use their static field ID.
  originalPhoto?: string
  gallerySource?: string
  openProject?: boolean
  alt: string
  x: number
  y: number
}

export type CmsContent = Record<string, string | CmsPhoto>
export type CmsPatch = Record<string, string | undefined>

export function applyCmsPatch(content: CmsContent, patch: CmsPatch, saved?: CmsContent) {
  const next = { ...content }
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete next[key]
    else next[key] = value
  }
  // Admin tracks unsaved work by reference. Text patches leave photo objects
  // intact, so a shallow comparison can safely recognize a full undo.
  if (saved && Object.keys(saved).length === Object.keys(next).length &&
      Object.keys(next).every(key => saved[key] === next[key])) return saved
  return next
}

export interface CmsDraft {
  revision: number
  draft: CmsContent
  canRollback: boolean
}

export function textAt(content: CmsContent, field: string, fallback: string) {
  const value = content[field]
  return typeof value === 'string' ? value : fallback
}

export function photoAt(content: CmsContent, field: string) {
  const value = content[field]
  return typeof value === 'object' && value !== null ? value : undefined
}

export function safeLink(value: string, fallback: string) {
  if (/^\/(?![/\\])[^\\\s]*$/.test(value) || /^https:\/\/[^\s]+$/i.test(value)) return value
  return fallback
}

async function loadPhotos(content: CmsContent, partial: boolean) {
  const paths = [...new Set(Object.values(content).flatMap((value) =>
    typeof value === 'object' && value?.object ? [value.object] : [],
  ))]
  const urls: Record<string, string> = {}
  if (!paths.length || !cms) return { urls, missing: [] }
  try {
    const { data, error } = await cms.storage.from('directions').createSignedUrls(paths, 86400)
    if (error) throw error
    for (const photo of data) {
      if (photo.path && photo.signedUrl && !photo.error) urls[photo.path] = photo.signedUrl
    }
  } catch (error) {
    if (!partial) throw error
  }
  const missing = paths.filter(path => !urls[path])
  if (!partial && missing.length) throw new Error('Не удалось открыть фотографии')
  return { urls, missing }
}

// Uploads and draft previews must report incomplete media to the editor.
export async function signedPhotos(content: CmsContent) {
  return (await loadPhotos(content, false)).urls
}

export function publishedPhotos(content: CmsContent) {
  return loadPhotos(content, true)
}

export async function siteAdmin(operation: 'read' | 'save' | 'publish' | 'rollback', revision?: number, payload?: CmsContent) {
  if (!cms) throw new Error('Админка не подключена')
  const { data, error } = await cms.rpc('cms_directions_admin', {
    operation, expected_revision: revision, payload,
  })
  if (error) throw error
  return data as CmsDraft
}

export interface SiteSnapshot {
  hhJobs?: HhJob[]
  annotate?: boolean
  content: CmsContent
  urls: Record<string, string>
}

export const defaultSnapshot: SiteSnapshot = { content: {}, urls: {} }
export const PublishedSite = createContext<SiteSnapshot & {
  refresh: () => Promise<void>
  refreshVacancies: () => void
  failed: boolean
}>({ ...defaultSnapshot, refresh: async () => {}, refreshVacancies: () => {}, failed: false })
export const useSiteSnapshot = () => useContext(PublishedSite)
