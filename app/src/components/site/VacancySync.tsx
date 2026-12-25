import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronRight, RefreshCw, X } from 'lucide-react'
import { cms, useSiteSnapshot } from '@/lib/site-cms'
import { hhLink, type HhJob } from '@/lib/vacancies'

type ChangedJob = Pick<HhJob, 'id' | 'title'>
type SyncStatus = {
  pending: boolean
  delayed: boolean
  lastAttempt?: string | null
  lastChange?: { date: string; addedJobs: ChangedJob[]; archivedJobs: ChangedJob[] } | null
  lastSuccess: string | null
  added: number | null
  archived: number | null
  addedJobs: ChangedJob[] | null
  archivedJobs: ChangedJob[] | null
  failed: boolean
}

type ChangeList = {
  kind: 'added' | 'archived'
  date: string
  count: number
  jobs: ChangedJob[] | null
}

const permTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Yekaterinburg', dateStyle: 'short', timeStyle: 'medium',
})

function VacancyChangeDialog({ list, close }: { list: ChangeList; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const added = list.kind === 'added'
  useEffect(() => { dialog.current?.showModal() }, [])

  return <dialog ref={dialog} className="vacancy-dialog vacancy-change-dialog" data-lenis-prevent
    onClose={close} aria-labelledby="vacancy-change-title">
    <header>
      <h2 id="vacancy-change-title">{added ? 'Добавленные вакансии' : 'Ушли в архив'}</h2>
      <button type="button" aria-label="Закрыть" onClick={() => dialog.current?.close()}><X size={20} /></button>
    </header>
    <p>hh.ru · <time dateTime={list.date}>{permTime.format(new Date(list.date))} по Перми</time></p>
    {!list.count ? <p className="vacancy-change-empty">
      {added ? 'За эту проверку вакансий не добавилось.' : 'За эту проверку ни одна вакансия не ушла в архив.'}
    </p> : list.jobs?.length !== list.count
      ? <p className="vacancy-change-empty">Для этой проверки сохранилось только количество вакансий.</p>
      : <ul>
        {list.jobs.map(job => <li key={job.id}>
          <a href={hhLink(job)} target="_blank" rel="noopener noreferrer">
            <span>{job.title}<small>hh.ru · № {job.id}</small></span>
            <ArrowUpRight size={19} aria-hidden="true" />
          </a>
        </li>)}
      </ul>}
  </dialog>
}

export function VacancySync({ disabled }: { disabled: boolean }) {
  const { refreshVacancies, hhJobs } = useSiteSnapshot()
  const [status, setStatus] = useState<SyncStatus>()
  const [sending, setSending] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [done, setDone] = useState(false)
  // Keep the open list and its date together if the next automatic check finishes.
  const [list, setList] = useState<ChangeList | null>(null)
  const current = useRef<AbortController | null>(null)
  const previous = useRef<SyncStatus | undefined>(undefined)

  const check = useCallback(async (request: boolean) => {
    if (!cms) return
    if (current.current && !request) return
    current.current?.abort()
    const controller = new AbortController()
    current.current = controller
    try {
      const { data, error } = await cms.rpc('hh_sync_admin', { request_refresh: request })
        .abortSignal(AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]))
      if (controller.signal.aborted) return
      if (error || !data) throw error
      const next = data as SyncStatus
      if (previous.current && next.lastSuccess !== previous.current.lastSuccess) refreshVacancies()
      if (previous.current?.pending && !next.pending && !next.failed) setDone(true)
      previous.current = next
      setStatus(next)
      setUnavailable(false)
    } catch {
      if (!controller.signal.aborted) setUnavailable(true)
    } finally {
      if (!controller.signal.aborted) {
        current.current = null
        setSending(false)
      }
    }
  }, [refreshVacancies])

  useEffect(() => {
    void check(false)
    return () => {
      current.current?.abort()
      current.current = null
    }
  }, [check])

  useEffect(() => {
    const poll = () => { if (!document.hidden) void check(false) }
    const timer = window.setInterval(poll, status?.pending ? (status.delayed ? 10000 : 1500) : 60000)
    document.addEventListener('visibilitychange', poll)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [check, status?.pending, status?.delayed])

  useEffect(() => {
    if (!done) return
    const timer = window.setTimeout(() => setDone(false), 5000)
    return () => window.clearTimeout(timer)
  }, [done])

  const syncing = sending || !!status?.pending
  const previousChange = status?.added === 0 && status.archived === 0 ? status.lastChange : null
  const changes: ChangeList[] = previousChange ? [
    { kind: 'added', date: previousChange.date, count: previousChange.addedJobs.length, jobs: previousChange.addedJobs },
    { kind: 'archived', date: previousChange.date, count: previousChange.archivedJobs.length, jobs: previousChange.archivedJobs },
  ] : status?.lastSuccess && status.added != null && status.archived != null ? [
    { kind: 'added', date: status.lastSuccess, count: status.added, jobs: status.addedJobs },
    { kind: 'archived', date: status.lastSuccess, count: status.archived, jobs: status.archivedJobs },
  ] : []
  const warning = unavailable ? 'Не удалось получить статус. Проверьте подключение.'
    : status?.delayed ? 'Служба пока не ответила. Запрос в очереди.'
    : !syncing && status?.failed ? 'Не удалось обновить вакансии' +
      (status.lastAttempt ? ' в ' + permTime.format(new Date(status.lastAttempt)) : '') +
      '. Список сохранён. Повторим автоматически через 2 минуты.' : ''

  return <div className="vacancy-sync">
    <button className="vacancy-refresh" type="button" disabled={disabled || syncing || !cms}
      aria-busy={syncing} onClick={() => {
        setDone(false)
        setSending(true)
        void check(true)
      }}>
      <RefreshCw size={16} aria-hidden="true" />
      {syncing ? 'Обновляем вакансии…' : 'Обновить вакансии с hh.ru'}
    </button>
    <div role="status" aria-atomic="true">
      {status?.lastSuccess ? <p>Последняя синхронизация <time dateTime={status.lastSuccess}>
        {permTime.format(new Date(status.lastSuccess))} по Перми</time>
        {hhJobs && hhJobs.length > 0 && <> · Активных в выгрузке с hh.ru — {hhJobs.filter(job => !job.archived).length}</>}
        {previousChange && <> · Без изменений</>}</p>
        : status ? <p>Успешных синхронизаций ещё не было</p>
        : !unavailable && <p>{cms ? 'Проверяем время синхронизации…' : 'Нет подключения к админке'}</p>}
      {previousChange && <p>Последние изменения <time dateTime={previousChange.date}>
        {permTime.format(new Date(previousChange.date))} по Перми</time></p>}
      {changes.length > 0 &&
        <div className="vacancy-changes" role="group" aria-label={previousChange ? 'Последние изменения с hh.ru' : 'Изменения за последнюю успешную синхронизацию с hh.ru'}>
          {changes.map(change => <button key={change.kind} type="button" aria-haspopup="dialog"
            title={change.kind === 'added' ? 'Новые и вернувшиеся из архива вакансии' : 'Вакансии, ушедшие в архив'}
            onClick={() => setList(change)}>
            {change.kind === 'added' ? 'Добавлено' : 'Ушло в архив'}
            <span>{change.count}</span><ChevronRight size={14} aria-hidden="true" />
          </button>)}
        </div>}
      {warning ? <p className="vacancy-warning">{warning}</p>
        : done && !syncing && <p className="vacancy-success">Вакансии обновлены</p>}
    </div>
    {list && <VacancyChangeDialog list={list} close={() => setList(null)} />}
  </div>
}
