import { useLayoutEffect, useRef, useState } from 'react'
import type { CurtainSettings } from '@/lib/page-transition'
import './OpticalCurtain.css'

// The red and green channels encode horizontal refraction and vertical
// magnification. This small, static lens texture contains no page pixels.
function refractionMap(width: number, height: number, scale: number, ribs: number) {
  const canvas = document.createElement('canvas')
  canvas.width = ribs * 48
  canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const map = ctx.createImageData(canvas.width, canvas.height)
  for (let x = 0; x < map.width; x++) {
    const u = (x + .5) / map.width
    const depth = Math.sin(Math.PI * u) ** 1.5
    const n = 2 * ((u * ribs) % 1) - 1
    const bend = n * (.47 + .32 * n * n)
    const dx = width * depth * (bend / ribs - (u - .5) * .49)
    const zoom = 1 + depth * (.17 - .16 * n * n)
    for (let y = 0; y < map.height; y++) {
      const dy = height * ((y + .5) / map.height - .5) * (1 / zoom - 1)
      const i = (y * map.width + x) * 4
      map.data[i] = 255 * (.5 + dx / scale)
      map.data[i + 1] = 255 * (.5 + dy / scale)
      map.data[i + 3] = 255
    }
  }
  ctx.putImageData(map, 0, 0)
  return canvas.toDataURL()
}

export function OpticalCurtain({ settings, preview = false }: { settings: CurtainSettings; preview?: boolean }) {
  const { width, ribs, refraction } = settings
  const plane = useRef<SVGSVGElement>(null)
  // Only the displacement scale changes while dragging the strength slider.
  const [baseScale, setBaseScale] = useState(0)
  useLayoutEffect(() => {
    const svg = plane.current
    if (!svg || (!preview && !document.startViewTransition) || !CSS.supports('backdrop-filter', 'url(#r59-lens)')) return
    const filter = svg.querySelector('filter')!
    const image = svg.querySelector('feImage')!
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (!width || !height) return
      const scale = Math.max((.12 + 1.6 / ribs) * width, .16 * height)
      const map = refractionMap(width, height, scale, ribs)
      if (!map) return
      for (const element of [filter, image]) {
        element.setAttribute('width', String(width))
        element.setAttribute('height', String(height))
      }
      image.setAttribute('href', map)
      setBaseScale(scale)
    })
    observer.observe(svg)
    return () => observer.disconnect()
  }, [ribs, preview])

  return <svg ref={plane} className={preview ? 'curtain-sample-lens' : 'optical-curtain'}
    style={{ width: width + (preview ? '%' : 'vw') }} aria-hidden="true" focusable="false">
    <defs>
      <filter id={preview ? 'r59-sample-lens' : 'r59-lens'} x="0" y="0" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feImage preserveAspectRatio="none" result="lens" />
        <feDisplacementMap in="SourceGraphic" in2="lens" xChannelSelector="R" yChannelSelector="G" scale={baseScale * refraction / 100} />
      </filter>
    </defs>
  </svg>
}
