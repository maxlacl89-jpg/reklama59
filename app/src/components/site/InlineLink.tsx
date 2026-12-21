import { useCallback, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { insideControl, type TextLink } from '@/lib/text-links'

export function InlineLink({ link, children }: { link: TextLink; children: ReactNode }) {
  // Shared text can also be displayed in a menu item or in a linked card.
  // Check its actual placement before introducing a second interactive element.
  const [active, setActive] = useState(false)
  const inspect = useCallback((node: HTMLSpanElement | null) => {
    if (node && !insideControl(node) && !node.closest('[aria-hidden="true"],.type-preview')) setActive(true)
  }, [])
  if (!active) return <span ref={inspect} data-link-preview="">{children}</span>
  const attrs = {
    className: 'inline-text-link',
    target: link.newTab ? '_blank' : undefined,
    rel: link.newTab ? 'noopener noreferrer' : undefined,
  }
  return link.href.startsWith('/')
    ? <Link {...attrs} to={link.href}>{children}</Link>
    : <a {...attrs} href={link.href}>{children}</a>
}
