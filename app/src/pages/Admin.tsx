import { blockVisible } from '@/lib/page-blocks'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import type { ReactNode } from 'react'
import { MenuOrderEditor } from '@/components/site/MenuOrderEditor'
import { InlineEditing } from '@/components/site/InlineField'
import { MotionToggle } from '@/components/site/MotionToggle'
import { TypeControls } from '@/components/site/TypeControls'
import { formatStyle, readTypography, typeKey, type TextRange } from '@/lib/typography'
import { rebaseFormat, trimSelection } from '@/lib/text-ranges'
import { insideControl } from '@/lib/text-links'
import { vacancyLink } from '@/lib/vacancies'
import { formattedText } from '@/components/site/FormattedText'
import { useTextSelection } from '@/components/site/text-selection'
import { cms, applyCmsPatch, siteAdmin, signedPhotos, PublishedSite, useSiteSnapshot } from '@/lib/site-cms'
import { readStudioVideo, videoAccept, videoHint } from '@/lib/studio-video'
import type { CmsPhoto, CmsContent, CmsDraft, CmsPatch } from '@/lib/site-cms'
import { StudioMotionPreview } from '@/components/site/StudioMotion'
import { ProjectMediaPicker } from '@/components/site/ProjectMediaPicker'
import { editorField, editorSections, fieldValue, isSlidePhoto, isTourMedia, orderedHero, heroPhotoKey, pageFields, photoProject, placementVideo, projectCase, projectLinkMode, resolveProjectPhoto, tourGalleryData } from '@/lib/site-fields'
import { projectPreviewVideo } from '@/lib/studio-gallery'
import { directionSliders } from '@/lib/project-slider'
import { Download, GitBranch, LogOut } from 'lucide-react'
import { gitJob, runGit } from '@/lib/git-sync'
import CallbackInbox from './CallbackInbox'
import CrmSettings from './CrmSettings'
import CurtainEditor from './CurtainEditor'
import MaterialCatalog from './MaterialCatalog'
import { FormSpelling, Spelling } from '@/components/site/Spelling'
import './Admin.css'

function DialogText({ value, raw, disabled, canFormat, blockOnly, allowLinks, onChange, onFormat }: {
  value: string
  raw: CmsContent[string] | undefined
  disabled: boolean
  canFormat: boolean
  allowLinks: boolean
  blockOnly: boolean
  onChange: (value: string, caret: number) => void
  onFormat: (value: string | undefined) => void
}) {
  const [selection, setSelection] = useState<TextRange>()
  const ref = useRef<HTMLTextAreaElement>(null)
  const { block, runs } = readTypography(raw)
  return <>
    <label>Значение<textarea ref={ref} autoFocus disabled={disabled} value={value} maxLength={4000} style={{ textAlign: block.textAlign }}
      onSelect={event => {
        const { selectionStart: start, selectionEnd: end } = event.currentTarget
        if (!blockOnly) setSelection(trimSelection(value, { start, end }))
      }}
      onChange={event => {
        setSelection(undefined)
        onChange(event.target.value, event.target.selectionEnd)
      }} /></label>
    {canFormat && <>
      <TypeControls key={selection ? selection.start + ':' + selection.end : 'block'} value={raw}
        text={value} allowLinks={allowLinks}
        disabled={disabled} onChange={onFormat} selection={selection} blockOnly={blockOnly}
        label={selection && value.slice(selection.start, selection.end)}
        onClearSelection={() => {
          setSelection(undefined)
          ref.current?.setSelectionRange(0, 0)
        }} />
      {(selection || runs.length > 0 || block.textAlign || block.letterSpacing !== undefined || block.lineHeight !== undefined) && <div className="type-preview" aria-label="Образец текста">
        <div style={formatStyle(block)}>{formattedText(value, runs)}</div>
      </div>}
    </>}
  </>
}

function VacancyLinkEditor({ value, disabled, onSave }: {
  value: string; disabled: boolean; onSave: (url: string | undefined) => void
}) {
  const [address, setAddress] = useState(value)
  const href = vacancyLink(address)
  const invalid = Boolean(address.trim() && !href)
  return <form onSubmit={event => {
    event.preventDefault()
    if (!disabled && !invalid) onSave(href)
  }}>
    <label>Ссылка на объявление
      <input autoFocus inputMode="url" autoCapitalize="none" spellCheck={false} disabled={disabled}
        placeholder="https://hh.ru/vacancy/…" value={address} aria-invalid={invalid}
        aria-describedby="vacancy-link-hint" onChange={event => setAddress(event.target.value)} />
    </label>
    <p id="vacancy-link-hint" className="mb-4 text-sm" role={invalid ? 'alert' : undefined}>
      {invalid ? 'Укажите прямую HTTPS-ссылку на вакансию. Для hh.ru скопируйте адрес страницы с номером вакансии.'
        : href ? <>«Откликнуться» откроет объявление в новой вкладке. <a className="text-[#1813F1] underline" href={href} target="_blank" rel="noopener noreferrer">Проверить ссылку ↗</a></>
        : 'Вставьте адрес вакансии с hh.ru или другой площадки. Без ссылки останется кнопка «Заказать звонок».'}
    </p>
    <div className="flex flex-wrap gap-2">
      <button className="cms-primary" type="submit" disabled={disabled || invalid}>Готово</button>
      {address && <button type="button" disabled={disabled} onClick={() => setAddress('')}>Очистить</button>}
    </div>
  </form>
}

async function uploadPhoto(file: File) {
  if (!cms) throw new Error('Сервис недоступен')
  if (!file.type.startsWith('image/')) throw new Error('Выберите изображение')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  try {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Не удалось обработать фото')
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  } finally { bitmap.close() }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
    (result) => result ? resolve(result) : reject(new Error('Не удалось обработать фото')), 'image/webp', 0.88))
  return storeMedia(blob, 'webp')
}

async function storeMedia(blob: Blob, extension: 'webp' | 'mp4' | 'webm') {
  if (!cms) throw new Error('Сервис недоступен')
  const object = crypto.randomUUID() + '.' + extension
  const { error } = await cms.storage.from('directions').upload(object, blob, { contentType: blob.type })
  if (error) throw error
  return object
}

function reason(error: unknown) {
  if (error && typeof error === 'object' && 'code' in error && error.code === '40001') return 'Черновик изменился в другой вкладке. Скопируйте свои правки и обновите страницу.'
  if (error && typeof error === 'object' && 'message' in error) return String(error.message)
  return 'Не удалось выполнить действие. Попробуйте ещё раз.'
}

export default function EditorSession({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const published = useSiteSnapshot()
  const login = /^\/admin(?:\/|$)/.test(location.pathname)
  const [enabled, setEnabled] = useState(() => sessionStorage.getItem('r59-edit') === 'yes')
  // Old sessions only remembered that the toolbar was open. Restore those in preview.
  const [writing, setWriting] = useState(() => !enabled || sessionStorage.getItem('r59-mode') === 'edit')
  const [selected, setSelected] = useState('')
  const [dialogType, setDialogType] = useState('')
  const [dialogLinks, setDialogLinks] = useState(true)
  const [target, setTarget] = useState<HTMLElement | null>(null)
  const [dockTop, setDockTop] = useState(false)
  const [settings, setSettings] = useState(false)
  const [blockPanel, setBlockPanel] = useState<HTMLDivElement | null>(null)
  const [crmOpen, setCrmOpen] = useState(false)
  const [curtainOpen, setCurtainOpen] = useState(false)
  const [materialsOpen, setMaterialsOpen] = useState(false)
  const [savedPreview, setSavedPreview] = useState(0)
  const returnTo = new URLSearchParams(location.search).get('return') || '/'
  const destination = /^\/(?![/\\])/.test(returnTo) && !returnTo.includes('\\') && !returnTo.startsWith('/admin') ? returnTo : '/'

  const [account, setAccount] = useState<string | null | undefined>(cms ? undefined : null)
  const [server, setServer] = useState<CmsDraft | null>(null)
  const [draft, setDraft] = useState<CmsContent>({})
  const activeType = target?.dataset.typeKey
  const { selection, clearSelection } = useTextSelection(target, activeType && draft[activeType])
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(() => sessionStorage.getItem('r59-git-result') || '')
  useEffect(() => { sessionStorage.removeItem('r59-git-result') }, [])
  const [gitAvailable, setGitAvailable] = useState(false)
  const [sending, setSending] = useState(false)
  const [pulling, setPulling] = useState(false)
  const active = Boolean(server && enabled && writing && !login)
  const dialog = useRef<HTMLDialogElement>(null)
  const sessionId = useRef<string | null>(null)
  const wantsDraft = enabled || login
  const dirty = Boolean(server && draft !== server.draft)
  const publishFirst = dirty || JSON.stringify(server?.draft) !== JSON.stringify(published.content)

  useEffect(() => {
    if (!account || !enabled || !['127.0.0.1', 'localhost'].includes(window.location.hostname)) return
    let active = true
    const check = () => {
      void gitJob().then(job => { if (active) setGitAvailable(job.ready || job.pending) })
        .catch(() => { if (active) setGitAvailable(false) })
    }
    check()
    const timer = window.setInterval(check, 15000)
    return () => { active = false; window.clearInterval(timer) }
  }, [account, enabled])

  useEffect(() => {
    if (!cms) return
    const { data } = cms.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        sessionStorage.removeItem('r59-edit')
        setEnabled(false)
      }
      const id = session?.user.id ?? null
      if (sessionId.current !== id) {
        setServer(null); setDraft({}); setUrls({}); setSavedPreview(0)
      }
      sessionId.current = id
      setAccount(id)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!account || !wantsDraft) return
    let cancelled = false
    async function read() {
      const state = await siteAdmin('read')
      const photos = await signedPhotos(state.draft)
      if (!cancelled) { setServer(state); setDraft(state.draft); setUrls(photos) }
    }
    void read().catch((e) => {
      if (!cancelled) setError(e?.code === '42501' ? 'У аккаунта нет доступа к редактору.' : reason(e))
    })
    return () => { cancelled = true }
  }, [account, wantsDraft])
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  useEffect(() => {
    if (login && server && !enabled) { sessionStorage.setItem('r59-edit', 'yes'); setEnabled(true); setWriting(true) }
  }, [login, server, enabled])
  useEffect(() => {
    if (enabled) sessionStorage.setItem('r59-mode', writing ? 'edit' : 'preview')
    else sessionStorage.removeItem('r59-mode')
  }, [enabled, writing])
  useEffect(() => {
    document.body.toggleAttribute('data-site-editing', active)
    return () => document.body.removeAttribute('data-site-editing')
  }, [active])
  useEffect(() => {
    if (selected || settings || savedPreview) dialog.current?.showModal()
  }, [selected, settings, savedPreview])
  useEffect(() => { setSelected(''); setSettings(false); setCrmOpen(false); setCurtainOpen(false); setMaterialsOpen(false); setSavedPreview(0); setTarget(null) }, [location.pathname])
  useEffect(() => {
    if (!active || selected || settings || !target) { setTarget(null); return }
    target.setAttribute('data-formatting', '')
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Element && !event.target.closest('[data-edit-text],.type-dock,.inline-tools')) setTarget(null)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !(event.target instanceof Element && event.target.closest('.type-link-panel'))) setTarget(null)
    }
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('keydown', escape, true)
    return () => {
      target.removeAttribute('data-formatting')
      document.removeEventListener('pointerdown', dismiss, true)
      document.removeEventListener('keydown', escape, true)
    }
  }, [target, active, selected, settings])

  function focusText(node: HTMLElement) {
    const rect = node.getBoundingClientRect()
    setDockTop(rect.top + rect.height / 2 > window.innerHeight * .58)
    setTarget(node)
  }
  function toggleWriting() {
    // The ordered editor list and the animated gallery can have very different heights.
    const slider = document.querySelector('[data-project-slider]')
    const sliderBounds = slider?.getBoundingClientRect()
    if (sliderBounds && sliderBounds.top < innerHeight * .55 && sliderBounds.bottom > 100) {
      setWriting(!writing)
      requestAnimationFrame(() => {
        document.querySelector('[data-project-slider]')?.scrollIntoView({ block: 'start', behavior: 'instant' })
      })
      return
    }
    const gallery = document.getElementById(writing ? 'studio-gallery-editor' : 'studio-wall')
    const bounds = gallery?.getBoundingClientRect()
    setWriting(!writing)
    if (!gallery || !bounds || bounds.top >= 0 || bounds.bottom < 110) return
    const visible = Array.from(gallery.querySelectorAll<HTMLElement>('[data-studio-work]')).find(item => {
      const rect = item.getBoundingClientRect()
      return rect.bottom > 130 && rect.left < innerWidth && rect.right > 0
    })
    const id = visible?.dataset.studioWork
    requestAnimationFrame(() => {
      const next = document.getElementById(writing ? 'studio-wall' : 'studio-gallery-editor')
      const item = id && next?.querySelector('[data-studio-work="' + id + '"]')
      if (item) item.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
      else (next ?? document.getElementById('studio-works'))?.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
  }
  function choose(key: string) {
    if (busy) return
    // Resolve shared fields in the current page before falling back to their primary placement.
    const instances = Array.from(document.querySelectorAll<HTMLElement>('[data-edit-text]'))
      .filter(node => node.dataset.editText === key)
    const instance = instances.find(node => node.dataset.typeKey === typeKey(key)) ?? instances[0]
    const galleryTitle = key.startsWith('site.studio.gallery.') && key.endsWith('.title')
    setDialogLinks(!galleryTitle && (!instance || !insideControl(instance)))
    const menuOnly = key === 'site.shared.catalog' || key === 'site.shared.close'
    setDialogType(instance?.dataset.typeKey ?? typeKey(key, menuOnly ? 'menu' : galleryTitle ? 'studioTile' : ''))
    setSettings(false)
    setSelected(key)
  }

  async function run(action: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('')
    try { await action() } catch (e) { setError(reason(e)) } finally { setBusy(false) }
  }
  async function upload(file: File) {
    const user = sessionId.current
    const object = await uploadPhoto(file)
    const signed = await signedPhotos({ photo: { object, alt: '', x: 50, y: 50 } })
    if (!user || sessionId.current !== user) throw new Error('Войдите в редактор ещё раз.')
    setUrls(previous => ({ ...previous, ...signed }))
    return object
  }
  async function uploadVideo(file: File, makePoster: boolean) {
    const user = sessionId.current
    const still = await readStudioVideo(file, makePoster)
    if (!user || sessionId.current !== user) throw new Error('Войдите в редактор ещё раз.')
    const object = await storeMedia(file, file.type === 'video/mp4' ? 'mp4' : 'webm')
    const poster = still && await storeMedia(still, 'webp')
    const media: CmsContent = { video: { object, alt: '', x: 50, y: 50 } }
    if (poster) media.photo = { object: poster, alt: '', x: 50, y: 50 }
    const signed = await signedPhotos(media)
    if (sessionId.current !== user) throw new Error('Войдите в редактор ещё раз.')
    setUrls(previous => ({ ...previous, ...signed }))
    return { object, poster }
  }
  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    void run(async () => {
      if (!cms) throw new Error('Сервис авторизации не подключён.')
      const { error } = await cms.auth.signInWithPassword({ email: String(values.get('email')).trim(), password: String(values.get('password')) })
      if (error) throw new Error(error.status === 400 ? 'Проверьте почту и пароль.' : error.message)
    })
  }
  function logout() {
    if (dirty && !window.confirm('Выйти и сбросить несохранённые правки?')) return
    void run(async () => { const result = await cms?.auth.signOut({ scope: 'local' }); if (result?.error) throw result.error; sessionStorage.removeItem('r59-edit'); setEnabled(false); setWriting(true); setSelected(''); setSettings(false) })
  }
  function changeBatch(patch: CmsPatch) {
    setDraft(old => applyCmsPatch(old, patch, server?.draft))
    setNotice('')
  }
  function change(key: string, value: string | CmsPhoto | undefined, previous?: string, caret?: number) {
    setDraft(old => {
      if (old[key] === value) return old
      const next = { ...old }
      if (previous !== undefined && typeof value === 'string' && previous !== value) {
        // A shared text can appear in the menu, footer and cards with distinct styles.
        for (const [id, raw] of Object.entries(old)) {
          if (!id.startsWith('site.type.') || !id.endsWith('.' + key) || typeof raw !== 'string') continue
          const updated = rebaseFormat(raw, previous, value, caret)
          if (updated === undefined) delete next[id]
          else next[id] = updated
        }
      }
      if (value === undefined) delete next[key]
      else next[key] = value
      return next
    })
    setNotice('')
  }
  function mutate(op: 'save' | 'publish' | 'rollback') {
    if (!server) return
    if (op === 'rollback' && !window.confirm('Вернуть предыдущую опубликованную версию сайта?')) return
    void run(async () => {
      const state = await siteAdmin(op, server.revision, op === 'save' ? draft : undefined)
      if (!sessionId.current) return
      setTarget(null)
      setServer(state); setDraft(state.draft)
      if (op !== "save") await published.refresh()
      setNotice({ save: 'Черновик сохранён', publish: 'Сайт опубликован', rollback: 'Предыдущая версия восстановлена' }[op])
    })
  }
  function pushProject() {
    if (busy || !server) return
    setTarget(null)
    void run(async () => {
      setSending(true)
      try {
        const status = await gitJob()
        if (!status.ready || status.pending) throw new Error(status.pending ? 'Отправка уже идёт.' : 'Запустите START.cmd заново.')
        let version = server
        if (dirty) {
          version = await siteAdmin('save', version.revision, draft)
          setServer(version); setDraft(version.draft)
        }
        if (publishFirst) {
          version = await siteAdmin('publish', version.revision)
          setServer(version); setDraft(version.draft)
          await published.refresh()
        }
        setNotice('Отправляем проект в GitHub…')
        setNotice((await runGit('push', version.revision)).message)
      } finally {
        setSending(false)
      }
    })
  }
  function pullProject() {
    if (busy || !server) return
    setTarget(null)
    void run(async () => {
      setPulling(true)
      try {
        let version = server
        if (dirty) {
          setNotice('Сохраняем черновик…')
          version = await siteAdmin('save', server.revision, draft)
          setServer(version); setDraft(version.draft)
        }
        setNotice('Проверяем файлы и материалы из Git…')
        const result = await runGit('pull', version.revision)
        setNotice(result.message)
        if (result.applied) {
          sessionStorage.setItem('r59-git-result', result.message)
          window.location.reload()
        }
      } finally {
        setPulling(false)
      }
    })
  }
  if (login && enabled && server) return <Navigate to={destination} replace />
  if (login) return <main className="cms-login">
    <section className="cms-login-card">
      <Link to="/" className="cms-wordmark">Реклама59</Link>
      <h1>Вход в админку</h1>
      {account === undefined || account ? <p role="status">{error || 'Проверяем доступ…'}</p> : <form onSubmit={signIn}>
        <label>Электронная почта<input required autoFocus type="email" name="email" autoComplete="username" /></label>
        <label>Пароль<input required type="password" name="password" autoComplete="current-password" /></label>
        <button className="cms-primary" disabled={busy || !cms}>Войти</button>
        {(error || !cms) && <p role="alert">{error || 'Сервис авторизации не подключён.'}</p>}
      </form>}
      {account && <button onClick={logout}>Сменить аккаунт</button>}
      <Link to="/">Вернуться на сайт</Link>
    </section>
  </main>
  if (!enabled || !server) return <>{children}</>
  const sections = editorSections(draft)
  const section = location.pathname.startsWith('/articles/') ? 'articles'
    : Object.keys(sections).find(id => !['shared', 'form'].includes(id) && sections[id].path === (location.pathname.replace(/\/+$/, '') || '/')) ?? 'missing'
  const contextual = settings || selected ? pageFields(section, draft, location.pathname, published.hhJobs, urls) : []
  const field = contextual.find(f => f.key === selected) ?? editorField(selected)
  const activeKey = target?.dataset.editText ?? ''
  const activeLabel = draft[activeKey] ?? editorField(activeKey)?.value ?? target?.getAttribute('aria-label')
  const current = draft[selected]
  const photo: CmsPhoto = current && typeof current === 'object' ? current : { alt: '', x: 50, y: 50 }
  const previewSrc = field?.photo ? fieldValue({ content: draft, urls }, selected, field.value).split('#cms=')[0] : ''
  const videoKey = field?.videoKey ?? ''
  const ownProject = photoProject(selected, draft, true)
  const isCard = ownProject && selected.endsWith('.cover') && section !== 'project-' + ownProject.slug
  const video = isCard ? projectPreviewVideo(draft, ownProject) : videoKey ? placementVideo(draft, selected, videoKey) : undefined
  const frame = video ?? photo
  const mode = projectLinkMode(selected)
  const blockOrder = 'site.' + section.replace(/^(direction|studio|print|project|tour)-/, '$1.') + '.blockOrder'
  const hasSlider = section === 'home' || section === 'company' || section.startsWith('studio-') || directionSliders.has(section)
  const sliderBlock = section === 'home' ? 'featured' : section.startsWith('studio-') ? 'portfolio' : 'projects'
  const projectCover = section.startsWith('project-') && contextual.find(item => item.videoKey && item.key.endsWith('.cover'))
  const builtinMotion = ownProject?.motion && selected.endsWith('.images.0')
  const close = () => { setSelected(''); setSettings(false); setSavedPreview(0) }
  function openMaterials() {
    close()
    setTarget(null)
    setWriting(true)
    setMaterialsOpen(true)
  }
  const openCrm = () => { setTarget(null); setWriting(true); setCrmOpen(true) }
  const tooLong = Object.entries(draft).find(([, v]) => typeof v === 'string' && Array.from(v).length > 4000)
  const lengthError = tooLong?.[0].startsWith('site.type.') ? 'Превышен лимит блока. Сократите адреса ссылок или упростите оформление текста.'
    : tooLong ? 'Сократите текст «' + (editorField(tooLong[0])?.label || tooLong[0]) + '» до 4000 символов.' : ''
  const status = error || lengthError || notice || (dirty ? 'Черновик изменён' : writing ? 'Нажмите на текст, фото или видео' : 'Предпросмотр черновика')
  return <PublishedSite.Provider value={{ ...published, content: draft, urls, annotate: active }}>
    <InlineEditing.Provider value={{ active, preview: !writing, blockPanel, busy, change, changeBatch, upload, uploadVideo, focusText, choose, openCrm, openMaterials }}>
      {children}
      {active && <FormSpelling />}
      {materialsOpen && <MaterialCatalog onClose={() => setMaterialsOpen(false)} onBatch={changeBatch} />}
      {crmOpen && <CrmSettings onClose={() => setCrmOpen(false)} />}
      {curtainOpen && <CurtainEditor onClose={() => setCurtainOpen(false)} onApply={changeBatch} />}
      <div className="editor-shelf">
      {active && activeType && !settings && !selected && !savedPreview && (
        <aside className="type-dock" data-top={dockTop} aria-label="Оформление выделенного текста" data-lenis-prevent>
          {target && <Spelling key={activeKey} node={target} disabled={busy}
            text={typeof draft[activeKey] === 'string' ? draft[activeKey] : target.textContent ?? ''}
            replace={(next, caret) => {
              clearSelection()
              change(activeKey, next, target.textContent ?? '', caret)
            }} />}
          <TypeControls key={activeType + (selection ? ':' + selection.start + ':' + selection.end : '')} value={draft[activeType]} disabled={busy}
            target={target} selection={selection} onClearSelection={clearSelection}
            text={typeof draft[activeKey] === 'string' ? draft[activeKey] : target?.textContent ?? ''}
            label={selection ? selection.node.textContent?.slice(selection.start, selection.end) : typeof activeLabel === 'string' ? activeLabel.slice(0, 90) : undefined}
            onChange={value => change(activeType, value)} onClose={() => setTarget(null)} />
        </aside>
      )}
      <aside className="inline-tools" aria-label="Редактор сайта" data-lenis-prevent>
        <span className="inline-state" role={error || lengthError ? 'alert' : 'status'}>{status}</span>
        <div className="inline-actions">
          <div className="inline-mode" role="group" aria-label="Режим сайта">
            <button type="button" aria-pressed={writing} onClick={() => { if (!writing) toggleWriting() }}>Править</button>
            <button type="button" aria-pressed={!writing} onClick={() => { if (writing) toggleWriting() }}>Просмотр</button>
          </div>
          {!writing && <MotionToggle />}
          <button onClick={() => {setWriting(true); setSettings(true)}}>Страница</button>
          <button type="button" disabled={busy} aria-haspopup="dialog"
            onClick={() => { setTarget(null); setCurtainOpen(true) }}>Шторка</button>
          <button disabled={busy} onClick={openCrm}>CRM-формы</button>
          <CallbackInbox />
          <button disabled={busy || !dirty || Boolean(tooLong)} onClick={() => mutate('save')}>Сохранить</button>
          <button className="primary" disabled={busy || dirty} onClick={() => mutate('publish')}>Опубликовать</button>
          {(gitAvailable || pulling) && <button type="button" className="inline-git inline-pull"
            disabled={busy || Boolean(tooLong) || published.failed} onClick={pullProject}
            title="Сохранить черновик и получить код, тексты, фото и видео из ветки site-admin">
            <Download size={15} aria-hidden="true" />
            {pulling ? 'Обновляем…' : 'Обновить из Git'}
          </button>}
          {(gitAvailable || sending) && <button type="button" className="inline-git" disabled={busy || Boolean(tooLong) || published.failed}
            title="Отправить файлы проекта и публикацию с фото и видео в ветку site-admin"
            onClick={pushProject}>
            <GitBranch size={15} aria-hidden="true" />
            {sending ? 'Отправляем…' : publishFirst ? 'Опубликовать и отправить в Git' : 'Отправить в Git'}
          </button>}
        </div>
        <button type="button" className="inline-exit" disabled={busy} onClick={logout} aria-label="Выйти из редактора" title="Выйти из редактора">
          <LogOut size={16} aria-hidden="true" />
          Выйти
        </button>
      </aside>
      </div>
      {(field || settings || savedPreview > 0) && <dialog ref={dialog} className={savedPreview ? 'inline-dialog preview' : 'inline-dialog'} data-lenis-prevent
        onKeyDown={event => {
          if (event.key === 'Escape' && event.currentTarget.querySelector('[data-moving]')) event.preventDefault()
        }}
        aria-label={savedPreview ? 'Предпросмотр' : field?.label || 'Настройки страницы'} onClose={close}>
        <button className="inline-close" onClick={() => dialog.current?.close()} aria-label="Закрыть">×</button>
        {savedPreview ? <>
          <div className="inline-row"><button onClick={() => setSavedPreview(390)}>Телефон</button><button onClick={() => setSavedPreview(1440)}>Компьютер</button></div>
          <div className="inline-frame"><iframe title="Предпросмотр" width={savedPreview} src={location.pathname + '?cms-preview=draft'} /></div>
        </> : field ? <>
          <h2>{field.label}</h2>
          {field.key.endsWith('.applyUrl') ? <VacancyLinkEditor key={selected} disabled={busy}
            value={typeof current === 'string' ? current : field.value}
            onSave={href => {
              change(selected, href ?? (field.value ? '' : undefined))
              dialog.current?.close()
            }} /> : field.photo ? <>
            {selected.startsWith('site.tour.') && isTourMedia(selected) && Array.from(tourGalleryData(draft).shared.values()).some(source => source.key === selected) &&
              <p className="text-sm text-neutral-600">Этот материал связан с общей страницей «Бизнес-экскурсии». Изменения применятся в обеих галереях.</p>}
            {video?.motion ? <div className="inline-thumb relative overflow-hidden"><StudioMotionPreview variant={video.motion} /></div>
              : video?.object ? <video key={video.object} className="inline-thumb" src={urls[video.object]}
              style={{objectPosition: video.x+'% '+video.y+'%'}} controls playsInline muted autoPlay loop />
              : previewSrc && <img className="inline-thumb" src={previewSrc} alt={photo.alt}
                style={ownProject ? { objectFit: 'contain', height: 'min(28vh, 240px)' } : { objectPosition: photo.x+'% '+photo.y+'%' }} />}
            <ProjectMediaPicker key={selected} fieldKey={selected} videoKey={videoKey} disabled={busy} onVideo={clip => {
              if (!videoKey) return
              const cover = clip.project && projectCase(clip.project).coverKey
              let linkedPhoto = mode === 'linked' ? photo.projectPhoto : undefined
              if (cover && (mode === 'linked' || (!previewSrc && !builtinMotion)) && resolveProjectPhoto(draft, selected, cover)) {
                if (mode === 'linked') linkedPhoto = cover
                change(selected, { ...photo, projectPhoto: cover, openProject: false })
              } else if (photo.openProject) {
                change(selected, { ...photo, openProject: false })
              }
              change(videoKey, { ...clip.video, gallerySource: undefined, linkedPhoto })
            }} onToggleLink={openProject => change(selected, { ...photo, openProject })} onChange={source => {
              // Selecting a still replaces the visible media, including an old hidden clip.
              if (videoKey) change(videoKey, undefined)
              if (source) change(selected, { ...photo, projectPhoto: source, openProject: mode === 'optional' && photo.openProject })
              else if (photo.object || photo.originalPhoto) change(selected, { ...photo, projectPhoto: undefined, openProject: undefined })
              else change(selected, undefined)
            }} />
            {video && mode === 'linked' && <p className="text-sm text-neutral-600">Выбранное фото заменит {video.motion ? 'анимацию' : 'видео'} в этом блоке. Ссылка будет вести на выбранный проект.</p>}
            <label>{videoKey ? 'Загрузить фото или видео' : previewSrc ? 'Заменить фото' : 'Добавить фото'}
              <input type="file" accept={videoKey ? 'image/*,' + videoAccept : 'image/*'} disabled={busy} onChange={event => {
              const file = event.target.files?.[0]; event.target.value = ''; if (!file) return
              void run(async () => {
                if (videoKey && !file.type.startsWith('image/')) {
                  const { object, poster } = await uploadVideo(file, isTourMedia(selected) || (!previewSrc && !builtinMotion))
                  if (poster) change(selected, { object: poster, alt: photo.alt, x: 50, y: 50 })
                  change(videoKey, { object, alt: frame.alt, x: frame.x, y: frame.y,
                    linkedPhoto: mode === 'linked' && !poster ? photo.projectPhoto : undefined })
                  return
                }
                const object = await upload(file)
                change(selected, { object, alt: photo.alt, x: photo.x, y: photo.y })
                if (videoKey) change(videoKey, undefined)
              })
            }} /></label>
            {ownProject && !video && <p className="text-sm text-neutral-600">Вертикальные фото на странице проекта показываются целиком. В карточках и слайдерах используется выбранный кадр.</p>}
            {videoKey && <p className="text-sm text-neutral-600" role="status">{busy ? 'Загружаем файл…' : videoHint + ' Видео повторяется без звука, пока видно на экране.'}</p>}
            {video && draft[videoKey] && <button type="button" disabled={busy} onClick={() => change(videoKey, undefined)}>{video.motion ? 'Убрать анимацию' : 'Убрать видео'} и вернуть обложку</button>}
            {isSlidePhoto(selected) && (current || draft[videoKey]) && <button type="button" disabled={busy}
              onClick={() => { change(selected, undefined); change(videoKey, undefined) }}>Вернуть исходную обложку слайда</button>}
            <label>Описание<input data-spelling disabled={busy} maxLength={1000} value={frame.alt} onChange={event => change(video ? videoKey : selected,{...frame,alt:event.target.value})} /></label>
            {!video?.motion && (['x','y'] as const).map(axis => <label key={axis}>{axis==='x' ? 'Кадр по горизонтали' : 'Кадр по вертикали'}<input type="range" min="0" max="100" disabled={busy} value={frame[axis]} onChange={e=>change(video ? videoKey : selected,{...frame,[axis]:Number(e.target.value)})} /></label>)}
          </> : <DialogText key={selected} disabled={busy}
            allowLinks={dialogLinks}
            value={typeof current === 'string' ? current : field.value} raw={draft[dialogType]}
            blockOnly={selected.endsWith('Placeholder')}
            canFormat={!/(?:\.link|Alt|\.subject|\.browserTitle|\.heroLabel|\.navLabel|\.openMenu|\.closeMenu|\.backLabel|\.menuTitle|\.workLabel)$/.test(selected)}
            onChange={(value, caret) => change(selected, value, typeof current === 'string' ? current : field.value, caret)}
            onFormat={value => change(dialogType, value)} />}
          {error && <p role="alert">{error}</p>}
          {!field.key.endsWith('.applyUrl') && <button disabled={busy} onClick={() => dialog.current?.close()}>Готово</button>}
        </> : <>
          <h2>Страница</h2>
          <label>Перейти к разделу<select value={section} onChange={e=>{close();navigate(sections[e.target.value].path)}}>
            {Object.entries(sections).filter(([id])=>!['form','shared'].includes(id)).map(([id,s])=><option key={id} value={id}>{s.name}</option>)}
          </select></label>
          {(section === 'direction-print' || section.startsWith('print-')) &&
            <button type="button" disabled={busy} onClick={openMaterials}>Общий каталог материалов</button>}
          <div ref={setBlockPanel} />
          {active && (section === 'excursions' || section.startsWith('tour-')) && blockVisible(draft, blockOrder, 'speakers') &&
            <button type="button" disabled={busy} onClick={() => {
              dialog.current?.close()
              document.getElementById('speaker-manager')?.click()
            }}>Управление спикерами</button>}
          {active && (section === 'excursions' || section.startsWith('tour-')) && blockVisible(draft, blockOrder, 'gallery') &&
            <button type="button" disabled={busy} onClick={() => {
              dialog.current?.close()
              document.getElementById('tour-gallery')?.scrollIntoView({ block: 'start' })
            }}>Фото и видео · Как это было</button>}
          {section.startsWith('print-') && blockVisible(draft, blockOrder, 'materials') && <button type="button" onClick={() => {
            dialog.current?.close()
            document.getElementById('materials')?.scrollIntoView({ block: 'start' })
          }}>Управление материалами</button>}
          {section === 'direction-print' && blockVisible(draft, blockOrder, 'offer') && <button type="button" onClick={() => {
            dialog.current?.close()
            document.getElementById('print-manager')?.scrollIntoView({ block: 'start' })
          }}>Управление видами печати</button>}
          {active && section === 'advertising' && blockVisible(draft, blockOrder, 'catalog') && <button type="button" onClick={() => {
            dialog.current?.close()
            document.getElementById('open-signage-manager')?.click()
          }}>Управление конструкциями</button>}
          {section === 'projects' && <button type="button" onClick={() => {
            dialog.current?.close()
            document.getElementById('open-project-catalog')?.click()
          }}>Управление проектами</button>}
          {section === 'projects' && blockVisible(draft, blockOrder, 'projects') && <button type="button" onClick={() => {
            dialog.current?.close()
            document.getElementById('catalog-order')?.scrollIntoView({ block: 'start' })
          }}>Порядок проектов</button>}
          {projectCover && blockVisible(draft, blockOrder, 'gallery') && <button type="button" onClick={() => {
            dialog.current?.close()
            document.getElementById('project-gallery-layout')?.scrollIntoView({ block: 'start' })
          }}>Расположение фото в галерее</button>}
          {projectCover && <label>Обложка и галерея<select value="" onChange={event => choose(event.target.value)}>
            <option value="">Выбрать фото или видео</option>
            {contextual.filter(item => item.videoKey).map(item =>
              <option key={item.key} value={item.key}>{item.label}</option>)}
          </select></label>}
          {section === 'direction-design' && blockVisible(draft, blockOrder, 'gallery') && <button type="button" onClick={() => {
            dialog.current?.close()
            document.getElementById('studio-gallery-editor')?.scrollIntoView({ block: 'start' })
          }}>Галерея студии</button>}
          {section === 'home' && <>
            <label>Коллаж · фото и видео<select value="" onChange={e => choose(e.target.value)}>
              <option value="">Выбрать место в коллаже</option>
              {orderedHero(draft).map(card => {
                const photoKey = heroPhotoKey(card)
                return <option key={photoKey} value={photoKey}>{contextual.find(f => f.key === photoKey)?.label}</option>
              })}
            </select></label>
            <label>Направления · фото и видео<select value="" onChange={e => choose(e.target.value)}>
              <option value="">Выбрать направление</option>
              {contextual.filter(f => f.key.startsWith('site.home.direction.')).map(f =>
                <option key={f.key} value={f.key}>{f.label.slice('Направления · '.length)}</option>)}
            </select></label>
          </>}
          {hasSlider && blockVisible(draft, blockOrder, sliderBlock) && <>
            <button type="button" onClick={() => {
              dialog.current?.close()
              document.getElementById('project-slider-editor')?.scrollIntoView({ block: 'start' })
            }}>{section === 'home' ? 'Выбранные проекты' : 'Проекты в слайдере'}</button>
            <button type="button" onClick={() => {
              dialog.current?.close()
              document.getElementById('project-slider-height')?.scrollIntoView({ block: 'start' })
            }}>Высота слайдера</button>
          </>}
          <label>Свойства и поля страницы<select value="" onChange={e=>choose(e.target.value)}>
            <option value="">Выбрать поле</option>{contextual.map(f=><option key={f.key} value={f.key}>{f.label.slice(0,85)}</option>)}
          </select></label>
          <MenuOrderEditor />
          <button disabled={dirty || busy} onClick={()=>{setSettings(false);setSavedPreview(390)}}>Предпросмотр по ширине экрана</button>
          <button disabled={dirty || busy || !server.canRollback} onClick={()=>mutate('rollback')}>Вернуть предыдущую публикацию</button>
        </>}
      </dialog>}
    </InlineEditing.Provider>
  </PublishedSite.Provider>
}
