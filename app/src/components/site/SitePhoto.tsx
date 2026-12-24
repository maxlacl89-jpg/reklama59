import { Link } from 'react-router'
import { photoProject, projectLinkMode, useSiteValue } from '@/lib/site-fields'
import { useInlineEditing } from './InlineField'
import type { ImgHTMLAttributes } from 'react'
import { photoAt, useSiteSnapshot } from '@/lib/site-cms'

export function SitePhoto({ fieldKey, src, alt = '', style, ...props }: ImgHTMLAttributes<HTMLImageElement> & { fieldKey?: string }) {
  const editor = useInlineEditing()
  const { content } = useSiteSnapshot()
  const at = src?.lastIndexOf('#cms=') ?? -1
  const key = fieldKey || (at >= 0 ? decodeURIComponent(src!.slice(at + 5)) : '')
  const photo = photoAt(content, key)
  const editable = editor.active && Boolean(key)
  const field = useSiteValue()
  const project = photoProject(photo?.projectPhoto, content)
  const editLabel = projectLinkMode(key) === 'linked' || photoProject(key, content, true) ? 'Изменить фото или видео: ' : 'Изменить фото: '
  const title = project && field('site.content.projects.' + project.slug + '.title', project.title)
  const image = <img {...props} data-edit-photo={editable ? key : undefined} role={editable ? 'button' : props.role}
    aria-hidden={editable ? undefined : props['aria-hidden']} tabIndex={editable ? 0 : props.tabIndex} aria-label={editable ? editLabel + (photo?.alt || title || alt || 'изображение') : props['aria-label']}
    onClick={editable ? event => { event.preventDefault(); event.stopPropagation(); editor.choose(key) } : props.onClick}
    onKeyDown={editable ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); editor.choose(key) } } : props.onKeyDown} src={at >= 0 ? src!.slice(0, at) : src} alt={photo?.alt || title || alt}
    style={photo ? { ...style, objectPosition: `${photo.x}% ${photo.y}%` } : style} />
  if (editable || !photo?.openProject || !project || projectLinkMode(key) !== 'optional') return image
  return <Link to={'/projects/' + project.slug} aria-label={'Открыть проект ' + title}
    className="photo-project-link">{image}</Link>
}
