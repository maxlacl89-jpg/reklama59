import type { CmsContent } from './site-cms'

// Keep the keys of the original labels so published names and typography still apply.
const original = ['sign', 'print', 'design', 'brand', 'art', 'navigation', 'gifts', 'other']
export const topicOrderKey = 'site.contacts.topicOrder'
export const topicKey = (id: string) => 'site.contacts.' + id
export const originalTopicKeys = new Set(original.map(topicKey))
export const customTopicKey = /^site\.contacts\.topic\.\d+$/

export function contactTopics(content: CmsContent) {
  const order = content[topicOrderKey]
  // An explicitly empty list hides the question, but editors can always add a service.
  if (typeof order !== 'string') return original
  return [...new Set(order.split(','))].filter(id => original.includes(id) || customTopicKey.test(topicKey(id)))
}

export function nextTopic(ids: string[]) {
  return 'topic.' + (ids.reduce((max, id) => Math.max(max, Number(id.split('.')[1]) || 0), 0) + 1)
}
