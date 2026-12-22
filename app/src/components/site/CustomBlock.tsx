import { ImagePlus, Pencil } from 'lucide-react'
import type { BlockType } from '@/lib/page-blocks'
import { photoAt, textAt, useSiteSnapshot } from '@/lib/site-cms'
import { fieldValue, mediaVideoKey } from '@/lib/site-fields'
import { textField, useInlineEditing } from './InlineField'
import { SitePhoto } from './SitePhoto'
import { StudioVideo } from './StudioVideo'

function BlockMedia({ fieldKey }: { fieldKey: string }) {
  const editor = useInlineEditing()
  const snapshot = useSiteSnapshot()
  const video = photoAt(snapshot.content, mediaVideoKey(fieldKey))
  const src = fieldValue(snapshot, fieldKey)
  if (!src && !video) {
    return editor.active ? <button type="button" className="page-extra-upload" disabled={editor.busy}
      onClick={() => editor.choose(fieldKey)}>
      <ImagePlus size={26} aria-hidden />Добавить фото или видео
    </button> : null
  }
  return <div className="page-extra-media">
    {src && <SitePhoto fieldKey={fieldKey} src={src} loading="lazy" />}
    {video && <StudioVideo video={video} />}
    {editor.active && <button className="page-extra-edit" type="button" disabled={editor.busy}
      onClick={() => editor.choose(fieldKey)}>
      <Pencil size={14} aria-hidden />Изменить
    </button>}
  </div>
}

export function CustomBlock({ type, prefix, dark }: { type: BlockType; prefix: string; dark: boolean }) {
  const { active } = useInlineEditing()
  const { content } = useSiteSnapshot()
  const title = prefix + 'title'
  const body = prefix + 'body'
  const withText = type !== 'media' && type !== 'pair'
  const showTitle = active || !!textAt(content, title, '').trim()
  const showBody = active || !!textAt(content, body, '').trim()
  const copy = withText && (showTitle || showBody) && <div className="page-extra-copy">
    {showTitle && <h2>{textField(title)}</h2>}
    {showBody && <p>{textField(body)}</p>}
  </div>
  return <section id={prefix} className={'page-extra page-extra-' + type + (dark ? ' page-extra-dark' : '')}>
    <div className="page-extra-inner">
      {type !== 'left' && copy}
      {type !== 'text' && <BlockMedia fieldKey={prefix + 'first'} />}
      {type === 'left' && copy}
      {type === 'pair' && <BlockMedia fieldKey={prefix + 'second'} />}
    </div>
  </section>
}
