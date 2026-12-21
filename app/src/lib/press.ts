import { DEFAULT_CONTENT } from '@/data/content'
import copy from '@/data/site-copy.json'
import { textAt, type CmsContent } from './site-cms'

type Side = 'left' | 'right' | 'text'
type Section = { text: string; photo: string; side: Side }
type Story = { slug: string; cover: string; blocks: Section[] }

// Keys 0–3 belong to the original publications. Keep those keys and their
// formatting stable even when an editor inserts or removes another article.
const stories: Record<string, Story> = {
  0: {
    slug: 'kruglyi-stol', cover: '/projects/domschastya/2.jpg',
    blocks: [
      {
        side: 'left', photo: '/projects/orteka/2.jpg',
        text: 'У вывески есть два масштаба. Вблизи посетитель ищет вход и часы работы. С другой стороны улицы он должен узнать название и понять, где находится магазин. На макете отдельной вывески эту разницу легко упустить.',
      },
      {
        side: 'right', photo: '/projects/krasnaya/2.jpg',
        text: 'Поэтому работу над оформлением мы предлагаем начать с фотографии всего здания. На ней видно, где проходят линии окон и карнизов, сколько места остаётся над входом и как выглядит вывеска рядом с соседними. Такой эскиз удобно обсуждать с собственником помещения и дизайнером ещё до изготовления букв.',
      },
    ],
  },
  1: {
    slug: 'gostevoi-marshrut', cover: '/projects/orteka/1.jpg',
    blocks: [
      {
        side: 'right', photo: '/projects/domschastya/1.jpg',
        text: 'Начните с адреса. Уточните в городской администрации, относится ли здание к маршруту и какие требования действуют для этого фасада. Если у собственника уже есть схема размещения вывесок, запросите её вместе с размерами доступной зоны.',
      },
      {
        side: 'left', photo: '/projects/orteka/3.jpg',
        text: 'Попросите дизайнера показать два вида — фасад целиком и вход крупным планом. На общем плане сравните высоту надписей по соседству, а на крупном проверьте, где окажутся крепления и проводка. До заказа конструкции сверьте эскиз с требованиями для вашего адреса.',
      },
    ],
  },
  2: {
    slug: 'vyveski-na-russkom', cover: '/projects/krasnaya/1.jpg',
    blocks: [
      {
        side: 'left', photo: '/projects/monetka/1.jpg',
        text: 'Сначала соберите все надписи, которые видит посетитель по пути от улицы до кассы. Отдельно выпишите название, описание услуг, режим работы и указатели. Так легче заметить, где одно и то же место названо по-разному.',
      },
      {
        side: 'right', photo: '/projects/goodlife/2.jpg',
        text: 'Наберите новые надписи выбранным шрифтом. Проверьте, есть ли в нём кириллица и как выглядят буквы «Ж», «Д», «Й» и «Ё». Примерьте самую длинную строку к реальной ширине вывески. Если она не помещается, попробуйте сократить формулировку или перенести часть текста на вторую строку.',
      },
    ],
  },
  3: {
    slug: '14-let', cover: '/brand/company-workshop.png',
    blocks: [
      {
        side: 'right', photo: '/projects/sibur/1.jpg',
        text: 'На улице мы видим готовую вывеску. А за ней — эскизы дизайнера, образцы материалов, работа печатников, сборщиков и монтажников. Сегодня хочется поблагодарить всех, кто участвует в этом пути от первого разговора до установки.',
      },
      {
        side: 'left', photo: '/projects/permperiod/1.jpg',
        text: 'Спасибо команде за внимание к деталям, а нашим клиентам — за новые задачи. Особенно приятно встретить на улице знакомую работу и вспомнить, с какого небольшого эскиза всё начиналось.',
      },
    ],
  },
}

export const articleOrder = 'site.articles.order'
export const articlePrefix = 'site.content.articles.items.'
export const newId = () => 'n' + Date.now().toString(36)

function ids(content: CmsContent, key: string, defaults: string[]) {
  // An explicitly empty list means the last item was deleted.
  const raw = textAt(content, key, defaults.join(','))
  return [...new Set(raw.split(',').filter(id => /^(?:\d+|n[a-z0-9]{1,14})$/.test(id)))]
}

export function pressItems(content: CmsContent) {
  return ids(content, articleOrder, Object.keys(stories)).map(id => {
    const key = articlePrefix + id + '.'
    const initial = DEFAULT_CONTENT.articles.items[Number(id)]
    const story = stories[id]
    const tag = textAt(content, key + 'tag', initial?.tag ?? 'Новости')
    const category = /^(полезное|гайд|useful)$/i.test(tag.trim()) ? 'useful' : 'news'
    const order = key + 'order'
    const blocks = ids(content, order, Object.keys(story?.blocks ?? [])).map(blockId => {
      const prefix = key + 'blocks.' + blockId + '.'
      const block = story?.blocks[Number(blockId)]
      const side = textAt(content, prefix + 'side', block?.side ?? 'right')
      return {
        id: blockId, key: prefix, text: block?.text ?? '', photo: block?.photo ?? '',
        side: side === 'text' || side === 'left' ? side : 'right',
      }
    })
    return {
      id, key, category, order, blocks, slug: story?.slug ?? 'material-' + id,
      title: initial?.title ?? copy['site.articles.newTitle'], date: initial?.date ?? '',
      text: initial?.text ?? copy['site.articles.newText'],
      cover: story?.cover ?? '/brand/company-workshop.png',
    }
  })
}
export type PressItem = ReturnType<typeof pressItems>[number]
export type PressBlock = PressItem['blocks'][number]
