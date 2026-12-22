// Work only with the verified checkout and a pinned, fast-forwardable site-admin commit.
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const { isDeepStrictEqual: same } = require('node:util')
const { git, branch, check, split, Stop, withGitLock, verifyRepo } = require('./git-send.cjs')
const { hash, marker, images, request, photo, photoType, mediaLimit, setLocalURL } = require('./materials.cjs')

const journal = '.r59-local/materials/incoming.json'
const rebuild = '.r59-local/materials/rebuild'
const snapshot = 'published/content.json'

function mergeContent(base, local, incoming) {
  const values = []
  for (const key of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(incoming)])) {
    const changedHere = !same(local[key],base[key])
    const changedThere = !same(incoming[key],base[key])
    check(!changedHere || !changedThere || same(local[key],incoming[key]),
      'Конфликт в поле «' + key + '». Ваша версия сохранена. Обновление остановлено.')
    const value = changedHere ? local[key] : incoming[key]
    if (value !== undefined) values.push([key,value])
  }
  return Object.fromEntries(values)
}

function publishedAt(commit) {
  const doc = JSON.parse(git(['show',commit + ':' + snapshot], 'Нет файла публикации в Git.'))
  check(doc && typeof doc === 'object' && !Array.isArray(doc), 'Некорректный формат публикации в Git.')
  return doc
}

function previous(head, current, target) {
  const disk = publishedAt(head)
  if (same(current,target)) return target
  const last = fs.existsSync(marker) && fs.readFileSync(marker,'utf8')
  if (last === hash(disk) || (!last && same(disk,current))) return disk
  // A prior update may have fast-forwarded Git before a build or a revision check failed.
  if (fs.existsSync(journal)) {
    const stored = JSON.parse(fs.readFileSync(journal,'utf8'))
    if (hash(stored) === last) return stored
  }
  if (last === hash(current)) return current
  throw new Stop('Не найдена общая версия публикации. Сверьте локальные материалы с Git.')
}

function pathsToUpdate(head, next) {
  const files = split(git(['diff','--name-only','--no-renames','-z',head,next]))
  const dirty = split(git(['status','--porcelain=v1','--no-renames','-z','--untracked-files=all']))
  const incoming = files.map(file => file.toLowerCase())
  for (const entry of dirty) {
    const name = entry.slice(3).toLowerCase()
    const conflict = name.startsWith('published/') || incoming.some(file =>
      name === file || name.startsWith(file + '/') || file.startsWith(name + '/'))
    check(!conflict, 'Локальные правки в «' + entry.slice(3) + '». Сохраните их отдельно перед обновлением.')
  }
  for (const file of files) {
    check(!/(^|\/)(\.r59-local|\.env(?!\.example)|hh-feed)(\/|$|\.)/i.test(file),
      'Обновление затрагивает локальные настройки. Проверьте ' + file)
  }
  return files
}

async function backup(job,head,next,token) {
  check(/^[0-9a-f-]{36}$/.test(job.ticket), 'Некорректный номер обновления.')
  const dir = '.r59-local/git-backups/' + job.ticket
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const data = { date:new Date().toISOString(), head, next, published:job.content, draft:job.draft }
  for (const name of new Set([...images(job.content),...images(job.draft)])) {
    fs.writeFileSync(dir+'/'+name,await photo(name,token),{flag:'wx',mode:0o600})
  }
  fs.writeFileSync(dir+'/cms.json',JSON.stringify(data,null,2),{flag:'wx',mode:0o600})
}

async function importPhotos(target,next,token) {
  for (const name of images(target)) {
    const ref = next + ':published/' + name
    const size = Number(git(['cat-file','-s',ref],'В Git отсутствует медиафайл ' + name))
    check(size > 0 && size <= mediaLimit,'Проверьте размер медиафайла ' + name)
    const data = execFileSync('git',['cat-file','blob',ref],{windowsHide:true,maxBuffer:mediaLimit,stdio:'pipe'})
    try {
      await request('/storage/v1/object/directions/' + name,token,data,photoType(name))
    } catch (error) {
      // Only accept a duplicate when the immutable object has identical bytes.
      if (![400,409].includes(error.status)) throw error
    }
    check((await photo(name,token)).equals(data),'Медиафайл с таким именем отличается. Локальный файл сохранён.')
  }
}

function updateDocker(local) {
  check(/^reklama59-local-[0-9a-f]{10}$/.test(local.COMPOSE_PROJECT_NAME),'Проверьте имя локальной установки.')
  const compose = (...args) => execFileSync('docker',[
    'compose','--env-file','.r59-local/env','-p',local.COMPOSE_PROJECT_NAME,
    '-f','compose.windows.yml','-f','compose.notifications.yml','-f','compose.vacancies.yml',...args,
  ],{windowsHide:true,stdio:'pipe',timeout:240000,maxBuffer:12*1024*1024})
  try {
    compose('up','-d','--build','web')
    compose('exec','-T','-e','R59_ENABLE_GIT=1','db','sh','/kit/prepare.sh')
    compose('up','-d','--no-deps','callbacks','hh-sync')
  } catch {
    throw new Stop('Файлы получены, но сборка Docker не завершилась. Материалы сохранены. Повторите обновление.')
  }
}

async function pull(local,job) {
  return withGitLock(async () => {
    check(!fs.existsSync('.r59-local/server'),'На сервере загрузка из Git отключена.')
    setLocalURL(local.url)
    const head = git(['rev-parse','HEAD']).trim()
    git(['fetch','--no-tags','--no-recurse-submodules','origin',branch],
      'Не удалось получить обновления. Проверьте интернет и доступ к GitHub.')
    const next = git(['rev-parse','FETCH_HEAD']).trim()
    git(['merge-base','--is-ancestor',head,next],
      'Есть локальные коммиты вне GitHub. Автоматическое обновление остановлено.')
    const files = pathsToUpdate(head,next)
    const target = publishedAt(next)
    const base = previous(head,job.content,target)
    const publication = mergeContent(base,job.content,target)
    // Keep unpublished changes in the draft, never in the new public version.
    const newDraft = mergeContent(job.content,job.draft,publication)
    const changedCMS = !same(publication,job.content) || !same(newDraft,job.draft)
    const build = fs.existsSync(rebuild) || files.some(file => !file.startsWith('published/') && !file.endsWith('.md'))
    if (head === next && !changedCMS && !build && !fs.existsSync(journal)) return 'Уже актуально · ' + head.slice(0,7)
    try {
      await backup(job,head,next,local.SERVICE_KEY)
      await importPhotos(target,next,local.SERVICE_KEY)
    } catch (error) {
      if (error instanceof Stop) throw error
      throw new Stop('Не удалось сохранить копию или проверить медиафайлы. Обновление остановлено.')
    }
    verifyRepo()
    check(git(['rev-parse','HEAD']).trim() === head,'Ветка изменилась во время загрузки. Повторите.')
    pathsToUpdate(head,next)
    fs.writeFileSync(journal,JSON.stringify(base),{mode:0o600})
    if (build) fs.writeFileSync(rebuild,next)
    if (head !== next) {
      git(['merge','--ff-only','--no-overwrite-ignore',next],
        'Git остановил обновление. Проверьте локальные изменения, файлы не перезаписывались.')
    }
    if (build) updateDocker(local)
    try {
      await request('/rest/v1/rpc/local_git_apply',local.SERVICE_KEY,{
        job_id:job.ticket,publication,new_draft:newDraft,
      })
    } catch (error) {
      throw new Stop(error.status === 409
        ? 'Код получен. Черновик изменился в другой вкладке. Материалы сохранены, повторите обновление.'
        : 'Код получен. Применить материалы не удалось. Местные данные сохранены. Повторите обновление.')
    }
    fs.writeFileSync(marker,hash(target))
    fs.unlinkSync(journal)
    if (build) fs.unlinkSync(rebuild)
    return 'Обновлено из Git · ' + next.slice(0,7) + (!same(newDraft,publication) ? ' · Черновик сохранён' : '')
  })
}

module.exports = { pull, mergeContent }
