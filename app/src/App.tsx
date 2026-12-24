import { useEffect, useRef } from 'react'
import { Route, Routes, useLocation, useNavigationType, useParams } from 'react-router'
import { AnimatePresence } from 'framer-motion'
import Lenis from 'lenis'
import { Toaster } from 'sonner'
import { SitePublished } from '@/lib/SitePublished'
import { ContentProvider, useContent } from '@/lib/content'
import { EditorBar, Footer, Header, PageShell, TransitionCurtain } from '@/components/site/layout'
import { PhotoCursor } from '@/components/site/PhotoCursor'
import { useSiteValue } from '@/lib/site-fields'
import { CookieNotice } from '@/components/site/CookieNotice'
import Printing from '@/pages/Printing'
import Home from '@/pages/Home'
import Company from '@/pages/Company'
import Directions, { DirectionDetail } from '@/pages/Directions'
import DesignStudio from '@/pages/DesignStudio'
import Production, { MetalPage } from '@/pages/Production'
import Advertising from '@/pages/Advertising'
import Projects, { ProjectDetail } from '@/pages/Projects'
import { Career, Contacts, NotFound } from '@/pages/Misc'
import { Excursions, ExcursionPage } from '@/pages/Excursions'
import { Articles, ArticlePage } from '@/pages/Press'

import EditorSession from '@/pages/Admin'
import { useInlineEditing } from '@/components/site/InlineField'

function DirectionRoute() {
  const { slug } = useParams()
  return <DirectionDetail slug={slug ?? ''} />
}

function ProjectRoute() {
  const { slug } = useParams()
  return <ProjectDetail slug={slug ?? ''} />
}

function Shell() {
  const field = useSiteValue()
  const location = useLocation()
  const browserTitle = field('site.shared.browserTitle')
  useEffect(() => { document.title = browserTitle }, [browserTitle])
  const { editing } = useContent()
  const inline = useInlineEditing()
  const lenisRef = useRef<Lenis | null>(null)

  // плавный скролл
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ lerp: 0.11, smoothWheel: true })
    lenisRef.current = lenis
    let raf = 0
    const loop = (time: number) => {
      lenis.raf(time)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  const action = useNavigationType()
  const positions = useRef(new Map<string, number>())
  const currentPath = useRef<string | null>(null)
  useEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => { window.history.scrollRestoration = previous }
  }, [])

  useEffect(() => {
    const { pathname, hash, key } = location
    const saved = positions.current
    const restore = action === 'POP' ? saved.get(key) : undefined
    const changed = currentPath.current !== pathname
    currentPath.current = pathname
    let frame = 0
    let timer = 0
    if (changed) {
      // Wait for the new galleries and pinned sections to establish their heights.
      const move = (y: number) => {
        const lenis = lenisRef.current
        if (lenis) {
          lenis.resize()
          lenis.scrollTo(y, { immediate: true, force: true })
        } else window.scrollTo({ top: y, behavior: 'instant' })
      }
      move(restore ?? 0)
      if (restore) frame = requestAnimationFrame(() => move(restore))
    }
    if (hash && restore === undefined) {
      timer = window.setTimeout(() => {
        document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: lenisRef.current ? 'smooth' : 'instant' })
      }, 350)
    }
    function remember() {
      saved.set(key, window.scrollY)
      if (saved.size > 100) saved.delete(saved.keys().next().value!)
    }
    remember()
    window.addEventListener('scroll', remember, { passive: true })
    return () => {
      window.removeEventListener('scroll', remember)
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [location, action])

  return (
    <div className={editing ? 'editing' : ''}>
      {!editing && !inline.active && <PhotoCursor key={location.pathname} />}
      <Header onHome={() => {
        if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 1.05, force: true })
        else window.scrollTo({ top: 0, behavior: 'instant' })
      }} />
      <TransitionCurtain />
      <AnimatePresence mode="wait">
        <PageShell pageKey={location.pathname}>
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/company" element={<Company />} />
            <Route path="/directions" element={<Directions />} />
            <Route path="/directions/design/:service?" element={<DesignStudio />} />
            <Route path="/directions/print/:service" element={<Printing />} />
            <Route path="/directions/:slug" element={<DirectionRoute />} />
            <Route path="/production" element={<Production />} />
            <Route path="/production/metal" element={<MetalPage />} />
            <Route path="/production/advertising" element={<Advertising />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:slug" element={<ProjectRoute />} />
            <Route path="/excursions" element={<Excursions />} />
            <Route path="/excursions/:slug" element={<ExcursionPage />} />
            <Route path="/career" element={<Career />} />
            <Route path="/articles" element={<Articles />} />
            <Route path="/articles/:slug" element={<ArticlePage />} />
            <Route path="/contacts" element={<Contacts />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </PageShell>
      </AnimatePresence>
      <Footer />
      {!editing && !inline.active && !inline.preview && new URLSearchParams(location.search).get('cms-preview') !== 'draft' && <CookieNotice />}
      <EditorBar />
      <Toaster theme="light" position="bottom-center" toastOptions={{ style: { background: '#101014', border: 'none', color: '#fff' } }} />
      <div className="noise" aria-hidden="true" />
    </div>
  )
}

export default function App() {
  const site = <ContentProvider><Shell /></ContentProvider>
  const preview = new URLSearchParams(useLocation().search).get('cms-preview') === 'draft'
  return <SitePublished>{preview ? site : <EditorSession>{site}</EditorSession>}</SitePublished>
}
