import { Block, PageBlocks } from '@/components/site/PageBlocks'
import { OrderedItems, type OrderRow } from '@/components/site/OrderedItems'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { textField, useInlineEditing } from '@/components/site/InlineField'
import { SitePhoto } from '@/components/site/SitePhoto'
import { AnimatedField } from '@/components/site/WordReveal'
import { PageHeader } from '@/components/site/ui'
import { articleOrder, articlePrefix, newId, pressItems, type PressBlock, type PressItem } from '@/lib/press'
import { useSiteSnapshot } from '@/lib/site-cms'
import { contentKey, useSiteValue } from '@/lib/site-fields'
import { TextPlacement } from '@/lib/typography'
import './Press.css'

const filters = ['all', 'news', 'useful'] as const

function usePress() {
  const { content } = useSiteSnapshot()
  const { change } = useInlineEditing()
  const items = pressItems(content)
  const [params, setParams] = useSearchParams()
  const category = filters.find(id => id === params.get('category')) ?? 'all'
  function filter(id: string) {
    const next = new URLSearchParams(params)
    if (id === 'all') next.delete('category')
    else next.set('category', id)
    setParams(next, { replace: true })
  }
  const link = (slug?: string) => ({
    pathname: slug ? '/articles/' + slug : '/articles', search: params.toString(),
  })
  function removeArticle(item: PressItem) {
    change(articleOrder, items.filter(other => other !== item).map(other => other.id).join(','))
    clearFields(content, item.key, change)
  }
  return { items, category, filter, link, removeArticle }
}

// Keep removed text, image references and formatting out of the next public snapshot.
function clearFields(content: Record<string, unknown>, prefix: string, change: (key: string, value: undefined) => void) {
  for (const key of Object.keys(content)) {
    if (key.startsWith(prefix) || (key.startsWith('site.type.') && key.includes('.' + prefix))) change(key, undefined)
  }
}

function Meta({ item }: { item: PressItem }) {
  const field = useSiteValue()
  const editor = useInlineEditing()
  return <div className="press-meta">
    {editor.active
      ? <select aria-label="Рубрика" className={'press-tag ' + item.category} value={item.category}
          disabled={editor.busy} onChange={event => editor.change(item.key + 'tag', event.target.value)}>
          <option value="news">{field('site.articles.news')}</option>
          <option value="useful">{field('site.articles.useful')}</option>
        </select>
      : <span className={'press-tag ' + item.category}>{textField('site.articles.' + item.category)}</span>}
    <span className="press-date">{textField(item.key + 'date', item.date)}</span>
  </div>
}

function Cover({ item }: { item: PressItem }) {
  const field = useSiteValue()
  const key = item.key + 'cover'
  return <div className="press-cover">
    <SitePhoto fieldKey={key} src={field(key, item.cover)} alt={field(item.key + 'title', item.title)} />
  </div>
}

export function Articles() {
  const { items, category, filter, link, removeArticle } = usePress()
  const navigate = useNavigate()
  const editor = useInlineEditing()
  const field = useSiteValue()
  const visible = items.filter(item => category === 'all' || item.category === category)
  function createArticle() {
    const id = newId()
    const key = articlePrefix + id + '.'
    editor.change(articleOrder, [id, ...items.map(item => item.id)].join(','))
    editor.change(key + 'date', new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*г\.$/, ''))
    editor.change(key + 'tag', category === 'useful' ? 'useful' : 'news')
    navigate(link('material-' + id))
  }
  function confirmRemoval(item: PressItem) {
    if (window.confirm('Удалить статью «' + field(item.key + 'title', item.title) + '» из Пресс-центра?')) removeArticle(item)
  }
  const showIntro = editor.active || Boolean(field(contentKey('articles.intro')).trim())
  return <div className="press press-list editorial-wrap">
    <PageBlocks orderKey="site.articles.blockOrder" inset>
      <Block id="intro" label="Заголовок и описание">
        <div className="press-heading">
          <PageHeader
            title={<AnimatedField fieldKey={contentKey('articles.heading')} heading delay={60} />}
            text={showIntro && <AnimatedField fieldKey={contentKey('articles.intro')} delay={150} />}
          />
        </div>
      </Block>
      <Block id="filters" label="Рубрики">
        <div className="press-bar">
          <div role="group" aria-label="Рубрики" className="press-filters">
            {filters.map(id => <button key={id} type="button" aria-pressed={category === id}
              onClick={() => filter(id)}>
              {editor.active ? field('site.articles.' + id) : textField('site.articles.' + id)}
              <sup>{id === 'all' ? items.length : items.filter(item => item.category === id).length}</sup>
            </button>)}
          </div>
          {editor.active && <button className="press-create" disabled={editor.busy} onClick={createArticle}>
            <Plus size={18} /> Добавить статью
          </button>}
        </div>
      </Block>
      <Block id="cards" label="Список материалов">
        <div className="press-grid">
          <OrderedItems items={visible} id={item => item.id} label="Статья" orderKey={articleOrder}
            allIds={items.map(item => item.id)} resolved>
            {(item, _, row) => {
              const card = <>
                <Cover item={item} />
                <Meta item={item} />
                <h2><AnimatedField fieldKey={item.key + 'title'} fallback={item.title} />
                  <ArrowUpRight aria-hidden="true" />
                </h2>
              </>
              return <article {...row.props} className="press-card" data-no-text-link="">
                {row.tools}
                {editor.active ? <>
                  {card}
                  <div className="press-tools">
                    <Link to={link(item.slug)}>Открыть статью <ArrowUpRight size={16} /></Link>
                    <button disabled={editor.busy} onClick={() => confirmRemoval(item)}><Trash2 size={15} /> Удалить</button>
                  </div>
                </> : <Link to={link(item.slug)} aria-label={field(item.key + 'title', item.title)}>{card}</Link>}
              </article>
            }}
          </OrderedItems>
        </div>
        {!visible.length && <p className="press-empty">{textField('site.articles.empty')}</p>}
      </Block>
    </PageBlocks>
  </div>
}

function StoryBlock({ item, block, index, row }: { item: PressItem; block: PressBlock; index: number; row: OrderRow }) {
  const editor = useInlineEditing()
  const { content } = useSiteSnapshot()
  const field = useSiteValue()
  const key = block.key + 'photo'
  const src = block.side !== 'text' ? field(key, block.photo) : ''
  const hasText = !!field(block.key + 'text', block.text).trim()
  const ids = item.blocks.map(entry => entry.id)
  function move(delta: number) {
    ids.splice(index, 1)
    ids.splice(index + delta, 0, block.id)
    editor.change(item.order, ids.join(','))
  }
  function remove() {
    if (window.confirm('Удалить этот блок статьи вместе с текстом и фотографией?')) {
      editor.change(item.order, ids.filter(id => id !== block.id).join(','))
      clearFields(content, block.key, editor.change)
    }
  }
  if (!editor.active && !src && !hasText) return null
  return <section {...row.props} className="press-section">
    {editor.active && <div className="press-tools">
      {row.grip}
      <select aria-label={'Расположение фото в блоке ' + (index + 1)} value={block.side}
        disabled={editor.busy} onChange={e => editor.change(block.key + 'side', e.target.value)}>
        <option value="left">Фото слева</option>
        <option value="right">Фото справа</option>
        <option value="text">Без фото</option>
      </select>
      <button disabled={editor.busy || !index} onClick={() => move(-1)} aria-label="Переместить блок выше"><ArrowUp size={16} /></button>
      <button disabled={editor.busy || index === ids.length - 1} onClick={() => move(1)} aria-label="Переместить блок ниже"><ArrowDown size={16} /></button>
      <button disabled={editor.busy} onClick={remove}><Trash2 size={15} /> Удалить блок</button>
    </div>}
    <div className={'press-row ' + (src || (editor.active && block.side !== 'text') ? block.side : 'text')}>
      {src ? <SitePhoto fieldKey={key} src={src} loading="lazy"
        alt={editor.active ? 'Иллюстрация ' + (index + 1) : ''} />
        : editor.active && block.side !== 'text' && <button disabled={editor.busy} className="press-upload" onClick={() => editor.choose(key)}>
          <ImagePlus size={24} /> Добавить фото
        </button>}
      {(hasText || editor.active) && <p><AnimatedField fieldKey={block.key + 'text'} fallback={block.text} /></p>}
    </div>
  </section>
}

export function ArticlePage() {
  const { slug } = useParams()
  const { items, link } = usePress()
  const editor = useInlineEditing()
  const field = useSiteValue()
  const index = items.findIndex(entry => entry.slug === slug)
  const item = items[index]
  const back = <Link to={link()} className="press-back"><ArrowLeft size={20} /> {textField('site.articles.back')}</Link>

  if (!item) return <div className="press editorial-wrap">{back}
    <h1 className="press-empty">{textField('site.articles.missing')}</h1>
  </div>

  function addBlock() {
    const id = newId()
    editor.change(item.order, [...item.blocks.map(block => block.id), id].join(','))
    editor.change(item.key + 'blocks.' + id + '.side', item.blocks.at(-1)?.side === 'left' ? 'right' : 'left')
  }

  return <article className="press press-story editorial-wrap">
    {back}
    <PageBlocks orderKey={item.key + 'blockOrder'}>
      <Block id="headline" label="Заголовок, рубрика и дата">
        <header className="press-story-head">
          <Meta item={item} />
          <TextPlacement.Provider value="article">
            <h1><AnimatedField fieldKey={item.key + 'title'} fallback={item.title} heading /></h1>
          </TextPlacement.Provider>
        </header>
      </Block>
      <Block id="cover" label="Обложка">
        <Cover item={item} />
      </Block>
      <Block id="lead" label="Вводный текст">
        <p className="press-lead"><AnimatedField fieldKey={item.key + 'text'} fallback={item.text} /></p>
      </Block>
      <Block id="story" label="Содержание статьи">
        <OrderedItems items={item.blocks} id={block => block.id} orderKey={item.order} label="Блок статьи" resolved>
          {(block, i, row) => <StoryBlock item={item} block={block} index={i} row={row} />}
        </OrderedItems>
        {editor.active && <button disabled={editor.busy} className="press-create" onClick={addBlock}>
          <Plus size={18} /> Добавить блок
        </button>}
      </Block>
      <Block id="pager" label="Другие материалы">
        {items.length > 1 && <nav className="press-pager" aria-label="Другие публикации">
          {[-1, 1].map(delta => {
            const target = items[(index + delta + items.length) % items.length]
            const prev = delta < 0
            return <Link key={delta} to={link(target.slug)} rel={prev ? 'prev' : 'next'}>
              <span>{prev && <ArrowLeft size={19} />}{textField(prev ? 'site.articles.previous' : 'site.articles.next')}{!prev && <ArrowRight size={19} />}</span>
              <strong>{field(target.key + 'title', target.title)}</strong>
            </Link>
          })}
        </nav>}
      </Block>
    </PageBlocks>
  </article>
}
