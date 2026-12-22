import { useRef, type HTMLAttributes, type ReactNode } from 'react'
import { useInView } from 'framer-motion'
import { textField, useInlineEditing } from './InlineField'
import { useSiteValue } from '@/lib/site-fields'
import { formatStyle, useTextStyle } from '@/lib/typography'
import { linkedText, styledText } from './FormattedText'
import './RollingFact.css'

export function RollingFact({ fieldKey, labelKey, controls, itemProps }: {
  fieldKey: string
  labelKey: string
  controls?: ReactNode
  itemProps?: HTMLAttributes<HTMLElement>
}) {
  const ref = useRef<HTMLDivElement>(null)
  const visible = useInView(ref, { amount: 0.45 })
  const { active } = useInlineEditing()
  const field = useSiteValue()
  const value = field(fieldKey)
  const { style, runs } = useTextStyle(fieldKey)
  const align = style?.textAlign
  function digitStyle(index: number) {
    const run = runs.find(r => r.start <= index && r.end > index)
    if (run) return { ...formatStyle(run.format, true), lineHeight: 1.08 }
  }
  const parts = /^(\d{1,6}(?:[ \u00a0\u202f]\d{3})?)(\s*[^\d]*)$/.exec(value)

  return (
    <div {...itemProps} ref={ref} className={visible && !active ? 'rolling-playing' : undefined}>
      <dt>{textField(labelKey)}{active && controls}</dt>
      <dd>
        {active || !parts ? textField(fieldKey) : (
          <span className="rolling-value" style={style && {
            ...style, lineHeight: 1.08,
            justifyContent: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : align ? 'flex-start' : undefined,
          }}>
            {linkedText(value, runs, 0, (chunk, start) => {
              const digits = chunk.slice(0, Math.max(0, parts[1].length - start))
              const unit = chunk.slice(digits.length)
              return <>
                <span className="sr-only">{chunk}</span>
                {Array.from(digits, (digit, i) => /\s/.test(digit) ? (
                  <span key={i} className="rolling-gap" />
                ) : (
                  <span aria-hidden="true" key={i} className="rolling-digit" style={digitStyle(start + i)}>
                    <span className="rolling-reel" style={{ animationDelay: parts[1].slice(0, start + i).replace(/\s/g, '').length * 95 + 'ms' }}>
                      {Array.from({ length: 7 }, (_, step) => (
                        <span key={step}>{(Number(digit) + step + 4) % 10}</span>
                      ))}
                    </span>
                  </span>
                ))}
                {unit && <span aria-hidden="true" className="rolling-unit">{styledText(unit, runs, start + digits.length)}</span>}
              </>
            })}
          </span>
        )}
      </dd>
    </div>
  )
}
