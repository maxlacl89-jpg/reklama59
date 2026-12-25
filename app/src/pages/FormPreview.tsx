import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowDownToLine, ChevronDown, Monitor, Smartphone, X } from 'lucide-react'
import { DIRECTIONS } from '@/data/content'
import { printPath, printTitleKey } from '@/data/printing'
import { studioServices } from '@/data/studio'
import { designs, designFrom } from '@/lib/form-preview'
import { printCatalog } from '@/lib/print-catalog'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { tourList } from '@/lib/tours'
import './FormPreview.css'

function useSections() {
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  return [
    { name: 'Страницы', pages: [
      { path: '/company', name: 'Компания' },
      { path: '/', name: 'Главная · окно звонка' },
      { path: '/contacts', name: 'Контакты · услуги' },
      { path: '/career', name: 'Карьера · вакансии' },
      { path: '/production', name: 'Продукция' },
      { path: '/production/advertising', name: 'Рекламные конструкции' },
      { path: '/production/metal', name: 'Металлопрокат' },
      { path: '/cart', name: 'Корзина · пример заказа' },
      { path: '/directions', name: 'Все направления' },
      { path: '/excursions', name: 'Бизнес-экскурсии' },
    ] },
    { name: 'Направления', pages: DIRECTIONS.map(d => ({
      path: '/directions/' + d.slug, name: field('card.' + d.slug + '.title', d.menu),
    })) },
    { name: 'Бизнес-экскурсии', pages: tourList(content).filter(t => t.visible)
      .map(t => ({ path: '/excursions/' + t.slug, name: t.title })) },
    { name: 'Виды печати', pages: printCatalog(content)
      .map(p => ({ path: printPath + '/' + p.slug, name: field(printTitleKey(p.id), p.slug) })) },
    { name: 'Студия дизайна', pages: studioServices
      .map(s => ({ path: s.path, name: field(s.titleKey, s.name) })) },
  ]
}

// Keep the controls outside the page so dialogs and the mobile viewport work just like on the site.
function reveal(frame: HTMLIFrameElement | null, open: boolean) {
  const doc = frame?.contentDocument
  if (!doc) return false
  const modal = doc.querySelector('.callback-modal, .metal-cart')
  const showingCart = frame?.hasAttribute('data-demo-cart') && doc.location.pathname === '/production/metal'
  const target = (modal ?? (showingCart ? null : doc))?.querySelector<HTMLElement>('[data-concept]')
  if (target) {
    const section = target.closest<HTMLElement>('#lead-form') ?? target
    if (modal) {
      const area = modal.closest('.metal-overlay, .callback-overlay')
      if (area && open) area.scrollTop = Math.max(0, target.getBoundingClientRect().top + area.scrollTop - 160)
    } else {
      const view = doc.defaultView!
      const top = doc.querySelector('.interior-header')?.clientHeight ?? 82
      view.scrollBy({ top: section.getBoundingClientRect().top - top, behavior: 'instant' })
    }
    return true
  }
  if (open && !modal) {
    const button = doc.querySelector<HTMLButtonElement>('.final-cta, .metal-floating:not(:disabled)')
    if (button && (doc.location.pathname === '/' || frame?.hasAttribute('data-demo-cart'))) {
      button.scrollIntoView({ block: 'center', behavior: 'instant' })
      button.click()
    }
  }
  return false
}

export default function FormPreview() {
  const groups = useSections()
  const [params, setParams] = useSearchParams()
  const requested = '/' + (params.get('page') ?? 'company')
  const path = groups.some(group => group.pages.some(p => p.path === requested)) ? requested : '/company'
  const style = designFrom(params.get('style'))
  const phone = params.get('view') === 'phone'
  const frame = useRef<HTMLIFrameElement>(null)
  const [hint, setHint] = useState('')
  const cart = path === '/cart'
  const src = cart ? '/production/metal' : path
  function select(key: string, value: string) {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next, { replace: true })
  }
  useEffect(() => {
    const old = document.title
    document.title = 'Предпросмотр форм · Реклама59'
    return () => { document.title = old }
  }, [])

  useEffect(() => {
    const node = frame.current
    let timer: number
    let finish: number
    function locate() {
      setHint('Загружаем форму…')
      let tries = 0
      clearInterval(timer)
      clearTimeout(finish)
      timer = window.setInterval(() => {
        if (reveal(node, true)) {
          clearInterval(timer)
          setHint('')
          // Pinned galleries finish measuring after fonts and images.
          finish = window.setTimeout(() => reveal(node, false), 480)
        } else if (++tries === 75) {
          clearInterval(timer)
          setHint('Форма скрыта или недоступна на этой странице')
        }
      }, 120)
    }
    locate()
    return () => { clearInterval(timer); clearTimeout(finish) }
  }, [path])
  useEffect(() => {
    const id = window.setTimeout(() => reveal(frame.current, false), 180)
    return () => clearTimeout(id)
  }, [style, phone])

  return <main className="forms-lab">
    <header>
      <div className="forms-lab__title"><strong>Формы</strong><small>Без отправки</small></div>
      <label className="forms-lab__pages">
        <select aria-label="Страница сайта" value={path} onChange={event => select('page', event.target.value.slice(1))}>
          {groups.map(g => <optgroup key={g.name} label={g.name}>
            {g.pages.map(page => <option key={page.path} value={page.path}>{page.name}</option>)}
          </optgroup>)}
        </select>
        <ChevronDown size={16} aria-hidden />
      </label>
      <div role="group" aria-label="Дизайн формы" className="forms-lab__switch">
        {Object.entries(designs).map(([id, name]) =>
          <button key={id} type="button" aria-pressed={style === id} onClick={() => select('style', id)}>{name}</button>)}
      </div>
      <div className="forms-lab__tools">
        <button type="button" title="К форме" aria-label="К форме" onClick={() => {
          if (!reveal(frame.current, true)) setHint('Открываем форму…')
          window.setTimeout(() => setHint(reveal(frame.current, false) ? '' : 'Здесь нет открытой формы. Выберите страницу в списке.'), 500)
        }}><ArrowDownToLine /></button>
        <button type="button" aria-label="Вид на телефоне" aria-pressed={phone} title={phone ? 'На всю ширину' : 'На телефоне'}
          onClick={() => select('view', phone ? 'desktop' : 'phone')}>{phone ? <Monitor /> : <Smartphone />}</button>
        <a href={src} title="Выйти из просмотра" aria-label="Выйти из просмотра"><X /></a>
      </div>
    </header>
    <div className="forms-lab__stage">
      <iframe ref={frame} key={path} src={src} title="Страница с формой" data-r59-forms={style}
        data-demo-cart={cart || undefined} data-phone={phone} />
      {hint && <div role="status">{hint}</div>}
    </div>
  </main>
}
