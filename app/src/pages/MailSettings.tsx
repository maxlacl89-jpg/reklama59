import { useEffect, useState } from 'react'
import { Send } from 'lucide-react'
import { cms } from '@/lib/site-cms'
import './MailSettings.css'

const empty = { host: '', port: '465', login: '', sender: '' }
type Config = typeof empty
type Action = 'save' | 'test' | 'enable' | 'pause'

const outcomes = {
  queued: 'Тестовое письмо в очереди…',
  sending: 'Отправляем тестовое письмо…',
  sent: 'Сервер принял тестовое письмо. Проверьте входящие и папку «Спам».',
  auth: 'Не удалось войти. Проверьте логин и пароль приложения.',
  tls: 'Не удалось установить защищённое соединение. Проверьте сервер и порт.',
  unreachable: 'Нет связи с SMTP-сервером. Проверьте адрес и порт.',
  rejected: 'Сервер отклонил письмо. Проверьте адрес отправителя и разрешение на отправку.',
  timeout: 'Время ожидания истекло. Проверьте ящик перед повторным тестом.',
  failed: 'Ошибка отправки. Проверьте настройки SMTP и повторите тест.',
}
interface Status {
  version: number
  config: Config | null
  hasPassword: boolean
  enabled: boolean
  current: boolean
  verified: boolean
  online: boolean
  waiting: number
  outcome: keyof typeof outcomes | null
}
const errors: Record<string, string> = {
  STALE: 'Настройки уже изменились. Закройте и снова откройте «Почту и интеграции».',
  BUSY: 'Дождитесь результата предыдущего теста.',
  COOLDOWN: 'Между тестовыми письмами должно пройти 30 секунд.',
  BAD_HOST: 'Укажите имя SMTP-сервера без https:// и номера порта.',
  BAD_ADDRESS: 'Проверьте логин и укажите полный адрес отправителя.',
  PASSWORD_REQUIRED: 'Введите пароль для этого подключения.',
  BAD_PASSWORD: 'Проверьте пароль. Он не должен содержать переносов строк.',
  TEST_REQUIRED: 'Сначала успешно отправьте тестовое письмо.',
}

async function request(operation: Action | 'read', version_no?: number, payload?: Config & { password: string }): Promise<Status> {
  if (!cms) throw new Error()
  const { data, error } = await cms.rpc('callback_smtp_admin', { operation, version_no, payload })
  if (error || !data) throw new Error(error?.message)
  return data
}

export default function MailSettings() {
  const [status, setStatus] = useState<Status>()
  const [fields, setFields] = useState(empty)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const pending = status?.outcome === 'queued' || status?.outcome === 'sending'
  const version = status?.version

  useEffect(() => {
    if (version !== undefined && !pending) return
    let cancelled = false
    let timer: number
    async function refresh() {
      try {
        const next = await request('read')
        if (cancelled) return
        setFields(next.config ?? empty)
        setStatus(next)
        if (next.outcome === 'queued' || next.outcome === 'sending') {
          timer = window.setTimeout(refresh, 2000)
        }
      } catch {
        if (!cancelled) setError('Не удалось получить состояние почты. Откройте раздел ещё раз.')
      }
    }
    timer = window.setTimeout(refresh, pending ? 1500 : 0)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [pending, version])

  async function submit(action: Action) {
    if (!status || busy || pending) return
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const edit = action === 'save' || action === 'test'
      const next = await request(action, status.version, edit ? { ...fields, password } : undefined)
      if (edit) {
        setFields(next.config ?? empty)
        setPassword('')
      }
      setStatus(next)
      if (action === 'save') setNotice('Настройки сохранены.')
      if (action === 'pause') setNotice('Отправка приостановлена. Новые копии останутся в очереди.')
      if (action === 'enable') setNotice('Отправка копий включена.')
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : ''
      setError(errors[code] ?? 'Не удалось обновить настройки. Проверьте подключение и откройте раздел ещё раз.')
    } finally {
      setBusy(false)
    }
  }

  if (!status) return <p role={error ? 'alert' : 'status'}>{error || 'Загружаем настройки…'}</p>

  const saved = status.config ?? empty
  const reuse = status.hasPassword && saved.host === fields.host.trim().toLowerCase()
    && saved.port === fields.port && saved.login === fields.login.trim()
  const dirty = Boolean(password) || Object.keys(saved).some(key => saved[key as keyof Config] !== fields[key as keyof Config])
  const outcome = dirty ? null : status.outcome
  const activate = !dirty && status.verified && !status.current
  const change = (key: keyof Config, value: string) => setFields({ ...fields, [key]: value })

  return <form className="mail-settings" onSubmit={event => {
    event.preventDefault()
    void submit('save')
  }} onChange={() => { setError(''); setNotice('') }}>
    <div className="mail-heading">
      <div>Получатель копий и тестов<strong>zakaz@rpkreklama59.ru</strong></div>
      <span data-enabled={status.enabled}>{status.enabled ? 'Отправка включена' : 'Отправка выключена'}</span>
    </div>
    {!status.online && <p role="alert">Служба отправки недоступна. Настройки можно сохранить и проверить позже.</p>}
    <fieldset disabled={busy || pending}>
      <div className="mail-fields">
        <label>SMTP-сервер
          <input required autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="smtp.example.ru"
            maxLength={253} value={fields.host} onChange={e => change('host', e.target.value)} />
        </label>
        <label>Порт и защита
          <select value={fields.port} onChange={e => change('port', e.target.value)}>
            <option value="465">465 · TLS</option>
            <option value="587">587 · STARTTLS</option>
          </select>
        </label>
        <label>Логин SMTP
          <input required autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="mail@example.ru"
            maxLength={254} value={fields.login} onChange={e => change('login', e.target.value)} />
        </label>
        <label>Пароль приложения
          <input type="password" autoComplete="new-password" required={!reuse} maxLength={1024}
            placeholder={reuse ? 'Пароль сохранён' : 'Введите пароль'}
            value={password} onChange={e => setPassword(e.target.value)} />
        </label>
        <label className="mail-from">Адрес отправителя
          <input type="email" autoComplete="off" maxLength={254} placeholder="Если отличается от логина"
            value={fields.sender} onChange={e => change('sender', e.target.value)} />
        </label>
      </div>
      <p>{!reuse && status.hasPassword ? 'Для нового подключения введите пароль заново. ' : ''}
        Тест сохранит настройки и отправит одно письмо без данных заявок.</p>
      <div className="mail-actions">
        <button type="submit" disabled={!dirty}>Сохранить</button>
        <button className="mail-primary" type="button" onClick={e => {
          if (e.currentTarget.form?.reportValidity()) void submit('test')
        }}><Send size={15} aria-hidden />Отправить тестовое письмо</button>
      </div>
    </fieldset>
    <div role="status" aria-live="polite">
      {outcome && <p className="mail-result" data-state={pending ? 'pending' : status.verified ? 'success' : 'failure'}>{outcomes[outcome]}</p>}
      {notice && <p>{notice}</p>}
    </div>
    {error && <p role="alert">{error}</p>}
    {status.enabled && !status.current && <p>Копии продолжают уходить с прежними настройками.</p>}
    {(activate || status.enabled) && <div className="mail-actions">
      {activate && <button className="mail-primary" type="button" disabled={busy} onClick={() => void submit('enable')}>
        {status.enabled ? 'Применить для заявок' : 'Включить отправку'}</button>}
      {status.enabled && <button type="button" disabled={busy || pending} onClick={() => void submit('pause')}>Приостановить</button>}
    </div>}
    {!status.enabled && <p>Для отправки заявок нужен успешный тест и отдельное включение.
      {status.waiting > 0 && ' После включения уйдут и копии из очереди (' + status.waiting + ').'}</p>}
  </form>
}
