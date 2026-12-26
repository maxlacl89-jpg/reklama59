import { useSystemReducedMotion, useReducedMotion, setFullMotion } from '@/lib/motion'

export function MotionToggle() {
  const systemReduced = useSystemReducedMotion()
  const reduced = useReducedMotion()
  if (!systemReduced && !reduced) return null
  return <button type="button" className="motion-toggle" onClick={() => setFullMotion(reduced)}
    title="Настройка действует только для этого сайта в этом браузере.">
    {reduced ? 'Включить анимацию' : 'Уменьшить движение'}
  </button>
}
