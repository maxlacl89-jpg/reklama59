import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Eye, EyeOff, Library, Plus, Search, Trash2 } from 'lucide-react'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { OrderedItems } from '@/components/site/OrderedItems'
import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { SitePhoto } from '@/components/site/SitePhoto'
import { AnimatedField } from '@/components/site/WordReveal'
import { crmSetting } from '@/data/crm-forms'
import { printPath, printTitleKey } from '@/data/printing'
import { printCatalog } from '@/lib/print-catalog'
import { blockVisible } from '@/lib/page-blocks'
import { currentChoices, matchesMaterial, materialLibrary, materialOrder,
  selectedMaterials, selectionChanges, visibilityKey } from '@/lib/print-materials'
import MaterialPicker from './MaterialPicker'
import MaterialForm from './MaterialForm'
import { useSiteSnapshot } from '@/lib/site-cms'
import { useSiteValue } from '@/lib/site-fields'
import { jumpToSection } from '@/lib/jump-to-section'
import { DirectionForm } from './Directions'
import { NotFound } from './Misc'
import './Printing.css'

function Materials({ slug }: { slug: string }) {
  const field = useSiteValue()
  const { content } = useSiteSnapshot()
  const { active, change, busy, openMaterials } = useInlineEditing()
  const [query, setQuery] = useState('')
  const [panel, setPanel] = useState<'catalog' | 'new'>()
  const [initial, setInitial] = useState<string[]>([])
  const [choices, setChoices] = useState<string[]>([])
  const library = materialLibrary(content, slug)
  const items = selectedMaterials(content, slug, active, library)
  const ids = items.map(item => item.id)
  const hidden = new Set(ids.filter(id => content[visibilityKey(slug, id)] === '1'))
  const visible = active || !query.trim() ? items : items.filter(({ key }) =>
    matchesMaterial(query, field(key + 'title'), field(key + 'text')))
  const chosen = panel === 'catalog' ? currentChoices(initial, choices, ids, library) : []
  const tooMany = chosen.join(',').length > 4000
  if (!active && !items.length) return null

  function apply(next: string[]) {
    for (const [key, value] of Object.entries(selectionChanges(slug, ids, next))) {
      if (content[key] !== value) change(key, value)
    }
    setPanel(undefined)
  }

  return <section id="materials" className="editorial-wrap print-materials" aria-labelledby="materials-title">
    <div className="print-toolbar">
      <h2 id="materials-title"><AnimatedField fieldKey={'site.print.' + slug + '.materials'} heading />
        <sup aria-live="polite" aria-label={'Показано материалов ' + visible.length + ' из ' + ids.length}>
          {visible.length !== ids.length && String(visible.length).padStart(2, '0') + ' / '}
          {String(ids.length).padStart(2, '0')}
        </sup>
      </h2>
      {active ? !panel && <div className="material-actions">
        <button type="button" className="editorial-button" disabled={busy}
          onClick={() => { setInitial(ids); setChoices(ids); setPanel('catalog') }}>
          <Library size={18} aria-hidden /> Выбрать из каталога
        </button>
        <button type="button" className="material-new" disabled={busy}
          onClick={() => setPanel('new')}><Plus size={18} aria-hidden /> Добавить материал</button>
      </div> :
        <label className="print-search"><Search aria-hidden size={19} />
          <input type="search" aria-label="Найти материал" placeholder="Найти материал" value={query} onChange={event => setQuery(event.target.value)} />
        </label>}
    </div>
    {active && panel === 'new' && <MaterialForm pageIds={ids} cancel={() => setPanel(undefined)} onDone={id => {
      apply([...ids, id])
      requestAnimationFrame(() => document.getElementById('sample-' + id)?.scrollIntoView({ block: 'center' }))
    }} />}
    {active && panel === 'catalog' && <div className="material-panel">
      <MaterialPicker library={library} ids={chosen} select={setChoices} hidden={hidden} />
      {tooMany && <p role="alert">Слишком много материалов на одной странице.</p>}
      {!chosen.length && <p className="print-hint" role="status">При пустом списке блок материалов будет скрыт от посетителей.</p>}
      <div className="material-actions">
        <button type="button" className="editorial-button" disabled={busy || tooMany} onClick={() => apply(chosen)}>
          Применить выбор
        </button>
        <button type="button" onClick={() => setPanel(undefined)}>Отмена</button>
      </div>
    </div>}
    {active && !panel && <p className="print-hint material-note">
      {ids.length ? 'Перетащите карточку за номер. Порядок, скрытие и удаление действуют только здесь. Название, описание и фото общего образца изменятся везде, где он выбран.'
        : 'Выберите образцы из каталога или загрузите свой. Пока материалов нет, посетители не видят этот блок.'}
      {' '}<button type="button" className="print-edit-link" disabled={busy} onClick={openMaterials}>Общий каталог материалов</button>
    </p>}
    {!active && !visible.length && <div className="print-empty" role="status">Такого материала не нашли.
      <button type="button" onClick={() => setQuery('')}>Показать все</button>
    </div>}
    <div className="print-grid" hidden={active && Boolean(panel)}>
      <OrderedItems items={visible} id={item => item.id} orderKey={materialOrder(slug)} label="Материал" resolved>
        {({ id, key, local }, _, row) => {
          const off = hidden.has(id)
          const title = field(key + 'title')
          return <article {...row.props} id={'sample-' + id} className="print-material" data-hidden={off}>
            {active && <div className="print-tools">
              {row.tools}
              <button type="button" disabled={busy} aria-label={(off ? 'Показать ' : 'Скрыть ') + title}
                onClick={() => change(visibilityKey(slug, id), off ? undefined : '1')}>
                {off ? <Eye size={16} /> : <EyeOff size={16} />}{off ? 'Показать' : 'Скрыть'}
              </button>
              <button type="button" disabled={busy} title="Убрать только из этого вида печати"
                onClick={() => apply(ids.filter(item => item !== id))}
                aria-label={'Удалить материал ' + title}><Trash2 size={16} /></button>
              {off && <strong>Скрыт</strong>}
              {local && <small>Своя версия для этой страницы</small>}
            </div>}
            <div className="print-sample" data-reorder-controls>
              <SitePhoto fieldKey={key + 'photo'} src={field(key + 'photo')} alt={title} loading="lazy" decoding="async" />
            </div>
            <h3>{textField(key + 'title')}</h3>
            <p>{textField(key + 'text')}</p>
          </article>
        }}
      </OrderedItems>
    </div>
  </section>
}

export default function Printing() {
  const { service } = useParams()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const { active } = useInlineEditing()
  const pages = printCatalog(content, active ? 'editor' : 'public')
  const page = pages.find(item => item.slug === service)
  if (!page) return <NotFound />
  const { slug, tips, id } = page
  const prefix = 'site.print.' + slug + '.'
  const blocks = prefix + 'blockOrder'
  return <div className="directions-page print-page" data-print={slug}>
    <PageBlocks orderKey={blocks} inset>
      <Block id="intro" label="Вид печати и описание">
        <header className="editorial-wrap print-intro">
          <div className="print-head">
            <Link to={printPath + '#print-types'} className="dir-back"><ArrowLeft aria-hidden />{field('site.direction.print.title')}</Link>
            <nav aria-label="Виды печати">
              {pages.map(item => <Link key={item.id} to={printPath + '/' + item.slug}
                aria-current={item.id === id ? 'page' : undefined}>
                {field(printTitleKey(item.id))}{item.hidden && ' (скрыт)'}
              </Link>)}
            </nav>
          </div>
          <h1><AnimatedField fieldKey={printTitleKey(id)} heading delay={60} /></h1>
          <div className="print-about">
            <h2>{textField(prefix + 'what')}</h2>
            <p><AnimatedField fieldKey={prefix + 'about'} delay={120} /></p>
            {blockVisible(content, blocks, 'form') ? <a href="#lead-form" className="dir-jump" onClick={jumpToSection}>
              {textField('site.directions.action')} <ArrowDownRight aria-hidden /></a> :
              <Link to="/contacts" className="dir-jump">{textField('site.directions.action')} <ArrowUpRight aria-hidden /></Link>}
          </div>
        </header>
      </Block>
      <Block id="materials" label="Материалы">
        <Materials slug={slug} key={slug} />
      </Block>
      <Block id="guide" label="Рекомендации">
        <section className="editorial-wrap dir-section dir-process">
          <h2 className="dir-heading"><AnimatedField fieldKey={prefix + 'guide'} heading /></h2>
          <ol>
            <OrderedItems items={tips} orderKey={prefix + 'tipOrder'} label="Совет">
              {(_, i, row) => <li {...row.props}>
                {row.grip || <small aria-hidden>{String(row.position + 1).padStart(2, '0')}</small>}
                <div>
                  <h3><AnimatedField fieldKey={prefix + 'tip.' + i + '.title'} heading /></h3>
                  <p><AnimatedField fieldKey={prefix + 'tip.' + i + '.text'} /></p>
                </div>
              </li>}
            </OrderedItems>
          </ol>
        </section>
      </Block>
      <Block id="form" label="Форма заявки">
        <DirectionForm form={crmSetting(content, 'print').current} />
      </Block>
    </PageBlocks>
  </div>
}
