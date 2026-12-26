import { isReducedMotion } from '@/lib/motion'
export function scrollToSection(section: HTMLElement, behavior: ScrollBehavior) {
  if (section.id === 'lead-form') {
    const form = section.matches('details') ? section : section.querySelector('details.form-disclosure, details.concept-fold')
    if (form instanceof HTMLDetailsElement) form.open = true
  }
  section.scrollIntoView({ behavior, block: 'start' })
}

export function jumpToSection(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return
  const section = document.getElementById(event.currentTarget.hash.slice(1))
  if (!section) return
  event.preventDefault()
  scrollToSection(section, isReducedMotion() ? 'instant' : 'smooth')
}
