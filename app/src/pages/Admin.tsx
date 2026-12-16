import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import type { ReactNode } from 'react'
import { InlineEditing } from '@/components/site/InlineField'
import { cms, siteAdmin, signedPhotos, PublishedSite, useSiteSnapshot } from '@/lib/site-cms'
import type { CmsPhoto, CmsContent, CmsDraft } from '@/lib/site-cms'
import { editorField, pageFields, sections } from '@/lib/site-fields'
import { LogOut } from 'lucide-react'
import './Admin.css'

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
  const object = crypto.randomUUID() + '.webp'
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
  const [writing, setWriting] = useState(true)
  const [selected, setSelected] = useState('')
  const [settings, setSettings] = useState(false)
  const [savedPreview, setSavedPreview] = useState(0)
  const returnTo = new URLSearchParams(location.search).get('return') || '/'
  const destination = /^\/(?![\/\\])/.test(returnTo) && !returnTo.includes('\\') && !returnTo.startsWith('/admin') ? returnTo : '/'
  const section = Object.keys(sections).find(id => !['shared', 'form'].includes(id) && sections[id].path === location.pathname) ?? 'missing'

  const [account, setAccount] = useState<string | null | undefined>(cms ? undefined : null)
  const [server, setServer] = useState<CmsDraft | null>(null)
  const [draft, setDraft] = useState<CmsContent>({})
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const active = Boolean(server && enabled && writing && !login)
  const dialog = useRef<HTMLDialogElement>(null)
  const sessionId = useRef<string | null>(null)
  const wantsDraft = enabled || login
  const dirty = Boolean(server && draft !== server.draft)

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
    document.body.toggleAttribute('data-site-editing', active)
    return () => document.body.removeAttribute('data-site-editing')
  }, [active])
  useEffect(() => {
    if (selected || settings || savedPreview) dialog.current?.showModal()
  }, [selected, settings, savedPreview])
  useEffect(() => { setSelected(''); setSettings(false); setSavedPreview(0) }, [location.pathname])

  async function run(action: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('')
    try { await action() } catch (e) { setError(reason(e)) } finally { setBusy(false) }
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
  function change(key: string, value: string | CmsPhoto | undefined) {
    setDraft(old => {
      if (old[key] === value) return old
      const next = { ...old }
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
      setServer(state); setDraft(state.draft)
      if (op !== "save") await published.refresh()
      setNotice({ save: 'Черновик сохранён', publish: 'Сайт опубликован', rollback: 'Предыдущая версия восстановлена' }[op])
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
  const contextual = settings || selected ? pageFields(section, draft) : []
  const field = contextual.find(f => f.key === selected) ?? editorField(selected)
  const current = draft[selected]
  const photo = current && typeof current === 'object' ? current : { alt: '', x: 50, y: 50 }
  const close = () => { setSelected(''); setSettings(false); setSavedPreview(0) }
  const tooLong = Object.entries(draft).find(([, v]) => typeof v === 'string' && Array.from(v).length > 4000)
  const lengthError = tooLong ? 'Сократите текст «' + (editorField(tooLong[0])?.label || tooLong[0]) + '» до 4000 символов.' : ''
  const status = error || lengthError || notice || (dirty ? 'Черновик изменён' : writing ? 'Нажмите на текст или фото' : 'Предпросмотр черновика')
  return <PublishedSite.Provider value={{ ...published, content: draft, urls, annotate: active }}>
    <InlineEditing.Provider value={{ active, busy, change, choose: key => { if (!busy) {setSettings(false); setSelected(key)} } }}>
      {children}
      <aside className="inline-tools" aria-label="Редактор сайта" data-lenis-prevent>
        <span className="inline-state" role={error || lengthError ? 'alert' : 'status'}>{status}</span>
        <div className="inline-actions">
          <button onClick={() => setWriting(v => !v)} aria-pressed={writing}>{writing ? 'Просмотр' : 'Править'}</button>
          <button onClick={() => setSettings(true)}>Страница</button>
          <button disabled={busy || !dirty || Boolean(tooLong)} onClick={() => mutate('save')}>Сохранить</button>
          <button className="primary" disabled={busy || dirty} onClick={() => mutate('publish')}>Опубликовать</button>
        </div>
        <button type="button" className="inline-exit" disabled={busy} onClick={logout} aria-label="Выйти из редактора" title="Выйти из редактора">
          <LogOut size={16} aria-hidden="true" />
          Выйти
        </button>
      </aside>
      {(field || settings || savedPreview > 0) && <dialog ref={dialog} className={savedPreview ? 'inline-dialog preview' : 'inline-dialog'} data-lenis-prevent
        aria-label={savedPreview ? 'Предпросмотр' : field?.label || 'Настройки страницы'} onClose={close}>
        <button className="inline-close" onClick={() => dialog.current?.close()} aria-label="Закрыть">×</button>
        {savedPreview ? <>
          <div className="inline-row"><button onClick={() => setSavedPreview(390)}>Телефон</button><button onClick={() => setSavedPreview(1440)}>Компьютер</button></div>
          <div className="inline-frame"><iframe title="Предпросмотр" width={savedPreview} src={location.pathname + '?cms-preview=draft'} /></div>
        </> : field ? <>
          <h2>{field.label}</h2>
          {field.photo ? <>
            {(photo.object || field.value) && <img className="inline-thumb" src={photo.object ? urls[photo.object] : field.value} alt={photo.alt} style={{objectPosition: photo.x+'% '+photo.y+'%'}} />}
            <label>{photo.object || field.value ? 'Заменить фото' : 'Добавить фото'}<input type="file" accept="image/*" disabled={busy} onChange={event => {
              const file = event.target.files?.[0]; event.target.value = ''; if (!file) return
              void run(async () => {
                const object = await uploadPhoto(file)
                const next = { ...photo, object }
                const signed = await signedPhotos({ [selected]: next })
                if (!sessionId.current) return
                setUrls(previous => ({...previous,...signed})); change(selected,next)
              })
            }} /></label>
            <label>Описание<input disabled={busy} maxLength={1000} value={photo.alt} onChange={event => change(selected,{...photo,alt:event.target.value})} /></label>
            {(['x','y'] as const).map(axis => <label key={axis}>{axis==='x' ? 'Кадр по горизонтали' : 'Кадр по вертикали'}<input type="range" min="0" max="100" disabled={busy} value={photo[axis]} onChange={e=>change(selected,{...photo,[axis]:Number(e.target.value)})} /></label>)}
          </> : <label>Значение<textarea autoFocus value={typeof current === 'string' ? current : field.value} maxLength={4000} onChange={e=>change(selected,e.target.value)} /></label>}
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} onClick={() => dialog.current?.close()}>Готово</button>
        </> : <>
          <h2>Страница</h2>
          <label>Перейти к разделу<select value={section} onChange={e=>{close();navigate(sections[e.target.value].path)}}>
            {Object.entries(sections).filter(([id])=>!['form','shared'].includes(id)).map(([id,s])=><option key={id} value={id}>{s.name}</option>)}
          </select></label>
          <label>Свойства и поля страницы<select value="" onChange={e=>{setSelected(e.target.value);setSettings(false)}}>
            <option value="">Выбрать поле</option>{contextual.map(f=><option key={f.key} value={f.key}>{f.label.slice(0,85)}</option>)}
          </select></label>
          <button disabled={dirty || busy} onClick={()=>{setSettings(false);setSavedPreview(390)}}>Предпросмотр по ширине экрана</button>
          <button disabled={dirty || busy || !server.canRollback} onClick={()=>mutate('rollback')}>Вернуть предыдущую публикацию</button>
        </>}
      </dialog>}
    </InlineEditing.Provider>
  </PublishedSite.Provider>
}
