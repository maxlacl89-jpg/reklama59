import { useId, useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpRight, ChevronDown, X } from 'lucide-react'
import { Link } from 'react-router'
import { privacyCopy, privacyDocument } from '@/lib/privacy'
import { PublishedSite, useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { TextPlacement } from '@/lib/typography'
import { InlineEditing, textField, useInlineEditing } from './InlineField'
import { PrivacyEditor, PrivacySectionTools } from './PrivacyEditor'
import './Privacy.css'

export const privacyUrl = '/privacy'

// Keep the policy outside the label: reading it must never change consent.
export function ConsentField({ className, children, ...input }: ComponentPropsWithRef<'input'>) {
  const id = useId()
  const field = useSiteValue()
  return <div className={className}>
    <input {...input} id={id} type="checkbox" required />
    <div>
      <label htmlFor={id}>{children}</label>
      <PrivacyLink className="consent-policy">{field('site.shared.privacy') || 'Политика конфиденциальности'}</PrivacyLink>
    </div>
  </div>
}

type LinkProps = { children: ReactNode; className?: string; 'aria-label'?: string }

export function PrivacyLink(props: LinkProps) {
  const [host, setHost] = useState<Element | null>(null)
  return <>
    <a {...props} href={privacyUrl} aria-haspopup="dialog" onClick={event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      const page = document.getElementById('privacy-page')
      if (page) {
        page.focus({ preventScroll: true })
        window.scrollTo({ top: 0 })
      } else {
        // Stay inside the focus boundary of a callback or shopping cart dialog.
        setHost(event.currentTarget.closest('[role="dialog"]') ?? document.body)
      }
    }} />
    {host && <PrivacyReader host={host} onClose={() => setHost(null)} />}
  </>
}

export function PrivacyReader({ host = document.body, onClose }: { host?: Element; onClose: () => void }) {
  const editor = useInlineEditing()
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    if (host === document.body) return
    // Let the browser cancel the top dialog before Radix handles Escape on the document.
    function keepParentOpen(event: KeyboardEvent) {
      if (event.key === 'Escape' && event.target instanceof Node && dialog.contains(event.target)) event.stopPropagation()
    }
    window.addEventListener('keydown', keepParentOpen, true)
    return () => window.removeEventListener('keydown', keepParentOpen, true)
  }, [host])

  return createPortal(<dialog className="privacy-reader" ref={ref} aria-labelledby="privacy-title" data-lenis-prevent
    onCancel={event => event.stopPropagation()}
    onClose={event => { event.stopPropagation(); onClose() }} onClick={event => {
      if (event.target === event.currentTarget) event.currentTarget.close()
    }}>
    <div className="privacy-reader__bar">
      {editor.active
        ? <Link to={privacyUrl} onClick={() => ref.current?.close()}>Редактировать политику <ArrowUpRight size={17} aria-hidden /></Link>
        : <a href={privacyUrl} target="_blank" rel="noopener noreferrer">Открыть на отдельной странице <ArrowUpRight size={17} aria-hidden /></a>}
      <button type="button" aria-label="Закрыть документ" autoFocus onClick={() => ref.current?.close()}><X size={22} aria-hidden /></button>
    </div>
    <div className="privacy-reader__scroll" tabIndex={0} role="region" aria-label="Текст политики">
      <InlineEditing.Provider value={{ ...editor, active: false }}>
        <TextPlacement.Provider value=""><PrivacyPage compact /></TextPlacement.Provider>
      </InlineEditing.Provider>
    </div>
  </dialog>, host)
}

export function PrivacyPage({ compact = false }: { compact?: boolean }) {
  const snapshot = useSiteSnapshot()
  const content = privacyCopy(snapshot.content)
  const doc = privacyDocument(content)
  const editing = useInlineEditing().active && !compact
  const toc = useRef<HTMLDetailsElement>(null)
  const Title = compact ? 'h2' : 'h1'
  const Heading = compact ? 'h3' : 'h2'
  return <PublishedSite.Provider value={{ ...snapshot, content }}>
    <article className="privacy-doc" id={compact ? undefined : 'privacy-page'} tabIndex={-1}>
      <Title id="privacy-title">{textField('site.privacy.heading')}</Title>
      {editing ? <PrivacyEditor doc={doc} /> : doc.current.length > 0 && <details className="privacy-doc__toc" ref={toc}>
        <summary>Содержание <ChevronDown size={18} aria-hidden /></summary>
        <nav aria-label="Разделы политики" data-lenis-prevent>
          {doc.current.map(({ id, title }, i) => <a key={id} href={privacyUrl + '#privacy-' + id} onClick={event => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
            const section = document.getElementById('privacy-' + id)
            if (!section || !toc.current) return
            event.preventDefault()
            toc.current.open = false
            section.focus({ preventScroll: true })
            section.scrollIntoView({ block: 'start' })
          }}>{i + 1}. {title}</a>)}
        </nav>
      </details>}
      {doc.current.map((chapter, index) => {
        const { id, prefix, texts, rows } = chapter
        let clause = 0
        return <section key={id} tabIndex={-1} id={'privacy-' + id}>
          <Heading><span>{index + 1}. </span>{textField(prefix + 'title')}</Heading>
          {texts.map(({ key, numbered }) => {
            const value = content[key]
            const empty = typeof value === 'string' && !value.trim()
            if (!editing && empty) return null
            return <p key={key}>{numbered && !empty && <span>{index + 1}.{++clause}. </span>}{textField(key)}</p>
          })}
          {rows.length > 0 && <dl>
            {rows.map((_, i) => <div key={i}>
              <dt>{textField(prefix + 'label.' + i)}</dt>
              <dd>{textField(prefix + 'value.' + i)}</dd>
            </div>)}
          </dl>}
          {editing && <PrivacySectionTools chapter={chapter} />}
        </section>
      })}
    </article>
  </PublishedSite.Provider>
}
