import { useEffect, useRef, useState, type RefObject } from 'react'
import { useInView } from 'framer-motion'
import { useReducedMotion } from '@/lib/motion'
import type { CmsPhoto } from '@/lib/site-cms'
import { useSiteSnapshot } from '@/lib/site-cms'
import { StudioMotionPreview } from './StudioMotion'
import './StudioVideo.css'

type VideoProps = {
  video: CmsPhoto
  controls?: boolean
  thumbnail?: boolean
  poster?: string
  paused?: boolean
  mirror?: RefObject<HTMLCanvasElement | null>
}

export function StudioVideo(props: VideoProps) {
  return props.video.motion ? <StudioMotionPreview variant={props.video.motion} /> : <VideoPlayer {...props} />
}

function VideoPlayer({ video, controls = false, thumbnail = false, poster, paused = false, mirror }: VideoProps) {
  const { urls } = useSiteSnapshot()
  const src = video.object && urls[video.object]
  const ref = useRef<HTMLVideoElement>(null)
  const visible = useInView(ref)
  const reduced = useReducedMotion()
  const [playingSrc, setPlayingSrc] = useState('')

  useEffect(() => {
    const player = ref.current
    if (!player || !src) return
    if (!visible || paused || reduced) {
      player.pause()
      return
    }
    const update = () => {
      if (document.hidden) player.pause()
      else void player.play().catch(() => { /* Keep the fallback cover if autoplay is blocked. */ })
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => {
      document.removeEventListener('visibilitychange', update)
      player.pause()
    }
  }, [src, visible, reduced, paused])

  // The hero's centre window follows the current tile without loading a second player.
  useEffect(() => {
    const canvas = mirror?.current
    const player = ref.current
    if (!canvas || !player || !visible || paused || reduced || !src || playingSrc !== src) return
    return mirrorVideo(player, canvas)
  }, [mirror, src, playingSrc, visible, reduced, paused])

  return <video ref={ref} className="studio-video" muted playsInline loop
    preload={thumbnail && visible ? 'metadata' : 'none'}
    controls={controls} poster={controls ? poster : undefined} aria-hidden={thumbnail || (!controls && !video.alt)}
    aria-label={video.alt || (controls ? 'Видео проекта' : undefined)}
    tabIndex={controls ? undefined : -1} disablePictureInPicture src={src || undefined}
    onPlaying={() => setPlayingSrc(src || '')} onError={() => setPlayingSrc('')}
    style={{ opacity: src && (controls || thumbnail || (playingSrc === src && !reduced)) ? 1 : 0,
      pointerEvents: controls ? 'auto' : 'none', objectPosition: video.x + '%' + video.y + '%' }} />
}

function mirrorVideo(player: HTMLVideoElement, canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context || !player.videoWidth || !player.videoHeight) return
  const factor = Math.min(1, 960 / Math.max(player.videoWidth, player.videoHeight))
  canvas.width = Math.max(1, Math.round(player.videoWidth * factor))
  canvas.height = Math.max(1, Math.round(player.videoHeight * factor))
  const draw = () => {
    if (player.readyState >= 2) context.drawImage(player, 0, 0, canvas.width, canvas.height)
  }
  draw()
  if (!player.requestVideoFrameCallback) {
    player.addEventListener('timeupdate', draw)
    return () => player.removeEventListener('timeupdate', draw)
  }
  let id: number
  const next = () => {
    draw()
    id = player.requestVideoFrameCallback(next)
  }
  id = player.requestVideoFrameCallback(next)
  return () => player.cancelVideoFrameCallback(id)
}
