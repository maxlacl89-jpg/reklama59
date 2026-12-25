import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import './ReorderDrag.css'

// Only commit on release. Reflowing items mid-drag would move the target under the pointer.
export function useReorderDrag(enabled: boolean, orderKey: string, label: string) {
  const cancel = useRef<(() => void) | null>(null)
  useEffect(() => () => cancel.current?.(), [enabled, orderKey])

  return function start(event: ReactPointerEvent<HTMLElement>, from: number, move: (from: number, to: number) => void) {
    if (!enabled || event.pointerType !== 'mouse' || event.button !== 0 || !event.isPrimary) return
    if (!(event.target instanceof Element) || event.target.closest('[data-reorder-controls]')) return
    const source = event.currentTarget
    // Gallery rows may have an extra wrapper for two differently sized images.
    const listOf = (tile: HTMLElement) => tile.closest<HTMLElement>('[data-reorder-list]') ?? tile.parentElement!
    const list = listOf(source)
    const dialog = list.closest('dialog[open]')
    const { pointerId, clientX: startX, clientY: startY } = event
    cancel.current?.()
    const sourceLabel = label + ' ' + (from + 1)
    const controller = new AbortController()
    const { signal } = controller
    let x = startX, y = startY, frame = 0
    let badge: HTMLElement | undefined
    let target: HTMLElement | null = null

    function stop() {
      controller.abort()
      cancelAnimationFrame(frame)
      if (list.hasPointerCapture(pointerId)) list.releasePointerCapture(pointerId)
      source.removeAttribute('data-moving')
      target?.removeAttribute('data-destination')
      badge?.remove()
      cancel.current = null
    }

    function destination() {
      const tile = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-reorder-position]')
      return tile && listOf(tile) === list && tile !== source ? tile : null
    }

    function follow() {
      if (!badge) return
      const rect = dialog?.getBoundingClientRect()
      const top = rect?.top ?? 0
      const bottom = rect?.bottom ?? window.innerHeight
      const edge = Math.min(dialog ? 58 : 110, (bottom - top) * .18)
      const speed = Math.max(0, y - bottom + edge) - Math.max(0, top + edge - y)
      if (speed && y >= top && y <= bottom) {
        const step = Math.sign(speed) * Math.ceil(19 * Math.abs(speed) / edge)
        const scroller = dialog ?? window
        scroller.scrollBy({ top: step, behavior: 'instant' })
      }
      const next = destination()
      if (target !== next) {
        target?.removeAttribute('data-destination')
        target = next
        const number = target && Number(target.dataset.reorderPosition) + 1
        if (number) target?.setAttribute('data-destination', 'На место ' + number)
        badge.textContent = number ? `${from + 1} → ${number}` : sourceLabel
      }
      badge.style.transform = `translate3d(${Math.min(x + 14, window.innerWidth - 104)}px, ${y > 56 ? y - 48 : y + 15}px, 0)`
      frame = requestAnimationFrame(follow)
    }

    function track(e: PointerEvent) {
      if (e.pointerId !== pointerId) return
      x = e.clientX
      y = e.clientY
      if (badge || Math.hypot(x - startX, y - startY) < 6) return
      // Capture on the list only after the threshold so a click still edits
      // the item and a drag never activates a button on release.
      list.setPointerCapture(pointerId)
      source.setAttribute('data-moving', '')
      badge = document.createElement('span')
      badge.className = 'reorder-drag-badge'
      badge.setAttribute('aria-hidden', 'true')
      badge.textContent = sourceLabel
      // A modal occupies the top layer; its drag feedback belongs there too.
      const layer = dialog ?? document.body
      layer.append(badge)
      follow()
    }

    cancel.current = stop
    window.addEventListener('pointermove', track, { signal })
    window.addEventListener('pointerup', e => {
      if (e.pointerId !== pointerId) return
      x = e.clientX
      y = e.clientY
      const to = badge && destination()
      stop()
      if (to) move(from, Number(to.dataset.reorderPosition))
    }, { signal })
    window.addEventListener('pointercancel', stop, { signal })
    window.addEventListener('blur', stop, { signal })
    list.addEventListener('lostpointercapture', stop, { signal })
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') stop()
    }, { signal })
  }
}
