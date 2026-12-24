import { useMemo, useState } from 'react'
import { useInlineEditing } from '@/components/site/InlineField'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import {
  materialDeletedKey, planMaterialBatch, type materialInventory, type MaterialBatchMode, type MaterialPatch,
} from '@/lib/print-materials'

const modes = {
  add: ['Добавить', 'Добавим недостающие материалы в конец списка. Порядок и видимость остальных сохранятся.'],
  remove: ['Убрать', 'Уберём материалы только с отмеченных страниц. Карточки останутся в каталоге.'],
  replace: ['Заменить', 'Для всей группы останутся только отмеченные виды печати. Скрытые карточки сохранят свой статус.'],
  hide: ['Скрыть', 'Скроем уже размещённые материалы на отмеченных страницах. Их позиции сохранятся.'],
  show: ['Показать', 'Вернём ранее скрытые материалы на отмеченных страницах. Новых привязок не появится.'],
} satisfies Record<MaterialBatchMode, [string, string]>

type Props = {
  action: 'batch' | 'batch-remove' | 'batch-restore'
  items: ReturnType<typeof materialInventory>
  cancel: () => void
  apply: (patch: MaterialPatch, message: string) => void
}

export default function MaterialBatch({ action, items, cancel, apply }: Props) {
  const { busy } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const [mode, setMode] = useState<MaterialBatchMode>('add')
  const [targets, setTargets] = useState<string[]>([])
  const plan = useMemo(() => planMaterialBatch(content, items.map(item => item.id), mode, targets),
    [content, items, mode, targets])
  const { rows, added, removed, hidden, shown, overflow } = plan
  const editing = action === 'batch'
  const deleting = action === 'batch-remove'
  const all = rows.length > 0 && rows.every(row => row.checked)
  const changes = added + removed + hidden + shown
  const summary = [
    added && 'Добавится привязок — ' + added, removed && 'Снимется привязок — ' + removed,
    hidden && 'Будет скрыто — ' + hidden, shown && 'Будет показано — ' + shown,
  ].filter(Boolean).join(' · ')
  const pageNames = editing ? [] : [...new Set(items.flatMap(item => item.uses.map(use => field(use.titleKey) || use.slug)))]
  const title = editing ? 'Где показывать' : deleting ? 'Переместить в корзину?' : 'Восстановить материалы?'

  function commit() {
    if (busy || !items.length) return
    if (editing) {
      if (!changes || overflow) return
      apply(plan.changes, 'Обновлено привязок — ' + changes + '.')
    } else {
      const patch = Object.fromEntries(items.map(item => [materialDeletedKey(item.id), deleting ? '1' : undefined]))
      apply(patch, (deleting ? 'Перемещено в корзину — ' : 'Восстановлено материалов — ') + items.length + '.')
    }
  }

  return <>
    <div className="mc-content mc-batch">
      <h3>{title}</h3>
      <details className="mc-picked" open={!editing}>
        <summary>Выбрано материалов — {items.length}
          <span>{items.slice(0, 3).map(item => field(item.key + 'title') || 'Без названия').join(', ')}{items.length > 3 && '…'}</span>
        </summary>
        <ul>{items.map(({ id, key }) => <li key={id}>
          <img alt="" src={field(key + 'photo').split('#cms=')[0]} loading="lazy" />
          {field(key + 'title') || 'Без названия'}
        </li>)}</ul>
      </details>
      {editing ? <>
        <div className="mc-modes" role="group" aria-label="Действие с выбранными материалами">
          {(Object.keys(modes) as MaterialBatchMode[]).map(id => <button key={id} type="button" aria-pressed={mode === id}
            onClick={() => { if (mode !== id) { setMode(id); setTargets([]) } }}>{modes[id][0]}</button>)}
        </div>
        <p>{modes[mode][1]}</p>
        <div className="mc-dest-head">
          <h4>Виды печати</h4>
          {!!rows.length && <button type="button" onClick={() => setTargets(all ? [] : rows.map(row => row.slug))}>
            {all ? 'Снять все' : 'Выбрать все'}
          </button>}
        </div>
        {!rows.length && <p>Сначала добавьте или восстановите вид печати.</p>}
        <div className="mc-dest-grid">
          {rows.map(row => {
            const name = field(row.titleKey) || row.slug
            const note = [row.pageHidden && 'Вид скрыт', row.blockHidden && 'Блок скрыт',
              row.local && 'Есть своя версия'].filter(Boolean).join(' · ')
            return <label key={row.slug} data-checked={row.checked} data-removing={row.difference < 0}>
              <input type="checkbox" checked={row.checked} aria-label={name} aria-describedby={'mc-info-' + row.slug}
                onChange={event => setTargets(event.target.checked ? [...targets, row.slug] : targets.filter(slug => slug !== row.slug))} />
              <span>{name}
                <small id={'mc-info-' + row.slug}>Привязано {row.linked} из {items.length}
                  {row.concealed > 0 && ' · скрыто ' + row.concealed}
                  {note && <span>{note}</span>}
                </small>
              </span>
              {!!row.difference && <b>{row.difference > 0 && '+'}{row.difference}</b>}
            </label>
          })}
        </div>
      </> : <>
        <p>{deleting ? 'После публикации эти материалы исчезнут со всех страниц. Фотографии и привязки сохранятся в корзине.'
          : 'Карточки вернутся в каталог с прежними привязками и настройками видимости.'}</p>
        {!!pageNames.length && <p>Затронутые виды печати — {pageNames.join(', ')}.</p>}
      </>}
    </div>
    <div className="mc-footer mc-batch-end">
      {editing && (overflow ? <span role="alert">Слишком много материалов на странице «{field(overflow)}».</span>
        : <span role="status">{summary || (targets.length ? 'Нет изменений' : 'Отметьте нужные виды печати')}</span>)}
      <button type="button" className="mc-text" onClick={cancel}>Отмена</button>
      <button type="button" className={deleting ? 'mc-danger' : 'mc-primary'}
        disabled={busy || !items.length || (editing && (!changes || !!overflow))} onClick={commit}>
        {editing ? 'Применить изменения' : deleting ? 'Переместить в корзину' : 'Восстановить выбранные'}
      </button>
    </div>
  </>
}
