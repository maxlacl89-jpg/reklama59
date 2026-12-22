import type { CmsContent } from '@/lib/site-cms'
import { tourKey } from './excursions'

const forms = {
  excursions: [119, 'n70siu', '345362b9b2dc7606d6e11da7f92d327a1b62b3694756672359f01c394056eb75'],
  smb: [207, '2cerro', '32fa61369d7cef1ab4e2b5d9de07268550ff5799a2de2f61f2f50c469d69858b'],
  prom: [121, '8vbsam', 'a5b058578e23fd45911c2bd51cf2343dbf4bda5a1a87e75f511778ab3cb72ebc'],
  retail: [127, 'dslky9', '0366170f276bd718f734d2a9b38ea85e83ea41a7d35a64704a6fb5e9a1aa5693'],
  gos: [125, '45qijy', '24939e0651a732f9ff06397b1aaeed6c24524062f3f5ccfea1dd8d925d873d83'],
  zastroy: [209, '1asylo', '7895332ab94aec0b54416bec3313b040a1066c745a45588cfc64f2b5621f5d88'],
  razmesh: [9, '1t1fjr', '7ec046c1743df23344b17b893551ff26b601fb68af0264b9fc3817013f929563'],
  transport: [13, '2s6wg5', 'e6efd05092a877e28ff20f5a29879dfb0fb94a4e39b8272501656417113dbb0d'],
} as const

export type CrmCode = readonly [id: number, code: string, signature: string]
const portal = 'https://cdn-ru.bitrix24.ru/b11606530/crm/form/'

// Only these three parameters go through the CMS. Never run pasted JavaScript.
function decode(raw: unknown): CrmCode | undefined {
  const match = typeof raw === 'string' && /^([1-9]\d{0,9})\/([a-zA-Z0-9_-]{4,32})\/([a-f0-9]{64})$/.exec(raw)
  if (match) return [Number(match[1]), match[2], match[3]]
}

export function parseCrmEmbed(raw: string) {
  const script = /^<script\s+([^<>]+)>([^<>]+)<\/script>$/i.exec(raw.trim().replace(/\\([<>:/])/g, '$1'))
  if (!script) return { error: 'Вставьте код одной формы целиком, от <script> до </script>.' }
  const form = /\bdata-b24-form\s*=\s*(["'])inline\/(\d+)\/([a-zA-Z0-9_-]+)\1/.exec(script[1])
  if (!form) return { error: 'Выберите в Битрикс24 вариант «На странице» (inline) и скопируйте код.' }
  const sign = /\bdata-b24-form-telemetry-sign\s*=\s*(["'])v1:(\d+):site\.([a-f0-9]+)\1/.exec(script[1])
  if (!sign) return { error: 'Нет подписи формы. Скопируйте полный код из Битрикс24.' }
  const loader = /(["'])(https:\/\/[^'"\s]+\/)loader_(\d+)\.js\1/.exec(script[2])
  if (!loader || loader[2] !== portal) return { error: 'Нужен код с вашего портала Битрикс24 (b11606530).' }
  if (form[2] !== sign[2] || form[2] !== loader[3]) return { error: 'Номера формы в коде не совпадают. Скопируйте код заново.' }
  const value = [form[2], form[3], sign[3]].join('/')
  const code = decode(value)
  if (!code) return { error: 'Проверьте номер, код и подпись формы. Возможно, часть кода не скопировалась.' }
  return { value, id: code[0], code }
}

export function crmEmbed([id, code, sign]: CrmCode) {
  return '<script data-b24-form="inline/' + id + '/' + code + '" data-b24-form-telemetry-sign="v1:' + id +
    ':site.' + sign + '" data-skip-moving="true">\n' +
    "(function(w,d,u){var s=d.createElement('script');s.async=true;s.src=u+'?'+(Date.now()/180000|0);" +
    "var h=d.getElementsByTagName('script')[0];h.parentNode.insertBefore(s,h);})(window,document,'" +
    portal + 'loader_' + id + ".js');\n</script>"
}

export function excursionForm(content: CmsContent, slug?: string) {
  const scope = slug ? 'tour.' + slug : 'excursions'
  return crmSetting(content, scope).current ?? forms.excursions
}

export function crmSetting(content: CmsContent, scope: string) {
  const tour = scope.startsWith('tour.')
  const key = tour ? tourKey(scope.slice(5)) + 'crm' : 'site.crm.' + scope
  const fallback = tour ? decode(content['site.crm.excursions']) ?? forms.excursions
    : Object.hasOwn(forms, scope) ? forms[scope as keyof typeof forms] : undefined
  const custom = decode(content[key])
  return { key, fallback, custom, current: custom ?? fallback }
}
