import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { gsap } from 'gsap'
import { useReducedMotion } from '@/lib/motion'

export function PhotoCursor() {
  const reduced = useReducedMotion()
  const cursorRef = useRef<HTMLDivElement>(null)
  const shapeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (reduced || !cursorRef.current || !shapeRef.current) return
    const cursor = cursorRef.current
    const shape = shapeRef.current

    const media = gsap.matchMedia()
    media.add('(hover: hover) and (pointer: fine)', () => {
      gsap.set(cursor, { xPercent: -50, yPercent: -50 })
      const moveX = gsap.quickTo(cursor, 'x', { duration: 0.12, ease: 'power3.out' })
      const moveY = gsap.quickTo(cursor, 'y', { duration: 0.12, ease: 'power3.out' })
      const stretchX = gsap.quickTo(shape, 'scaleX', { duration: 0.13, ease: 'power3.out' })
      const stretchY = gsap.quickTo(shape, 'scaleY', { duration: 0.13, ease: 'power3.out' })
      const rotate = gsap.quickSetter(shape, 'rotation', 'deg')
      const settle = gsap.delayedCall(0.045, () => {
        stretchX(1)
        stretchY(1)
      }).pause()
      let surface: HTMLElement | null = null
      let x = 0
      let y = 0
      let lastMove = 0

      function hide() {
        surface?.removeAttribute('data-cursor-active')
        surface = null
        cursor.removeAttribute('data-visible')
        settle.pause()
        release()
      }

      function follow(event: PointerEvent) {
        const target = event.pointerType === 'mouse' && event.target instanceof Element
          ? event.target.closest<HTMLElement>('[data-photo-cursor]')
          : null
        if (!target) {
          if (surface) hide()
          return
        }

        const dx = event.clientX - x
        const dy = event.clientY - y
        const elapsed = Math.max(10, event.timeStamp - lastMove)
        x = event.clientX
        y = event.clientY
        lastMove = event.timeStamp
        if (target !== surface) {
          surface?.removeAttribute('data-cursor-active')
          surface = target
          target.setAttribute('data-cursor-active', '')
          if (!cursor.hasAttribute('data-visible')) {
            moveX(x, x).progress(1)
            moveY(y, y).progress(1)
            stretchX(1, 1).progress(1)
            stretchY(1, 1).progress(1)
            cursor.setAttribute('data-visible', '')
            return
          }
        }

        moveX(x)
        moveY(y)

        const distance = Math.hypot(dx, dy)
        if (distance < 1) return
        const stretch = Math.min(0.36, (distance / elapsed) * 0.18)
        rotate(Math.atan2(dy, dx) * 180 / Math.PI)
        stretchX(1 + stretch)
        stretchY(1 - stretch * 0.46)
        settle.restart(true)
      }

      function leave(event: PointerEvent) {
        if (surface && (!(event.relatedTarget instanceof Node) || !surface.contains(event.relatedTarget))) hide()
      }

      function press(event: PointerEvent) {
        if (surface && event.pointerType === 'mouse' && event.button === 0) cursor.setAttribute('data-pressed', '')
      }

      function release() {
        cursor.removeAttribute('data-pressed')
      }

      function checkPosition() {
        if (surface && !surface.contains(document.elementFromPoint(x, y))) hide()
      }

      const listeners = new AbortController()
      const options = { passive: true, signal: listeners.signal }
      document.addEventListener('pointermove', follow, options)
      document.addEventListener('pointerout', leave, options)
      document.addEventListener('pointerdown', press, options)
      document.addEventListener('pointerup', release, options)
      document.addEventListener('pointercancel', hide, options)
      window.addEventListener('scroll', checkPosition, options)
      window.addEventListener('blur', hide, options)

      return () => {
        listeners.abort()
        hide()
      }
    })

    return () => media.revert()
  }, [reduced])

  return createPortal(
    <div ref={cursorRef} className="photo-cursor" aria-hidden="true">
      <div ref={shapeRef} className="photo-cursor__shape">
        <div className="photo-cursor__circle" />
      </div>
    </div>,
    document.body,
  )
}
