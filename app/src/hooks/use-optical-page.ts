import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { isReducedMotion } from '@/lib/motion'
import { useLocation, useNavigationType } from 'react-router'
import { curtainVariables, transitionDirection, type CurtainSettings } from '@/lib/page-transition'

// Keep the routed content (and its scroll position) until the browser has
// captured the outgoing viewport. The header and editor stay outside Routes.
export function useOpticalPage(editing: boolean, { enabled, speed, width, ribs, color, transparency }: CurtainSettings) {
  const location = useLocation()
  const action = useNavigationType()
  const [page, setPage] = useState(() => ({ location, action, index: history.state?.idx ?? 0 }))
  const shown = useRef(page)

  useLayoutEffect(() => {
    const previous = shown.current
    if (previous.location === location) return

    const index = history.state?.idx ?? 0
    const direction = transitionDirection(previous.location, location, action, index - previous.index)
    function commit() {
      shown.current = { location, action, index }
      setPage(shown.current)
    }
    if (!enabled || !direction || editing || document.hidden || !document.startViewTransition) {
      commit()
      return
    }

    const root = document.documentElement
    const reduce = isReducedMotion()
    const variables = curtainVariables({ speed, width, ribs, color, transparency })
    for (const [key, value] of Object.entries(variables)) root.style.setProperty(key, value)
    function clear() {
      delete root.dataset.optics
      for (const key of Object.keys(variables)) root.style.removeProperty(key)
    }
    root.dataset.optics = reduce ? 'fade' : direction
    let cancelled = false
    const transition = document.startViewTransition(() => {
      if (!cancelled) flushSync(commit)
    })
    // An interrupted capture still runs its callback, even after skipTransition.
    // Never let an earlier navigation overwrite a newer route or its styles.
    void transition.ready.catch(() => {})
    void transition.finished.finally(() => {
      if (!cancelled) clear()
    })
    return () => {
      cancelled = true
      transition.skipTransition()
      clear()
    }
  }, [location, action, editing, enabled, speed, width, ribs, color, transparency])

  return page
}
