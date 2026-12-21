import { useEffect, useRef, useState } from 'react'
import { Mail, RefreshCw, X } from 'lucide-react'
import { cms } from '@/lib/site-cms'
import { callSlots, displayPhone, type CallSlot } from '@/lib/callback'
import MailSettings from './MailSettings'
import './CallbackInbox.css'

interface Request {
  id: string
  created_at: string
  name: string
  phone: string
  message: string
  slot: CallSlot
  page: string
  completed: boolean
  mail?: { sent_at: string | null; failed: boolean }
}

const date = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Yekaterinburg', dateStyle: 'medium', timeStyle: 'short',
})
const pageSize = 20

export default function CallbackInbox() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [unread, setUnread] = useState(0)
  const [integrations, setIntegrations] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [items, setItems] = useState<Request[]>([])
  const [page, setPage] = useState(0)
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function countOpen() {
      if (!cms || document.hidden) return
      const { count } = await cms.from('callback_requests').select('id', { head: true, count: 'exact' }).eq('completed', false)
      if (!cancelled && count !== null) setUnread(count)
    }
    void countOpen()
    const timer = window.setInterval(countOpen, 60000)
    document.addEventListener('visibilitychange', countOpen)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', countOpen)
    }
  }, [])

  async function load(done: boolean, index = 0) {
    if (!cms) return
    setBusy(true)
    setError('')
    const start = index * pageSize
    const { data, error, count } = await cms.from('callback_requests').select('*', { count: 'exact' })
      .eq('completed', done).order('created_at', { ascending: false }).order('id')
      .range(start, start + pageSize - 1)
    if (error) {
      setError('Не удалось получить заявки. Проверьте подключение и обновите список.')
    } else {
      if (index && !data.length) return load(done, index - 1)
      if (!done) setUnread(count ?? 0)
      setCompleted(done)
      setPage(index)
      setMore(start + data.length < (count ?? 0))
      // Delivery metadata is optional. The inbox also works before the mail migration.
      const { data: jobs } = data.length
        ? await cms.from('callback_deliveries').select('request_id,sent_at,failed')
          .eq('channel', 'mail').in('request_id', data.map(row => row.id))
        : { data: [] }
      setItems(data.map(row => ({ ...row, mail: jobs?.find(job => job.request_id === row.id) })))
    }
    setBusy(false)
  }

  async function change(item: Request, remove = false) {
    if (!cms || (remove && !window.confirm('Удалить обработанную заявку и контактные данные без возможности восстановления?'))) return
    setBusy(true)
    const table = cms.from('callback_requests')
    const query = remove ? table.delete() : table.update({ completed: !item.completed })
    const { error } = await query.eq('id', item.id).eq('completed', item.completed).select('id').single()
    if (error) {
      setError('Не удалось изменить заявку. Обновите список и попробуйте ещё раз.')
      setBusy(false)
      return
    }
    if (item.completed && !remove) setUnread(value => value + 1)
    await load(completed, page)
  }

  return <>
    <button disabled={busy} onClick={() => {
      dialog.current?.showModal()
      void load(false)
    }}>Заявки{unread > 0 ? ' · ' + unread : ''}</button>
    <dialog className="callback-inbox" ref={dialog} data-lenis-prevent aria-labelledby="inbox-title"
      onClose={() => { setItems([]); setIntegrations(false) }}>
      <div className="inbox-row">
        <h2 id="inbox-title">Заявки на звонок</h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Закрыть"><X size={18} /></button>
      </div>
      <div className="inbox-row">
        <button disabled={busy} aria-pressed={!completed} onClick={() => void load(false)}>Новые · {unread}</button>
        <button disabled={busy} aria-pressed={completed} onClick={() => void load(true)}>Обработанные</button>
        <button disabled={busy} onClick={() => void load(completed, page)} aria-label="Обновить список"><RefreshCw size={16} /></button>
      </div>
      {error && <p role="alert">{error}</p>}
      <details className="inbox-integrations" open={integrations}
        onToggle={event => setIntegrations(event.currentTarget.open)}>
        <summary>Почта и интеграции</summary>
        {integrations && <MailSettings />}
        <div><strong>Битрикс24</strong><span>Обратные звонки не подключены</span></div>
        <p>Заявки из встроенных CRM-форм поступают напрямую в Битрикс24 и в этом списке не отображаются.</p>
      </details>
      {busy && <p role="status">Обновляем список…</p>}
      {!error && !busy && !items.length && <p>{completed ? 'Обработанных заявок пока нет.' : 'Новых заявок пока нет.'}</p>}
      {items.map(item => (
        <article key={item.id}>
          <div className="inbox-row">
            <time dateTime={item.created_at}>{date.format(new Date(item.created_at))} · Пермь</time>
            <span>{item.page}</span>
          </div>
          <a href={'tel:' + item.phone}>{displayPhone(item.phone)}</a> {item.name}
          <p>Позвонить · {item.slot === 'any' ? 'в рабочее время' : callSlots[item.slot] + ' ч по Перми'}</p>
          {item.message && <p className="inbox-message">{item.message}</p>}
          {item.mail && <p className="inbox-mail" data-failed={item.mail.failed}>
            <Mail size={15} aria-hidden />
            {item.mail.sent_at ? 'Передано почтовому серверу · ' + date.format(new Date(item.mail.sent_at))
              : item.mail.failed ? 'Ошибка отправки. Повторим автоматически' : 'Копия письма в очереди'}
          </p>}
          <div className="inbox-row">
            <button disabled={busy} onClick={() => void change(item)}>{item.completed ? 'Вернуть в новые' : 'Отметить обработанной'}</button>
            {item.completed && <button className="inbox-delete" disabled={busy} onClick={() => void change(item, true)}>Удалить</button>}
          </div>
        </article>
      ))}
      {(page > 0 || more) && <div className="inbox-row">
        <button disabled={busy || page === 0} onClick={() => void load(completed, page - 1)}>Назад</button>
        <span>{page + 1}</span>
        <button disabled={busy || !more} onClick={() => void load(completed, page + 1)}>Дальше</button>
      </div>}
    </dialog>
  </>
}
