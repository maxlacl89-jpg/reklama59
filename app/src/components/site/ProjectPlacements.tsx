import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { directionChoice, planPlacements, type PlacementEdits, type ProjectSliders } from '@/lib/project-placements'
import { projectPrefix, projectState } from '@/lib/project-catalog'
import { textAt, useSiteSnapshot, type CmsPatch } from '@/lib/site-cms'

type Plan = ReturnType<typeof planPlacements>

export function PlacementOptions({ groups, plan, edits, onChange }: {
  groups: ProjectSliders
  plan: Plan
  edits: PlacementEdits
  onChange: (edits: PlacementEdits) => void
}) {
  const size = plan.projects.length
  const { main, directions, studio } = groups

  function box(key: string, label: string) {
    const count = plan.counts.get(key) ?? 0
    const mixed = count > 0 && count < size
    const next = edits[key] === undefined ? count : edits[key] ? size : 0
    const changed = count !== next
    return <label className="pm-box" data-change={changed ? next ? 'add' : 'remove' : undefined}>
      <input type="checkbox" aria-label={label} checked={next === size}
        ref={node => { if (node) node.indeterminate = mixed && !changed }}
        onChange={event => {
          // A third click restores a mixed selection without affecting other rows.
          const value = mixed && edits[key] === false ? undefined : event.target.checked
          onChange({ ...edits, [key]: value })
        }} />
      {size > 1 && <span>{next}/{size}</span>}
    </label>
  }

  function groupTitle(name: string, keys: string[]) {
    const all = keys.every(key => edits[key] ?? plan.counts.get(key) === size)
    return <button type="button" className="pm-text" aria-label={(all ? 'Снять все · ' : 'Выбрать все · ') + name}
      onClick={() => onChange({ ...edits, ...Object.fromEntries(keys.map(key => [key, !all])) })}>
      {all ? 'Снять все' : 'Выбрать все'}
    </button>
  }

  function nameOf(slider: ProjectSliders['main'][number]) {
    return <span>{slider.name}{slider.hidden && <small>Блок скрыт или удалён</small>}</span>
  }

  return <div className="pm-matrix">
    <p>«В каталоге» включает проект в фильтр на странице «Проекты». «В слайдере» показывает его на странице направления.</p>
    {size > 1 && <p>Черта означает, что выбрана часть проектов. Оставьте её, чтобы сохранить различия.</p>}
    <div className="pm-directions">
      <div className="pm-matrix-row pm-matrix-head">
        <strong>Направления</strong>
        <span>В каталоге{groupTitle('Каталог', directions.map(d => directionChoice(d.slug)))}</span>
        <span>В слайдере{groupTitle('Направления', directions.map(d => d.key))}</span>
      </div>
      {directions.map(d => <div key={d.key} className="pm-matrix-row">
        {nameOf(d)}
        {box(directionChoice(d.slug), 'В каталоге · ' + d.name)}
        {box(d.key, 'В слайдере · ' + d.name)}
      </div>)}
    </div>
    {([['Другие слайдеры', main], ['Виды работ студии', studio]] as const).map(([name, sliders]) =>
      <div key={name}>
        <div className="pm-matrix-row pm-matrix-head pm-single"><strong>{name}</strong>{groupTitle(name, sliders.map(d => d.key))}</div>
        {sliders.map(d => <div key={d.key} className="pm-matrix-row pm-single">{nameOf(d)}{box(d.key, 'В слайдере · ' + d.name)}</div>)}
      </div>)}
    {plan.overflow.length > 0 && <p role="alert">Превышен лимит слайдера «{plan.overflow.join('», «')}». Выберите меньше проектов.</p>}
  </div>
}

export function ProjectPlacements({ groups, ids, busy, onApply, onCancel }: {
  groups: ProjectSliders
  ids: string[]
  busy: boolean
  onApply: (patch: CmsPatch) => void
  onCancel: () => void
}) {
  const { content } = useSiteSnapshot()
  const [edits, setEdits] = useState<PlacementEdits>({})
  const plan = planPlacements(content, ids, edits, groups)
  const names = plan.projects.map(p => textAt(content, projectPrefix(p.slug) + 'title', p.title))
  const changed = !!(plan.added || plan.removed)
  return <>
    <details className="pm-selection">
      <summary>Выбрано проектов · {names.length} — {names.slice(0, 2).join(', ')}{names.length > 2 && '…'}</summary>
      <p>{names.join(' · ')}</p>
    </details>
    {plan.projects.some(p => projectState(content, p.slug) === 'hidden') &&
      <p>Скрытые проекты появятся в подборках только после включения показа.</p>}
    <PlacementOptions groups={groups} plan={plan} edits={edits} onChange={setEdits} />
    <div className="pm-actions">
      <div className="pm-summary" role="status">{changed ?
        <>Добавить · {plan.added} &nbsp; Убрать · {plan.removed}
          <button type="button" className="pm-text" onClick={() => setEdits({})}><RotateCcw size={14} />Сбросить изменения</button></>
        : 'Новые проекты добавятся в конец слайдеров.'}</div>
      <button type="button" onClick={onCancel}>Отмена</button>
      <button type="button" className="pm-primary" disabled={busy || !changed || !!plan.overflow.length}
        onClick={() => onApply(plan.changes)}>Применить</button>
    </div>
  </>
}
