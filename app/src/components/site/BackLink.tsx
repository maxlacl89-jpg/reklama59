import { Link, useNavigate } from 'react-router'
import { MoveLeft } from 'lucide-react'
import { useSiteValue } from '@/lib/site-fields'
import type { backTarget } from '@/lib/back-navigation'
import './BackLink.css'

export type BackTarget = ReturnType<typeof backTarget>

export function BackLink({ target, onFollow }: { target: BackTarget; onFollow?: () => void }) {
  const field = useSiteValue()
  const navigate = useNavigate()
  const path = target.to.split(/[?#]/)[0].replace(/\/$/, '')
  const label = field('site.shared.back')
  const section = path.split('/')[1]
  const destination = !path ? field('site.shared.home')
    : path === '/directions/design' ? field('site.direction.design.title')
    : path === '/directions/print' ? field('site.direction.print.title')
    : section && !path.includes('/', 1) ? field('site.shared.' + section) : ''
  const description = destination ? label + ' · ' + destination : field('site.shared.backLabel')

  return <Link to={target.to} replace className="site-back" title={description} aria-label={description}
    onClick={event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      onFollow?.()
      if (target.delta) {
        event.preventDefault()
        navigate(target.delta)
      }
    }}>
    <MoveLeft aria-hidden strokeWidth={1.7} />
    <span>{label}</span>
  </Link>
}
