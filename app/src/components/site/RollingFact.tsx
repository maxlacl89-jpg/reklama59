import { useRef, type ReactNode } from 'react'
import { useInView } from 'framer-motion'
import { textField, useInlineEditing } from './InlineField'
import { useSiteValue } from '@/lib/site-fields'
import './RollingFact.css'

export function RollingFact({ fieldKey, labelKey, controls }: {
  fieldKey: string
  labelKey: string
  controls?: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const visible = useInView(ref, { amount: 0.45 })
  const { active } = useInlineEditing()
  const field = useSiteValue()
  const value = field(fieldKey)
  const parts = /^(\d{1,6}(?:[ \u00a0\u202f]\d{3})?)(\s*[^\d]*)$/.exec(value)

  return (
    <div ref={ref} className={visible && !active ? 'rolling-playing' : undefined}>
      <dt>{textField(labelKey)}{active && controls}</dt>
      <dd>
        {active || !parts ? textField(fieldKey) : (
          <>
            <span className="sr-only">{value}</span>
            <span aria-hidden="true" className="rolling-value">
              {Array.from(parts[1], (digit, index) => /\s/.test(digit) ? (
                <span key={index} className="rolling-gap" />
              ) : (
                <span key={index} className="rolling-digit">
                  <span className="rolling-reel" style={{ animationDelay: parts[1].slice(0, index).replace(/\s/g, '').length * 95 + 'ms' }}>
                    {Array.from({ length: 7 }, (_, step) => (
                      <span key={step}>{(Number(digit) + step + 4) % 10}</span>
                    ))}
                  </span>
                </span>
              ))}
              <span className="rolling-unit">{parts[2]}</span>
            </span>
          </>
        )}
      </dd>
    </div>
  )
}
