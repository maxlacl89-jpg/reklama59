import { photoAt, textAt, type CmsContent } from './site-cms'

// Template IDs and extra IDs share the existing order field. These lists
// survive "reset order" and never change the identity of editable fields.
export const blockTypes = {
  text: 'Заголовок и текст',
  media: 'Фото или видео',
  left: 'Медиа слева, текст справа',
  right: 'Текст слева, медиа справа',
  pair: 'Два фото или видео',
}
export type BlockType = keyof typeof blockTypes

export const blockPrefix = (orderKey: string, id: string) => orderKey + '.' + id + '.'
export const blockField = /\.blockOrder\.[a-z]+-[a-f0-9]{12}\.(title|body|first|second)$/

export function blockIds(content: CmsContent, key: string) {
  return new Set(textAt(content, key, '').split(',').filter(Boolean))
}

export function blockVisible(content: CmsContent, orderKey: string, id: string) {
  return !blockIds(content, orderKey + '.hidden').has(id) && !blockIds(content, orderKey + '.removed').has(id)
}

export function extraBlocks(content: CmsContent, orderKey: string) {
  return [...blockIds(content, orderKey + '.extras')].flatMap(id => {
    const type = id.split('-')[0] as BlockType
    if (!/^[a-z]+-[a-f0-9]{12}$/.test(id) || !Object.hasOwn(blockTypes, type)) return []
    const prefix = blockPrefix(orderKey, id)
    const title = textAt(content, prefix + 'title', '').trim()
    const body = textAt(content, prefix + 'body', '').trim()
    const media = ['first', 'second'].some(name => {
      const photo = photoAt(content, prefix + name)
      return photo?.object || photo?.projectPhoto || photoAt(content, prefix + name + '.video')
    })
    return [{ id, type, prefix, label: blockTypes[type], note: (title || body).slice(0, 60), empty: !title && !body && !media }]
  })
}

export const newBlockIdLength = Math.max(...Object.keys(blockTypes).map(type => type.length)) + 1 + 12

export function newBlockId(type: BlockType) {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return type + '-' + Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
}
