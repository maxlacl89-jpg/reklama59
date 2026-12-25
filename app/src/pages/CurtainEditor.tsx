import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, Play, RotateCcw, X } from 'lucide-react'
import { OpticalCurtain } from '@/components/site/OpticalCurtain'
import { useSiteSnapshot, type CmsPatch } from '@/lib/site-cms'
import {
  curtainColor, curtainDuration, curtainPatch, curtainRanges, curtainVariables, defaultCurtain, readCurtain, type CurtainSettings,
} from '@/lib/page-transition'
import './CurtainEditor.css'

const colors = [
  [defaultCurtain.color, 'Синий'], ['#7645ed', 'Фиолетовый'], ['#f44b43', 'Коралловый'],
  ['#eb9b21', 'Янтарный'], ['#009987', 'Бирюзовый'], ['#353640', 'Графитовый'],
] as const

function same(a: CurtainSettings, b: CurtainSettings) {
  return (Object.keys(defaultCurtain) as (keyof CurtainSettings)[]).every(key => a[key] === b[key])
}

function CurtainSample({ settings, run }: { settings: CurtainSettings; run: number }) {
  const back = run > 0 && run % 2 === 0
  const orbit = <img src="/projects/orbita/1.jpg" alt="" />
  const leaf = <img src="/projects/listtea/1.jpg" alt="" />
  return <div className="curtain-sample" aria-hidden="true" data-back={back} data-still={!run}
    style={curtainVariables(settings) as CSSProperties}>
    {settings.enabled ? <>
      <OpticalCurtain preview settings={settings} />
      <div key={run}>
        <div className="curtain-sample__old">{back ? leaf : orbit}</div>
        <div className="curtain-sample__new">{back ? orbit : leaf}</div>
        <div className="curtain-sample__glass" />
      </div>
    </> : run % 2 ? leaf : orbit}
  </div>
}

export default function CurtainEditor({ onClose, onApply }: { onClose: () => void; onApply: (patch: CmsPatch) => void }) {
  const { content } = useSiteSnapshot()
  const current = readCurtain(content)
  const [settings, setSettings] = useState(current)
  const [hex, setHex] = useState<string>()
  const invalidColor = hex !== undefined && !curtainColor(hex)
  const [run, setRun] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])

  function update(next: CurtainSettings) {
    setSettings(next)
    setRun(0)
  }
  function chooseColor(color: string) {
    setHex(undefined)
    update({ ...settings, color })
  }
  const { enabled, speed, width, ribs, color, transparency, refraction } = settings
  const seconds = (curtainDuration(speed) / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })
  const values = {
    speed: (speed / 100).toLocaleString('ru-RU') + '× · ' + seconds + ' с',
    width: width + '%',
    ribs: String(ribs),
    transparency: transparency + '%',
    refraction: refraction + '%',
  }
  function slider(key: keyof typeof curtainRanges, label: string) {
    return <label>
      <span>{label}</span>
      <input type="range" aria-label={label} aria-valuetext={values[key]} {...curtainRanges[key]} value={settings[key]}
        onChange={event => update({ ...settings, [key]: event.currentTarget.valueAsNumber })} />
      <span>{values[key]}</span>
    </label>
  }

  return <dialog className="curtain-editor" ref={dialog} onClose={onClose} aria-labelledby="curtain-title" data-lenis-prevent>
    <div className="curtain-editor__head">
      <h2 id="curtain-title">Шторка перехода</h2>
      <button type="button" className="curtain-editor__close" aria-label="Закрыть" onClick={() => dialog.current?.close()}><X size={19} /></button>
    </div>
    <p>На всех страницах, кроме магазина и корзины.</p>
    <div className="curtain-editor__preview">
      <CurtainSample settings={settings} run={run} />
      <button type="button" onClick={() => setRun(n => n + 1)}><Play size={14} fill="currentColor" />Показать переход</button>
    </div>
    <button type="button" className="curtain-editor__switch" role="switch" aria-checked={enabled}
      aria-label="Шторка между страницами" onClick={() => { setHex(undefined); update({ ...settings, enabled: !enabled }) }}>
      {enabled ? 'Шторка включена' : 'Шторка выключена'}<span aria-hidden="true" />
    </button>
    <fieldset disabled={!enabled} aria-label="Параметры шторки">
      {slider('speed', 'Скорость')}
      {slider('width', 'Ширина стекла')}
      {slider('ribs', 'Количество граней')}
      <div className="curtain-editor__color">
        <span>Цвет стекла</span>
        <div className="curtain-editor__swatches" role="group" aria-label="Готовые цвета">
          {colors.map(([value, name]) => <button key={value} type="button" aria-label={name} title={name}
            style={{ backgroundColor: value }} aria-pressed={color === value && !invalidColor}
            onClick={() => chooseColor(value)}>
            {color === value && !invalidColor && <Check size={15} strokeWidth={3} />}
          </button>)}
        </div>
        <div className="curtain-editor__hex">
          <input type="color" aria-label="Цвет стекла" title="Выбрать свой цвет" value={color}
            onChange={event => chooseColor(event.currentTarget.value)} />
          <input type="text" aria-label="HEX-код цвета" spellCheck={false} autoComplete="off"
            value={hex ?? color.toUpperCase()} aria-invalid={invalidColor} aria-describedby={invalidColor ? 'curtain-hex-error' : undefined}
            onFocus={event => event.currentTarget.select()}
            onBlur={() => { if (!invalidColor) setHex(undefined) }}
            onChange={event => {
              const raw = event.currentTarget.value
              setHex(raw)
              const parsed = curtainColor(raw)
              if (parsed) update({ ...settings, color: parsed })
            }} />
        </div>
      </div>
      {invalidColor && <p id="curtain-hex-error" role="alert">Введите шесть символов HEX, например #203CFC.</p>}
      {slider('transparency', 'Прозрачность')}
      {slider('refraction', 'Сила преломления')}
    </fieldset>
    <div className="curtain-editor__actions">
      <button type="button" disabled={!invalidColor && same(settings, defaultCurtain)}
        onClick={() => { setHex(undefined); update(defaultCurtain) }}>
        <RotateCcw size={15} />По умолчанию
      </button>
      <button type="button" disabled={invalidColor || same(settings, current)} onClick={() => {
        onApply(curtainPatch(settings))
        dialog.current?.close()
      }}>Применить к черновику</button>
    </div>
    <p>Затем нажмите «Сохранить» и «Опубликовать».</p>
  </dialog>
}
