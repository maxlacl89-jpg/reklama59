import { isReducedMotion } from '@/lib/motion'
import type { ReactNode } from 'react'
import { ArrowDownRight, ChevronUp, X } from 'lucide-react'
import { useContent } from '@/lib/content'
import { textField, useInlineEditing } from './InlineField'
import './FormDisclosure.css'

type Kind = 'call' | 'career' | 'construction' | 'order' | 'project' | 'tour'

export function FormDisclosure({ kind, children }: { kind: Kind; children: ReactNode }) {
  const { editing, t } = useContent()
  const { active } = useInlineEditing()
  const cart = kind === 'order'
  // The cart is a separate dialog on a page with a callback.
  const id = cart ? undefined : 'lead-form'
  const [prompt, action] = {
    call: ['site.form.prompt', 'form.heading'],
    career: ['site.career.prompt', 'site.career.callback'],
    construction: ['site.form.prompt', 'site.production.action'],
    project: ['site.directions.prompt', 'site.directions.action'],
    tour: ['site.excursions.prompt', 'site.excursions.signUp'],
    order: ['', ''],
  }[kind]
  const heading = <span className="form-invite" data-no-text-link>
    {!cart && <span className="form-disclosure__prompt" aria-hidden={!active}>{textField(prompt)}</span>}
    <span className="form-disclosure__action">
      {cart ? 'Оформить заявку' : textField(action, kind === 'call' ? t('form.heading') : undefined)}
      <ArrowDownRight aria-hidden />
    </span>
  </span>
  if (active || editing) return <div id={id} className="form-editor">{heading}{children}</div>

  return <details id={id} className="form-disclosure" data-kind={kind}>
    <summary onClick={event => {
      const panel = event.currentTarget.parentElement!
      requestAnimationFrame(() => {
        if (!panel.isConnected) return
        const top = panel.getBoundingClientRect().top
        if (top < 76 || top > window.innerHeight * .25 || cart) {
          panel.scrollIntoView({ block: 'start', behavior: isReducedMotion() ? 'instant' : 'smooth' })
        }
      })
    }}>
      {heading}
      <span className="form-disclosure__close">
        <span className={cart ? undefined : 'sr-only'}>Свернуть форму</span>
        {cart ? <ChevronUp aria-hidden /> : <X aria-hidden />}
      </span>
    </summary>
    {children}
  </details>
}
