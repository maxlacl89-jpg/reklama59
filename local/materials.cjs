// Only the public CMS document and the media it actually references are portable.
const fs = require('node:fs')
const { createHash } = require('node:crypto')
const { isDeepStrictEqual } = require('node:util')

const file = 'published/content.json'
const marker = require.main === module ? 'state/last-published' : '.r59-local/materials/last-published'
const mode = process.argv[2]
let base = 'http://web:8080'
const admin = '/rest/v1/rpc/cms_directions_admin'
const storage = '/storage/v1/object/'
const format = doc => JSON.stringify(doc, null, 2) + '\n'
const hash = doc => createHash('sha256').update(format(doc)).digest('hex')
const mediaTypes = { jpg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm' }
const photoType = name => mediaTypes[name.split('.').at(-1)]
const mediaLimit = 25 * 1024 * 1024

function images(doc) {
  const names = new Set()
  for (const value of Object.values(doc)) {
    if (value?.object == null) continue
    if (typeof value.object !== 'string' || !/^[0-9a-f-]{36}\.(jpg|webp|mp4|webm)$/.test(value.object)) {
      throw new Error('Недопустимое имя файла CMS')
    }
    names.add(value.object)
  }
  return names
}

async function request(path, token, body, type = 'application/json') {
  const response = await fetch(base + '/cms' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': type },
    body: Buffer.isBuffer(body) ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(30000), redirect: 'error',
  })
  if (!response.ok) throw Object.assign(new Error(path + ' HTTP ' + response.status), { status: response.status })
  return response
}

async function photo(name, token) {
  const response = await request(storage + 'authenticated/directions/' + name, token)
  if (response.headers.get('content-type')?.split(';')[0] !== photoType(name)) throw new Error('Неверный формат медиафайла')
  return Buffer.from(await response.arrayBuffer())
}

async function savePublic(doc, token, check = () => {}) {
  const names = images(doc)
  fs.mkdirSync('published', { recursive: true })
  for (const name of names) {
    const data = await photo(name, token)
    const path = 'published/' + name
    if (!fs.existsSync(path)) fs.writeFileSync(path, data, { flag: 'wx' })
    else if (!fs.readFileSync(path).equals(data)) throw new Error('Файл уже существует с другим содержимым: ' + name)
  }
  await check()
  fs.writeFileSync(file + '.tmp', format(doc), { flag: 'wx' })
  fs.renameSync(file + '.tmp', file)
  console.log('Экспорт публикации. Полей: %d, медиафайлов: %d.', Object.keys(doc).length, names.size)
}

async function seed(current, anon) {
  const target = JSON.parse(fs.readFileSync(file, 'utf8'))
  const last = fs.existsSync(marker) && fs.readFileSync(marker, 'utf8')
  const remember = () => fs.writeFileSync(marker, hash(target))
  if (isDeepStrictEqual(target, current)) return remember()
  const keep = () => console.log('Есть местные правки. Сохраняем местную версию. Файлы из Git доступны в published/.')
  // Only update a previously imported publication. A manually edited copy wins.
  if (last ? last !== hash(current) : Object.keys(current).length > 0) return keep()
  const login = await request('/auth/v1/token?grant_type=password', anon,
    { email: 'editor@example.test', password: process.env.EDITOR_PASSWORD })
  const { access_token: editor } = await login.json()
  const edit = async body => (await request(admin, editor, body)).json()
  const { draft, revision } = await edit({ operation: 'read' })
  if (!isDeepStrictEqual(draft, current) || (!last && revision !== 0)) return keep()
  for (const name of images(target)) {
    const data = fs.readFileSync('published/' + name)
    try {
      await request(storage + 'directions/' + name, editor, data, photoType(name))
    } catch (error) {
      // A retry or a previous version may already have this immutable image.
      if (!(await photo(name, editor)).equals(data)) throw error
    }
  }
  const saved = await edit({ operation: 'save', expected_revision: revision, payload: target })
  await edit({ operation: 'publish', expected_revision: saved.revision })
  remember()
  console.log('Публикация из Git загружена в локальную админку.')
}

async function main() {
  const config = await (await fetch(base + '/runtime.js', { redirect: 'error' })).text()
  const anon = config.match(/R59_PUBLIC_KEY\s*=\s*"([^"]+)"/)?.[1]
  if (!anon) throw new Error('Нет подключения к локальной CMS')
  const current = await (await request('/rest/v1/rpc/cms_directions_public', anon, {})).json()
  if (mode === 'seed') return seed(current, anon)
  if (mode === 'export') return savePublic(current, anon)
  throw new Error('Укажите seed или export')
}

// A Git update or a manual JSON edit must never be silently replaced by the local database.
async function exportForGit(url, anon, expected) {
  base = url
  const read = async () => (await request('/rest/v1/rpc/cms_directions_public', anon, {})).json()
  const current = await read()
  const before = fs.readFileSync(file, 'utf8')
  const disk = JSON.parse(before)
  const last = fs.existsSync(marker) && fs.readFileSync(marker, 'utf8')
  if (expected && !isDeepStrictEqual(expected, current)) throw new Error('publication changed')
  if (!isDeepStrictEqual(disk, current) && last !== hash(disk)) throw new Error('publication conflict')
  await savePublic(current, anon, async () => {
    if (fs.readFileSync(file, 'utf8') !== before || !isDeepStrictEqual(current, await read())) {
      throw new Error('publication changed')
    }
  })
  fs.writeFileSync(marker, hash(current))
}

module.exports = { exportForGit, hash, marker, images, request, photo, photoType, mediaLimit, setLocalURL(url) { base = url } }
if (require.main === module) main().catch(error => {
  console.error('Ошибка переноса материалов:', error.message)
  process.exitCode = 1
})
