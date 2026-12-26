import { useId, useRef, useState } from 'react'
import { useInView } from 'framer-motion'
import { useReducedMotion } from '@/lib/motion'
import { ImagePlus, Pause, Play } from 'lucide-react'
import type { Project } from '@/data/content'
import { useInlineEditing } from './InlineField'
import './StudioMotion.css'

function Orbit() {
  const gradient = useId()
  return <svg viewBox="0 0 720 480" aria-hidden="true">
    <defs>
      <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#ffffff" />
        <stop offset=".32" stopColor="#a5ceff" />
        <stop offset=".55" stopColor="#6374ff" />
        <stop offset=".8" stopColor="#cafaff" />
        <stop offset="1" stopColor="#fff" />
      </linearGradient>
    </defs>
    <g transform="translate(360 240) rotate(-23)">
      <g className="studio-orbit-spin" fill="none" stroke={`url(#${gradient})`} strokeWidth="2.1">
        {Array.from({ length: 42 }, (_, i) =>
          <g key={i} transform={`rotate(${i * 180 / 42})`}>
            <ellipse rx="186" ry="115" className="studio-orbit-ring" style={{ animationDelay: -i / 7 + 's' }} />
          </g>
        )}
      </g>
    </g>
  </svg>
}

function Pulse() {
  return <svg viewBox="0 0 540 600" aria-hidden="true">
    <g transform="translate(270 300) rotate(-15)" fill="#fff">
      {Array.from({ length: 21 }, (_, i) =>
        <g key={i} transform={`translate(${(i - 10) * 18} 0)`}>
          <rect className="studio-pulse-bar" x="-7.5" y="-142" width="15" height="284" rx="7.5"
            style={{ animationDelay: -(i + 1) * .14 + 's' }} />
        </g>
      )}
    </g>
  </svg>
}

export function StudioMotionPreview({ variant }: { variant: NonNullable<Project['motion']> }) {
  const ref = useRef<HTMLSpanElement>(null)
  const visible = useInView(ref)
  const reduced = useReducedMotion()
  return <span ref={ref} aria-hidden="true" className="studio-motion studio-motion-preview"
    data-variant={variant} data-running={visible && !reduced}>
    {variant === 'orbit' ? <Orbit /> : <Pulse />}
  </span>
}

export function StudioMotion({ variant, title, photoKey }: {
  variant: NonNullable<Project['motion']>; title: string; photoKey: string
}) {
  const { active, choose } = useInlineEditing()
  const ref = useRef<HTMLButtonElement>(null)
  const visible = useInView(ref)
  const reduced = useReducedMotion()
  const [playing, setPlaying] = useState<boolean>()
  const play = !active && (playing ?? !reduced)
  const Icon = active ? ImagePlus : play ? Pause : Play
  const label = active ? 'Заменить анимацию фото или видео' : play ? 'Приостановить анимацию' : 'Воспроизвести анимацию'
  return <button type="button" className="studio-motion" data-variant={variant} ref={ref}
    data-running={visible && play} aria-label={label + ' «' + title + '»'} title={label}
    onClick={() => active ? choose(photoKey) : setPlaying(!play)}>
    {variant === 'orbit' ? <Orbit /> : <Pulse />}
    <span><Icon size={17} aria-hidden="true" fill={active ? 'none' : 'currentColor'} /></span>
  </button>
}
