import { OrderedItems } from '@/components/site/OrderedItems'
import { contentField, useInlineEditing } from './InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { useSiteValue } from '@/lib/site-fields'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router'
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, ImagePlus } from 'lucide-react'
import { toast } from 'sonner'
import { useContent } from '@/lib/content'
import './EditorialPages.css'

/* ---------- палитра ---------- */
export const C = {
  blue: '#1813F1',
  blueDark: '#100DC9',
  red: '#F44B43',
  orange: '#FF5D00',
  cyan: '#AAE8F7',
  ink: '#16150F',
  gray: '#6B675C',
  line: '#E4E4E0',
  surface: '#F4F4F2',
  cream: '#FFFFFF',
}

/* ---------- фирменный знак (крыло логотипа) ---------- */
export function Brackets({ className = '', strokeWidth: _strokeWidth }: { className?: string; strokeWidth?: number }) {
  const field = useSiteValue()
  return <SitePhoto src={field('site.shared.emblem')} alt="" aria-hidden="true" className={className} draggable={false} />
}

/* ---------- уголки-скобки ⌐ ¬ (как у референса) ---------- */
export function Corners({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="6">
      <path d="M4 26 V10 Q4 4 10 4 H26" />
      <path d="M96 74 V90 Q96 96 90 96 H74" />
    </svg>
  )
}

/* ---------- звезда-стикер ---------- */
export function Star({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <path
        d="M50 2 L58 30 L84 16 L68 42 L96 50 L68 58 L84 84 L58 70 L50 98 L42 70 L16 84 L32 58 L4 50 L32 42 L16 16 L42 30 Z"
        fill="currentColor"
      />
    </svg>
  )
}

/* ---------- появление при прокрутке ---------- */
export function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </motion.div>
  )
}

/* ---------- бегущая строка слов ---------- */
export function Marquee({ words, dark = false }: { words: string[]; dark?: boolean }) {
  const { active } = useInlineEditing()
  return (
    <div className={`overflow-hidden py-4 ${dark ? 'bg-[#16150F]' : 'bg-[#1813F1]'}`} aria-hidden={active ? undefined : true}>
      <div className={active ? 'px-5' : 'marquee-track flex w-max items-center gap-8 whitespace-nowrap'}>
        {(active ? [0] : [0, 1, 2, 3]).map(copy => (
          <div key={copy} className="flex flex-wrap items-center gap-8">
            <OrderedItems items={words} orderKey="site.home.partnerOrder" label="Партнёр">
              {(word, i, row) => (
                <span {...row.props} className="flex items-center gap-3">
                  {row.grip}
                  <span className="font-display text-sm font-bold uppercase tracking-[0.25em] text-white">{contentField(`home.partners.${i}`, word)}</span>
                  <Star className="ml-5 h-3.5 w-3.5 text-[#F44B43]" />
                </span>
              )}
            </OrderedItems>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- крупная бегущая типографика ---------- */
export function BigMarquee({ words, className = '' }: { words: string[]; className?: string }) {
  const row = [...words, ...words, ...words]
  return (
    <div className={`overflow-hidden ${className}`} aria-hidden="true">
      <div className="marquee-track flex w-max items-baseline whitespace-nowrap" style={{ animationDuration: '36s' }}>
        {row.map((w, i) => (
          <span key={i} className="font-display mx-6 text-[clamp(3rem,8vw,7rem)] font-extrabold leading-none tracking-tight">
            <span className="text-transparent" style={{ WebkitTextStroke: '2px rgba(22,21,15,0.55)' }}>{w}</span>
            <span className="text-[#F44B43]">.</span>
          </span>
        ))}
      </div>
    </div>
  )
}

/* ---------- пилюля-кнопка с точкой (стиль референса) ---------- */
export function PillLink({ to, children, dark = false }: { to: string; children: ReactNode; dark?: boolean }) {
  return (
    <a
      href={to}
      className={`group inline-flex items-center gap-3 rounded-full border px-7 py-3.5 text-sm font-bold transition-all duration-300 ${
        dark
          ? 'border-white/30 text-white hover:border-white hover:bg-white hover:text-[#16150F]'
          : 'border-[#16150F]/25 text-[#16150F] hover:border-[#16150F] hover:bg-[#16150F] hover:text-white'
      }`}
    >
      {children}
      <span className="h-2 w-2 rounded-full bg-[#F44B43] transition-transform duration-300 group-hover:scale-125" />
    </a>
  )
}

/* ---------- редактируемая картинка ---------- */
export function EditableImage({
  path,
  src,
  alt = '',
  className = '',
  imgClassName = '',
}: {
  path: string
  src: string
  alt?: string
  className?: string
  imgClassName?: string
}) {
  const { editing, set, fileToResizedDataUrl } = useContent()
  const inputRef = useRef<HTMLInputElement>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const url = await fileToResizedDataUrl(file)
      set(path, url)
      toast.success('Фото заменено')
    } catch {
      toast.error('Не удалось загрузить изображение')
    }
  }

  return (
    <div
      className={`relative overflow-hidden ${className} ${editing ? 'cursor-pointer' : ''}`}
      onClick={editing ? () => inputRef.current?.click() : undefined}
      role={editing ? 'button' : undefined}
      tabIndex={editing ? 0 : undefined}
      onKeyDown={editing ? (e) => e.key === 'Enter' && inputRef.current?.click() : undefined}
    >
      <SitePhoto data-photo-cursor src={src} alt={alt} className={`h-full w-full object-cover ${imgClassName}`} loading="lazy" />
      {editing && (
        <span className="absolute inset-0 flex items-center justify-center gap-2 bg-black/35 text-xs font-bold uppercase tracking-widest text-white opacity-0 transition-opacity hover:opacity-100">
          <ImagePlus className="h-5 w-5" /> Заменить фото
        </span>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )
}

export function PageHeader({ kicker, title, text, media, back, action }: {
  kicker?: string
  title: ReactNode
  text?: ReactNode
  media?: { fieldKey?: string; src: string; path?: string; alt?: string; position?: string }
  back?: { to: string; label: ReactNode }
  action?: { to: string; label: ReactNode; editing?: boolean }
}) {
  return (
    <header className={media ? 'editorial-hero editorial-hero--media' : 'editorial-hero'}>
      {media && (
        <div className="editorial-hero__media">
          {media.path ? (
            <EditableImage path={media.path} src={media.src} className="h-full" />
          ) : (
            <SitePhoto fieldKey={media.fieldKey} data-photo-cursor src={media.src} alt={media.alt ?? ''} style={{ objectPosition: media.position }} fetchPriority="high" />
          )}
        </div>
      )}
      <div className="editorial-hero__content">
        {back ? <Link className="editorial-hero__kicker" to={back.to}>{back.label}</Link>
          : kicker && <p className="editorial-hero__kicker">{kicker}</p>}
        <h1>{title}</h1>
        {text && <p className="editorial-hero__summary">{text}</p>}
        {action?.editing ? <span className="editorial-button">{action.label} <ArrowUpRight aria-hidden="true" /></span> : action && (
          <Link className="editorial-button" to={action.to} onClick={action.to.startsWith('#') ? () =>
            document.getElementById(action.to.slice(1))?.scrollIntoView({
              behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
            }) : undefined}>
            {action.label} <ArrowUpRight aria-hidden="true" />
          </Link>
        )}
      </div>
    </header>
  )
}

export { LeadForm } from './LeadForm'

/* ---------- ссылка со стрелкой ---------- */
export function ArrowLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a
      href={to}
      className="group inline-flex items-center gap-2 text-sm font-bold tracking-wide text-[#1813F1] transition-colors hover:text-[#16150F]"
    >
      {children}
      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
    </a>
  )
}

/* ---------- круглая стрелка-чеврон ---------- */
export function CircleArrow({ className = '' }: { className?: string }) {
  return (
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-current transition-transform duration-300 group-hover:rotate-45 ${className}`}>
      <ArrowUpRight className="h-4 w-4" />
    </span>
  )
}

/* ---------- скролл-топ при смене страницы ---------- */
export function useScrollTopOnChange(dep: string) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [dep])
}

/* ===================== НАСТРОЙКА БЛОКОВ В РЕЖИМЕ ПРАВКИ ===================== */

export const ANIM_OPTIONS = [
  { value: 'up', label: 'Появление снизу' },
  { value: 'rise', label: 'Параплан (высоко)' },
  { value: 'fade', label: 'Плавное проявление' },
  { value: 'zoom', label: 'Увеличение' },
  { value: 'left', label: 'Выезд справа' },
  { value: 'right', label: 'Выезд слева' },
  { value: 'flip', label: 'Наклон и рост' },
  { value: 'blur', label: 'Проявление из размытия' },
  { value: 'clip', label: 'Раскрытие рамки' },
  { value: 'none', label: 'Без анимации' },
]

export const SIZE_OPTIONS = [
  { value: 'sm', label: 'Компактный' },
  { value: 'md', label: 'Средний' },
  { value: 'lg', label: 'Свободный' },
]

const ANIM_VARIANTS = {
  up: { opacity: 0, y: 36 },
  fade: { opacity: 0 },
  zoom: { opacity: 0, scale: 0.94 },
  left: { opacity: 0, x: 48 },
  right: { opacity: 0, x: -48 },
  flip: { opacity: 0, rotate: 2.5, scale: 0.96, y: 24 },
  blur: { opacity: 0, filter: 'blur(14px)', scale: 1.02 },
  clip: { opacity: 0, clipPath: 'inset(18% 6% 18% 6% round 2rem)', y: 20 },
  rise: { opacity: 0, y: 70, scale: 0.985 },
  none: {},
} as Record<string, Record<string, any>>

const ANIM_HIDDEN = {
  blur: { opacity: 1, filter: 'blur(0px)', scale: 1 },
  clip: { opacity: 1, clipPath: 'inset(0% 0% 0% 0% round 0rem)', y: 0 },
} as Record<string, Record<string, any>>

const PAD_CLASSES: Record<string, string> = {
  sm: 'py-12 md:py-16',
  md: 'py-20 md:py-28',
  lg: 'py-28 md:py-40',
}

/* плавающая панель настроек блока (только в режиме правки) */
export function BlockSettings({
  bid,
  animValue,
  sizeValue,
  onAnim,
  onSize,
  showSize = true,
  animOptions = ANIM_OPTIONS,
  onMoveUp,
  onMoveDown,
  canMoveUp = false,
  canMoveDown = false,
}: {
  bid: string
  animValue: string
  sizeValue?: string
  onAnim: (v: string) => void
  onSize?: (v: string) => void
  showSize?: boolean
  animOptions?: { value: string; label: string }[]
  onMoveUp?: () => void
  onMoveDown?: () => void
  canMoveUp?: boolean
  canMoveDown?: boolean
}) {
  const { editing } = useContent()
  if (!editing) return null
  const sel =
    'cursor-pointer rounded-full border border-[#1813F1]/30 bg-white/80 px-2.5 py-1 text-[11px] font-bold text-[#1813F1] focus:outline-none'
  const mv =
    'flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[#1813F1]/30 bg-white/80 text-[#1813F1] transition-colors hover:bg-[#1813F1] hover:text-white disabled:cursor-not-allowed disabled:opacity-30'
  return (
    <div
      className="absolute right-3 top-16 z-50 flex max-w-[calc(100vw-2rem)] flex-wrap items-center justify-end gap-1.5 rounded-2xl border border-[#1813F1]/25 bg-white/95 p-1.5 shadow-xl backdrop-blur md:rounded-full"
      onClick={(e) => e.stopPropagation()}
    >
      {(canMoveUp || canMoveDown) && (
        <span className="flex items-center gap-1 border-r border-[#1813F1]/15 pr-1.5">
          <button type="button" aria-label="Переместить блок выше" title="Переместить выше" className={mv} disabled={!canMoveUp} onClick={onMoveUp}>
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button type="button" aria-label="Переместить блок ниже" title="Переместить ниже" className={mv} disabled={!canMoveDown} onClick={onMoveDown}>
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
        </span>
      )}
      <select aria-label={`Анимация блока ${bid}`} title="Стиль анимации" value={animValue} onChange={(e) => onAnim(e.target.value)} className={sel}>
        {animOptions.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {showSize && onSize && sizeValue && (
        <select aria-label={`Размер блока ${bid}`} title="Размер блока" value={sizeValue} onChange={(e) => onSize(e.target.value)} className={sel}>
          {SIZE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      )}
    </div>
  )
}

/* секция с настраиваемым размером и анимацией */
export function EditableBlock({
  bid,
  children,
  className = '',
  defaultAnim = 'up',
  defaultSize = 'md',
  id,
  onMoveUp,
  onMoveDown,
  canMoveUp = false,
  canMoveDown = false,
  noPad = false,
  sizeControl = true,
}: {
  bid: string
  children: ReactNode
  className?: string
  defaultAnim?: string
  defaultSize?: string
  id?: string
  onMoveUp?: () => void
  onMoveDown?: () => void
  canMoveUp?: boolean
  canMoveDown?: boolean
  noPad?: boolean
  sizeControl?: boolean
}) {
  const { ui, setUi } = useContent()
  const cfg = ui(bid)
  const anim = cfg.anim ?? defaultAnim
  const size = cfg.size ?? defaultSize
  const hidden = ANIM_HIDDEN[anim] ?? { opacity: 1, y: 0, x: 0, scale: 1, rotate: 0 }

  return (
    <motion.section
      id={id}
      className={`relative ${noPad ? '' : PAD_CLASSES[size] ?? PAD_CLASSES.md} ${className}`}
      initial={ANIM_VARIANTS[anim] ?? ANIM_VARIANTS.up}
      whileInView={hidden}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
      <BlockSettings
        bid={bid}
        animValue={anim}
        sizeValue={size}
        onAnim={(v) => setUi(bid, { anim: v })}
        onSize={(v) => setUi(bid, { size: v })}
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
        canMoveUp={canMoveUp}
        canMoveDown={canMoveDown}
        showSize={sizeControl}
      />
    </motion.section>
  )
}
