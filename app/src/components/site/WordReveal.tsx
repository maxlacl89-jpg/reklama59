import { useRef, type ComponentProps } from 'react'
import { useInView } from 'framer-motion'
import EditableText from '@/components/EditableText'
import { useSiteValue } from '@/lib/site-fields'
import { textField, useInlineEditing } from './InlineField'
import './WordReveal.css'

type WordProps = { text: string; heading?: boolean; delay?: number }

export function WordReveal({ text, heading = false, delay = 0 }: WordProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const visible = useInView(ref, { once: true, margin: '0px 0px -24px 0px' })
  // Keep the original spaces and line breaks, including those entered in the editor.
  const parts = text.split(/([ \t\r\n]+|(?<=-)(?=\p{L}))/u)
  const step = Math.min(heading ? 70 : 10, 560 / Math.max(1, (parts.length - 1) / 2))

  return (
    <span ref={ref} className="reveal-words" data-visible={visible}>
      {parts.map((word, i) => i % 2 || !word ? word : (
        <span key={i} className="reveal-word">
          <span style={{ animationDelay: delay + i / 2 * step + 'ms' }}>{word}</span>
        </span>
      ))}
    </span>
  )
}

export function AnimatedField({ fieldKey, fallback, ...timing }: { fieldKey: string; fallback?: string } & Omit<WordProps, 'text'>) {
  const { active } = useInlineEditing()
  const field = useSiteValue()
  return active ? textField(fieldKey, fallback) : <WordReveal text={field(fieldKey, fallback)} {...timing} />
}

export function AnimatedText({ heading, delay, ...props }: ComponentProps<typeof EditableText> & Omit<WordProps, 'text'>) {
  const { active } = useInlineEditing()
  if (active || props.editing) return <EditableText {...props} />
  const Tag = props.as ?? 'span'
  return (
    <Tag className={props.className} style={props.style} href={props.href}>
      <WordReveal text={props.value} heading={heading ?? (Tag === 'h1' || Tag === 'h2' || Tag === 'h3')} delay={delay} />
    </Tag>
  )
}
