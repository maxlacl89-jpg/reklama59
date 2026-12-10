import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { resizeImage } from '@/lib/content'
import { useDirectionsPublished, cms, directionsAdmin, photoAt, signedPhotos } from '@/lib/directions-cms'
import type { CmsPhoto, DirectionsContent, DirectionsDraft } from '@/lib/directions-cms'
import { DIRECTIONS } from '@/data/content'

const photoFields = [
  { key: 'hero.photo', label: 'Фото первого экрана' },
  ...DIRECTIONS.map(({ slug, menu }) => ({ key: `card.${slug}.photo`, label: menu })),
]

interface View {
  content: DirectionsContent
  urls: Record<string, string>
  update?: (field: string, value: string) => void
}

const emptyPhoto = { alt: '', x: 50, y: 50 }
const controls = 'flex flex-wrap items-center gap-3 [&_button]:cursor-pointer [&_button]:rounded-full [&_button]:border [&_button]:px-3 [&_button]:py-1.5 [&_button:disabled]:cursor-default [&_button:disabled]:opacity-45'

function message(error: unknown) {
  if (typeof error === 'object' && error) {
    if ('code' in error && error.code === '40001') return 'Другой редактор изменил страницу. Откройте черновик заново.'
    if ('message' in error) return String(error.message)
  }
  return 'Не удалось выполнить операцию'
}

export function DirectionsEditor({ children }: { children: (view: View) => ReactNode }) {
  const published = useDirectionsPublished()
  const previewOnly = new URLSearchParams(location.search).get('cms-preview') === 'draft'
  const [admin, setAdmin] = useState(false)
  const [login, setLogin] = useState(false)
  const [server, setServer] = useState<DirectionsDraft | null>(null)
  const [draft, setDraft] = useState<DirectionsContent | null>(null)
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [photoKey, setPhotoKey] = useState(photoFields[0].key)
  const [preview, setPreview] = useState(0)
  const photo = (draft && photoAt(draft, photoKey)) ||
    (photoKey === 'hero.photo' ? { ...emptyPhoto, y: 56 } : emptyPhoto)
  const dirty = Boolean(draft && draft !== server?.draft)

  useEffect(() => {
    if (!cms) return
    const client = cms
    let cancelled = false
    let generation = 0
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const current = ++generation
      if (!session) {
        setAdmin(false)
        setDraft(null)
        setServer(null)
        setUrls({})
        setPreview(0)
        if (previewOnly) setError('Черновик доступен только администратору.')
        return
      }
      window.setTimeout(async () => {
        try {
          const state = await directionsAdmin('read')
          const photos = previewOnly ? await signedPhotos(state.draft) : null
          if (cancelled || current !== generation) return
          setAdmin(true)
          if (photos) {
            setServer(state)
            setDraft(state.draft)
            setUrls(photos)
          }
        } catch {
          if (cancelled || current !== generation) return
          setAdmin(false)
          setDraft(null)
          setServer(null)
          setUrls({})
          setPreview(0)
          if (previewOnly) setError('Черновик доступен только администратору.')
        }
      }, 0)
    })
    return () => {
      cancelled = true
      subscription.unsubscribe()
    }
  }, [previewOnly])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (reason) {
      setError(message(reason))
    } finally {
      setBusy(false)
    }
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    void run(async () => {
      if (!cms) return
      const { error } = await cms.auth.signInWithPassword({
        email: String(fields.get('email')), password: String(fields.get('password')),
      })
      if (error) throw error
      try {
        await directionsAdmin('read')
        setAdmin(true)
        setLogin(false)
      } catch (reason) {
        await cms.auth.signOut()
        if (typeof reason === 'object' && reason && 'code' in reason && reason.code === '42501') {
          throw new Error('У этого аккаунта нет прав администратора.')
        }
        throw reason
      }
    })
  }

  function openDraft() {
    return run(async () => {
      const state = await directionsAdmin('read')
      setUrls(await signedPhotos(state.draft))
      setServer(state)
      setDraft(state.draft)
    })
  }

  function update(field: string, value: string | CmsPhoto) {
    setDraft((current) => current && current[field] !== value ? { ...current, [field]: value } : current)
  }

  function upload(file?: File) {
    if (!file) return
    return run(async () => {
      if (!cms) return
      const jpeg = await (await fetch(await resizeImage(file))).blob()
      const object = `${crypto.randomUUID()}.jpg`
      const { error } = await cms.storage.from('directions').upload(object, jpeg, { contentType: 'image/jpeg' })
      if (error) throw error
      const next = { ...photo, object }
      const signed = await signedPhotos({ [photoKey]: next })
      setUrls((previous) => ({ ...previous, ...signed }))
      update(photoKey, next)
    })
  }

  function mutate(operation: 'save' | 'publish' | 'rollback') {
    if (!server || !draft) return
    return run(async () => {
      const state = await directionsAdmin(operation, server.revision, operation === 'save' ? draft : undefined)
      setServer(state)
      setDraft(state.draft)
      setNotice({ save: 'Черновик сохранён', publish: 'Страница опубликована', rollback: 'Предыдущая версия восстановлена' }[operation])
      if (operation !== 'save') await published.refresh()
    })
  }

  if (previewOnly) {
    if (!cms) return <p className="editorial-wrap editorial-section">Админка не подключена.</p>
    if (!draft || !admin) return <p className="editorial-wrap editorial-section" role="status">{error || 'Загрузка черновика…'}</p>
    return <>{children({ content: draft, urls })}</>
  }

  return (
    <>
      <div inert={preview > 0 || (busy && Boolean(draft))} className={draft ? 'editing' : undefined}>
        {children(draft ? { content: draft, urls, update } : published)}
      </div>
      {cms && (
        <section className="editorial-wrap py-4" aria-label="Администрирование направлений">
          {published.failed && <p role="status">Не удалось загрузить опубликованные изменения. Показано исходное наполнение.</p>}
          {draft && server ? (
            <div className="fixed inset-x-0 bottom-0 z-[70] max-h-[45dvh] overflow-auto border-t bg-white p-3 text-sm shadow-lg">
              <div className={controls}>
                <button disabled={busy || !dirty} onClick={() => void mutate('save')}>Сохранить черновик</button>
                <button disabled={busy || dirty} onClick={() => setPreview(390)}>Предпросмотр</button>
                <button disabled={busy || dirty} onClick={() => void mutate('publish')}>Опубликовать</button>
                <button disabled={busy || dirty || !server.canRollback} onClick={() => void mutate('rollback')}>Вернуть предыдущую версию</button>
                <button disabled={busy} onClick={() => {
                  if (!dirty || window.confirm('Закрыть редактор и отбросить несохранённые изменения?')) {
                    setDraft(null)
                    setNotice('')
                    setError('')
                  }
                }}>Закрыть редактор</button>
              </div>
              <fieldset disabled={busy} className="mt-2 flex flex-wrap items-center gap-3">
                <label>Фотография <select value={photoKey} onChange={(event) => setPhotoKey(event.target.value)}>
                  {photoFields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                </select></label>
                <label>Заменить <input key={photoKey} type="file" accept="image/*" onChange={(event) => {
                  void upload(event.target.files?.[0])
                  event.target.value = ''
                }} /></label>
                <label>Описание <input className="border px-1" value={photo.alt} onChange={(e) => update(photoKey, { ...photo, alt: e.target.value })} /></label>
                <label>По горизонтали <input type="range" min="0" max="100" value={photo.x} onChange={(e) => update(photoKey, { ...photo, x: Number(e.target.value) })} /></label>
                <label>По вертикали <input type="range" min="0" max="100" value={photo.y} onChange={(e) => update(photoKey, { ...photo, y: Number(e.target.value) })} /></label>
              </fieldset>
              {dirty && <p>Есть несохранённые изменения.</p>}
              {notice && <p role="status">{notice}</p>}
              {error && <p role="alert">{error}</p>}
            </div>
          ) : (
            <div className={controls}>
              {admin ? <>
                <button disabled={busy} onClick={() => void openDraft()}>Править направления</button>
                <button disabled={busy} onClick={() => void run(async () => {
                  if (!cms) return
                  const { error } = await cms.auth.signOut()
                  if (error) throw error
                })}>Выйти</button>
              </> : <button disabled={busy} onClick={() => setLogin(!login)}>Вход для сотрудников</button>}
              {login && !admin && (
                <form onSubmit={signIn} className={controls}>
                  <label>Почта <input required name="email" type="email" className="border" autoComplete="username" /></label>
                  <label>Пароль <input required name="password" type="password" className="border" autoComplete="current-password" /></label>
                  <button disabled={busy}>Войти</button>
                </form>
              )}
              {error && <p role="alert">{error}</p>}
            </div>
          )}
        </section>
      )}
      {preview > 0 && (
        <div role="dialog" aria-modal="true" aria-label="Предпросмотр черновика" className="fixed inset-0 z-[90] flex flex-col items-center gap-2 bg-[#16150F]/90 p-3">
          <div className={`${controls} text-white`}>
            <button onClick={() => setPreview(390)}>Телефон</button>
            <button onClick={() => setPreview(1440)}>Компьютер</button>
            <button onClick={() => setPreview(0)}>Закрыть предпросмотр</button>
          </div>
          <div className="min-h-0 w-full flex-1 overflow-auto text-center">
            <iframe title="Предпросмотр направлений" className="inline-block h-full bg-white" style={{ width: preview }} src="/directions?cms-preview=draft" />
          </div>
        </div>
      )}
    </>
  )
}
