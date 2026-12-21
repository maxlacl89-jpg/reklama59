import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Baseline, Italic, Link2, RotateCcw, Unlink, X } from 'lucide-react'
import { availableWeights, fontGroups, isTextAlignment, readTypography, spacingOptions, validSize, validSpacing, type SpacingKey, type TextFormat, type TextRange } from '@/lib/typography'
import { selectionFormat, trimSelection, updateFormat } from '@/lib/text-ranges'
import { insideControl, normalizeTextLink, textLinks, type TextLink } from '@/lib/text-links'
import type { CmsContent } from '@/lib/site-cms'

interface Props {
  value: CmsContent[string] | undefined
  onChange: (value: string | undefined) => void
  label?: string
  text: string
  allowLinks?: boolean
  selection?: TextRange
  target?: HTMLElement | null
  blockOnly?: boolean
  onClearSelection?: () => void
  onClose?: () => void
  disabled: boolean
}

const alignments = [
  ['left', 'По левому краю', AlignLeft],
  ['center', 'По центру', AlignCenter],
  ['right', 'По правому краю', AlignRight],
  ['justify', 'По ширине', AlignJustify],
] as const

function SpacingControl({ property, value, inherited, wholeBlock, onChange }: {
  property: SpacingKey
  value?: number
  inherited?: number
  wholeBlock?: boolean
  onChange: (value: number | undefined) => void
}) {
  const { min, max, step, initial, label } = spacingOptions[property]
  const name = label + ' интервал'
  const [input, setInput] = useState<string>()
  const shown = value ?? inherited ?? initial
  const hint = property === 'letterSpacing'
    ? 'От −20% до 50% размера шрифта. Отрицательные значения сближают буквы.'
    : 'Высота строки для всего блока от 70% до 300%. 150% — полуторный интервал.'
  function change(text: string) {
    setInput(text)
    if (text === '') onChange(undefined)
    else if (validSpacing(property, Number(text))) onChange(Number(text))
  }
  return (
    <div className="type-spacing">
      <span title={hint}>{label}<span className="type-spacing__suffix"> интервал</span>
        {wholeBlock && <small>Весь блок</small>}
      </span>
      <div className="type-tools__pair">
        <input type="range" min={min} max={max} step={step} value={shown}
          aria-label={name + ', ползунок'} aria-valuetext={shown + '%'} title={hint}
          onChange={event => { setInput(undefined); onChange(event.target.valueAsNumber) }} />
        <div className="type-spacing__number">
          <input type="number" aria-label={name} title={hint} min={min} max={max} step={step}
            placeholder={inherited?.toString() ?? 'Авто'} value={input ?? value ?? ''}
            onKeyDown={event => {
              if (event.currentTarget.value || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
              event.preventDefault()
              const next = shown + (event.key === 'ArrowUp' ? step : -step)
              change(String(Number(Math.min(max, Math.max(min, next)).toFixed(1))))
            }}
            onChange={event => change(event.target.value)} onBlur={() => setInput(undefined)} />
          <span aria-hidden="true">%</span>
        </div>
        <button type="button" disabled={value === undefined} aria-label={'Сбросить ' + name.toLowerCase()}
          title="Вернуть исходный интервал" onClick={() => { setInput(undefined); onChange(undefined) }}>
          <RotateCcw size={14} />
        </button>
      </div>
    </div>
  )
}

function LinkPanel({ link, hasLinks, whole, onApply, onClose }: {
  link?: TextLink
  hasLinks: boolean
  whole: boolean
  onApply: (href?: string, newTab?: boolean) => void
  onClose: () => void
}) {
  const [address, setAddress] = useState(link?.href ?? '')
  const [newTab, setNewTab] = useState(!!link?.newTab)
  const [invalid, setInvalid] = useState(false)
  const href = normalizeTextLink(address)
  const contact = !!href && /^(mailto|tel):/i.test(href)
  function apply() {
    if (!href) { setInvalid(true); return }
    onApply(href, !contact && newTab ? true : undefined)
  }
  return (
    <div className="type-link-panel" role="group" aria-label="Настройки ссылки"
      onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose() }
      }}>
      <label className="type-link-address">
        <span>{whole ? 'Адрес ссылки для всего блока' : 'Адрес ссылки'}</span>
        <input autoFocus type="text" inputMode="url" autoComplete="off" spellCheck={false}
          aria-invalid={invalid} value={address} placeholder="https://example.ru или /contacts"
          onFocus={event => event.currentTarget.select()}
          onChange={event => { setAddress(event.target.value); setInvalid(false) }}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); apply() } }} />
      </label>
      {invalid && <span role="alert">Проверьте адрес. Например, https://example.ru, /contacts или mail@example.ru</span>}
      <div className="type-link-actions">
        {!contact && <label>
          <input type="checkbox" checked={newTab} onChange={event => setNewTab(event.target.checked)} />
          В новой вкладке
        </label>}
        {hasLinks && <button type="button" className="type-link-remove" onClick={() => onApply()}>
          <Unlink size={14} />{link ? 'Убрать ссылку' : 'Убрать ссылки'}
        </button>}
        <button type="button" onClick={onClose}>Отмена</button>
        <button type="button" className="type-link-apply" onClick={apply}>Применить</button>
      </div>
    </div>
  )
}

export function TypeControls({ value, onChange, label, text, allowLinks = true, selection, target, blockOnly, onClearSelection, onClose, disabled }: Props) {
  const format = selectionFormat(value, selection)
  const parsed = readTypography(value)
  const inherited = selection ? parsed.block : {}
  const block = selection ? inherited : format
  const weights = availableWeights(format.font ?? inherited.font)
  const italic = format.italic ?? inherited.italic
  const [unit, setUnit] = useState(format.unit ?? 'px')
  const [size, setSize] = useState(format.size?.toString() ?? '')
  const [hex, setHex] = useState(format.color ?? '')
  const [measured, setMeasured] = useState<Pick<TextFormat, SpacingKey | 'textAlign'>>({})
  const range = unit === 'px' ? [8, 240] : [25, 300]
  const [linkOpen, setLinkOpen] = useState(false)
  const toolbar = useRef<HTMLFieldSetElement>(null)
  const linkButton = useRef<HTMLButtonElement>(null)
  const canLink = allowLinks && !blockOnly && !(target && insideControl(target))
  const linkRange = selection ?? trimSelection(text, { start: 0, end: text.length })
  const links = linkRange ? textLinks(parsed.runs)
    .filter(link => link.start < linkRange.end && link.end > linkRange.start) : []
  const existing = linkRange && links.find(link => link.start <= linkRange.start && link.end >= linkRange.end)
  function closeLink() {
    setLinkOpen(false)
    linkButton.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    const node: HTMLElement | null | undefined = target ?? toolbar.current?.closest('dialog')?.querySelector('textarea')
    if (!node || !canLink || disabled) return
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.code === 'KeyK') {
        event.preventDefault()
        setLinkOpen(true)
      }
    }
    node.addEventListener('keydown', shortcut)
    return () => node.removeEventListener('keydown', shortcut)
  }, [target, canLink, disabled])

  // Read the live typography after the block renders. Never save inferred defaults to the CMS.
  useLayoutEffect(() => {
    if (!target) return
    const measure = () => {
      const style = getComputedStyle(target)
      const size = parseFloat(style.fontSize)
      if (!size) return
      const letterSpacing = Math.round((parseFloat(style.letterSpacing) || 0) * 1000 / size) / 10
      const lineHeight = Math.round(parseFloat(style.lineHeight) * 100 / size) || undefined
      const textAlign = isTextAlignment(style.textAlign) ? style.textAlign
        : (style.textAlign === 'end') !== (style.direction === 'rtl') ? 'right' : 'left'
      setMeasured(old => old.letterSpacing === letterSpacing && old.lineHeight === lineHeight && old.textAlign === textAlign
        ? old : { letterSpacing, lineHeight, textAlign })
    }
    const frame = requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', measure)
    }
  }, [target, value])

  function update(patch: TextFormat) {
    onChange(updateFormat(value, selection, patch))
  }
  function align(textAlign?: TextFormat['textAlign']) {
    onChange(updateFormat(value, undefined, { textAlign }))
  }
  function changeColor(input: string) {
    const color = input && !input.startsWith('#') ? '#' + input : input
    setHex(color)
    if (!color || /^#[0-9a-f]{6}$/i.test(color)) update({ color: color || undefined })
  }
  function changeSize(input: string, units = unit) {
    setSize(input)
    if (!input) update({ size: undefined, unit: undefined })
    else if (validSize(Number(input), units)) update({ size: Number(input), unit: units })
  }
  function reset() {
    setUnit('px')
    setSize('')
    setHex('')
    onChange(updateFormat(value, selection))
  }

  return (
    <fieldset ref={toolbar} className="type-tools" disabled={disabled} aria-label="Оформление текста">
      <div className="type-tools__bar">
        <Baseline size={17} aria-hidden="true" />
        <strong>{selection ? 'Выделено' : 'Весь блок'}</strong>
        <span title={label} aria-live="polite">{selection ? '«' + label + '»' : blockOnly ? 'Подсказка поля' : 'Можно выделить слово или фразу'}</span>
        {selection && <button type="button" onClick={onClearSelection} className="type-tools__whole">Весь блок</button>}
        {canLink && <button ref={linkButton} type="button" className="type-link-toggle"
          title={existing ? 'Изменить ссылку (Ctrl+K)' : 'Добавить ссылку (Ctrl+K)'}
          aria-expanded={linkOpen} aria-keyshortcuts="Control+k Meta+k" disabled={!linkRange} data-linked={!!existing}
          onClick={() => setLinkOpen(open => !open)}>
          <Link2 size={16} aria-hidden="true" /> Ссылка
        </button>}
        <div className="type-align" role="group" aria-label="Выравнивание блока">
          <span>Выравнивание</span>
          {alignments.map(([key, name, Icon]) => (
            <button key={key} type="button" aria-label={name} title={name + ' · весь блок'}
              aria-pressed={(block.textAlign ?? measured.textAlign) === key} onClick={() => align(key)}>
              <Icon size={16} aria-hidden="true" />
            </button>
          ))}
          <button type="button" disabled={!block.textAlign} title="Вернуть исходное выравнивание"
            aria-label="Сбросить выравнивание" onClick={() => align()}>
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>
        <button type="button" onClick={reset} title="Вернуть исходное оформление" aria-label="Сбросить оформление">
          <RotateCcw size={14} /> <span className="type-reset-label">Сбросить</span>
        </button>
        {onClose && <button type="button" onClick={onClose} aria-label="Закрыть оформление"><X size={17} /></button>}
      </div>
      {canLink && linkOpen && linkRange && <LinkPanel link={existing} hasLinks={!!links.length}
        whole={!selection} onClose={closeLink}
        onApply={(href, newTab) => {
          onChange(updateFormat(value, existing ?? linkRange, { href, newTab }))
          closeLink()
        }} />}
      <div className="type-tools__grid" hidden={canLink && linkOpen && !!linkRange}>
        <label>Шрифт
          <select value={format.font ?? ''} onChange={e => update({ font: (e.target.value || undefined) as TextFormat['font'] })}>
            <option value="">{selection ? 'Как в блоке' : 'По умолчанию'}</option>
            {fontGroups.map(({ label, fonts }) => (
              <optgroup label={label} key={label}>
                {fonts.map(([name, family]) =>
                  <option key={name} style={{ fontFamily: family }} value={name}>{name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <div>
          <span>Размер</span>
          <div className="type-tools__pair">
            <input type="number" aria-label="Размер шрифта" title={range.join('–') + ' ' + unit}
              min={range[0]} max={range[1]} placeholder={unit === 'px' ? 'Авто' : '100'} value={size}
              onChange={e => changeSize(e.target.value)}
              onBlur={() => setSize(format.size?.toString() ?? '')} />
            <select aria-label="Единицы размера" value={unit} title="Проценты сохраняют адаптивный размер текста"
              onChange={e => {
                const next = e.target.value === '%' ? '%' : 'px'
                setUnit(next)
                changeSize(validSize(Number(size), next) ? size : '', next)
              }}>
              <option value="px">px</option><option value="%">%</option>
            </select>
          </div>
        </div>
        <div>
          <span>Начертание</span>
          <div className="type-tools__pair">
            <select aria-label="Начертание" value={format.weight ?? ''} onChange={e => update({ weight: Number(e.target.value) || undefined })}>
              <option value="">{selection ? inherited.weight ?? 'Как в блоке' : 'По умолчанию'}</option>
              {format.weight && !weights.some(([n]) => n === format.weight) &&
                <option value={format.weight}>{format.weight} (сохранено)</option>}
              {weights.map(([n, name]) => <option key={n} value={n}>{name} · {n}</option>)}
            </select>
            <button type="button" title="Курсив" aria-label="Курсив" aria-pressed={!!italic}
              onClick={() => update({ italic: italic ? (inherited.italic ? false : undefined) : true })}><Italic size={16} /></button>
          </div>
        </div>
        <div>
          <span>Цвет</span>
          <div className="type-tools__pair">
            <input type="color" aria-label="Цвет текста" value={format.color ?? inherited.color ?? '#16150f'} onChange={e => changeColor(e.target.value)} />
            <input aria-label="Код цвета" className="type-tools__hex" value={hex} placeholder="Авто" maxLength={7}
              onChange={e => changeColor(e.target.value.trim())} onBlur={() => setHex(format.color ?? '')} />
            <button type="button" title="Вернуть исходный цвет" aria-label="Сбросить цвет" disabled={!hex}
              onClick={() => changeColor('')}><RotateCcw size={14} /></button>
          </div>
        </div>
        <SpacingControl property="letterSpacing" value={format.letterSpacing} inherited={inherited.letterSpacing ?? measured.letterSpacing}
          onChange={letterSpacing => update({ letterSpacing })} />
        <SpacingControl property="lineHeight" value={block.lineHeight} inherited={measured.lineHeight}
          wholeBlock={!!selection} onChange={lineHeight => onChange(updateFormat(value, undefined, { lineHeight }))} />
      </div>
    </fieldset>
  )
}
