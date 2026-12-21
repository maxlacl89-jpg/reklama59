import { useRef, type ComponentProps, type CSSProperties } from 'react'
import { useTextStyle, type TextRun } from '@/lib/typography'
import { linkedText, styledText } from './FormattedText'
import { useInView } from 'framer-motion'
import EditableText from '@/components/EditableText'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { textField, useInlineEditing } from './InlineField'
import './WordReveal.css'

type WordProps = { text: string; heading?: boolean; delay?: number }

export function WordReveal({ text, heading = false, delay = 0, style, runs = [] }: WordProps & { style?: CSSProperties; runs?: TextRun[] }) {
  const ref = useRef<HTMLSpanElement>(null)
  const visible = useInView(ref, { once: true, margin: '0px 0px -24px 0px' })
  // Keep the original spaces and line breaks, including those entered in the editor.
  const split = /([ \t\r\n]+|(?<=-)(?=\p{L}))/u
  const step = Math.min(heading ? 70 : 10, 560 / Math.max(1, (text.split(split).length - 1) / 2))
  let index = 0

  return (
    <span ref={ref} className="reveal-words" style={style} data-visible={visible} data-text-lines={typeof style?.lineHeight === 'number' || undefined}>
      {linkedText(text, runs, 0, (part, offset) => part.split(split).map((word, i) => {
        const start = offset
        offset += word.length
        if (i % 2 || !word) return word
        return (
          <span key={start} className="reveal-word">
            <span style={{ animationDelay: delay + index++ * step + 'ms' }}>{styledText(word, runs, start)}</span>
          </span>
        )
      }))}
    </span>
  )
}

export function AnimatedField({ fieldKey, fallback, ...timing }: { fieldKey: string; fallback?: string } & Omit<WordProps, 'text'>) {
  const { active } = useInlineEditing()
  const field = useSiteValue()
  const { style, runs } = useTextStyle(fieldKey)
  return active ? textField(fieldKey, fallback) : <WordReveal text={field(fieldKey, fallback)} style={style} runs={runs} {...timing} />
}

export function AnimatedText({ heading, delay, ...props }: ComponentProps<typeof EditableText> & Omit<WordProps, 'text'>) {
  const { active } = useInlineEditing()
  const { style, runs } = useTextStyle(props.path ? contentKey(props.path) : '')
  if (active || props.editing) return <EditableText {...props} />
  const Tag = props.as ?? 'span'
  return (
    <Tag className={props.className} style={props.style} href={props.href}>
      <WordReveal text={props.value} style={style} runs={runs} heading={heading ?? (Tag === 'h1' || Tag === 'h2' || Tag === 'h3')} delay={delay} />
    </Tag>
  )
}
