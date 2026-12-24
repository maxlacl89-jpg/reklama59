import { directionOptions } from '@/lib/project-placements'
import { useSiteSnapshot } from '@/lib/site-cms'

export function DirectionFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { content } = useSiteSnapshot()
  return <select aria-label="Фильтр по направлению" value={value} onChange={event => onChange(event.target.value)}>
    <option value="">Все направления</option>
    <option value="none">Без направления</option>
    {directionOptions(content).map(d => <option key={d.slug} value={d.slug}>{d.name}</option>)}
  </select>
}
