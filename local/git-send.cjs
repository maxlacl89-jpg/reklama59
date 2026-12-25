// Run on the workstation. GitHub credentials stay in the user's Git credential manager.
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { exportForGit } = require('./materials.cjs')

const repo = 'https://github.com/maxlacl89-jpg/reklama59.git'
const branch = 'refs/heads/site-admin'
class Stop extends Error {}
function check(ok, message) { if (!ok) throw new Stop(message) }

function git(args, message, input) {
  try {
    return execFileSync('git', args, {
      windowsHide: true, timeout: 90000, maxBuffer: 100 * 1024 * 1024, encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'], input, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    })
  } catch (error) {
    throw new Stop(error.code === 'ENOENT' ? 'Установите Git и повторите запуск.' :
      message || 'Ошибка Git. Проверьте git status в папке проекта.')
  }
}
function verifyRepo() {
  check(fs.existsSync('.git') && git(['rev-parse','--show-prefix']).trim() === '',
    'Нужен клон проекта из Git, а не распакованный ZIP.')
  check(git(['symbolic-ref','HEAD']).trim() === branch, 'Нужна ветка site-admin.')
  for (const arg of [[], ['--push']]) {
    check(git(['remote','get-url',...arg,'--all','origin']).trim() === repo, 'Проверьте адрес origin в Git.')
  }
  const dir = git(['rev-parse','--absolute-git-dir']).trim()
  for (const state of ['rebase-merge','rebase-apply','MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','index.lock']) {
    check(!fs.existsSync(path.join(dir, state)), 'Завершите текущую операцию Git.')
  }
}

function safePath(file) {
  const name = path.posix.basename(file)
  if (/\.sql$/i.test(file) && !file.startsWith('supabase/migrations/')
      && file !== 'local/git-sync.sql' && file !== 'local/test_revision_conflict.sql') return false
  const privatePath = /(^|\/)(\.r59-local|\.env[^/]*|\.ssh|\.aws|node_modules|hh-feed|backups?|\.npmrc|\.git-credentials|\.netrc|\.gitmodules)(\/|$)/i
  const allowed = /(^|\/)(Dockerfile|\.gitignore|\.gitattributes|\.dockerignore)$|\.(css|scss|less|html?|[cm]?[jt]sx?|json|md|sh|cmd|ps1|py|sql|ya?ml|conf|toml|xml|svg|jpe?g|png|gif|webp|avif|ico|woff2?|otf|ttf|mp4|webm|mov|pdf|txt)$/i
  const data = /\.(json|ya?ml|sql|txt|md|conf|pdf)$/i.test(name)
  const sensitive = /(^|[._-])(login|passwords?|credentials?|private|secrets?|tokens?|dump|backup|leads?|заявки)([._-]|$)/i
  const records = /^(notifications|callbacks?|customers?|clients?)([._-]|$)/i
  return file === 'app/.env.example' || (!privatePath.test(file) && allowed.test(file)
    && !sensitive.test(name) && !(data && records.test(name) && file !== 'local/notifications.example.txt'))
}
const media = /\.(jpe?g|png|gif|webp|avif|ico|woff2?|otf|ttf|mp4|webm|mov|pdf)$/i

function hasSecret(text) {
  return /-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:gh[pousr]_|github_pat_)[a-zA-Z0-9_]{24,}|https?:\/\/[^/\s:]+:[^/\s]+@|eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[\w-]{15,}/.test(text)
    || /(?:^|[\s"'])(?:smtp_password|editor_password|db_password|service_key|jwt_secret|api[_-]?key|access_token|password|bitrix_webhook)["']?[ \t]*[:=][ \t]*["']?(?!\$\{|process\.env\.|randomBytes\(|settings\.|config\.)[a-zA-Z0-9_+./=-]{10,}/im.test(text)
}

// Scan the actual Git blobs, including commits left locally after a previous failed push.
function checkBlobs(tree, paths) {
  for (const file of paths) {
    check(safePath(file), 'Отправка остановлена. Проверьте файл ' + file)
    const size = Number(git(['cat-file','-s',tree + ':' + file]))
    check(size < 95 * 1024 * 1024, 'Слишком большой файл для GitHub. Проверьте ' + file)
    if (!media.test(file)) {
      check(!hasSecret(git(['cat-file','blob',tree + ':' + file])), 'Возможен секрет в файле ' + file + '. Проверьте его вручную.')
    }
  }
}

function split(raw) { return raw.split('\0').filter(Boolean) }
function verifyPending(base) {
  const commits = git(['rev-list',base + '..HEAD']).trim().split('\n').filter(Boolean)
  for (const commit of commits) {
    const files = split(git(['diff-tree','--root','-m','-r','--no-commit-id','--no-renames',
      '--diff-filter=ACMT','--name-only','-z',commit]))
    checkBlobs(commit, new Set(files))
  }
}

function commitChanges() {
  const changes = split(git(['status','--porcelain=v1','--no-renames','-z','--untracked-files=all']))
  const content = JSON.parse(fs.readFileSync('published/content.json','utf8'))
  const images = new Set(Object.values(content).map(value => value?.object).filter(Boolean))
  const files = []
  for (const line of changes) {
    const code = line.slice(0,2)
    const file = line.slice(3)
    check(code === '??' || /^([MAD] | [MD])$/.test(code),
      'Конфликт или частично подготовленные изменения. Проверьте ' + file)
    if (code.includes('D')) {
      check(!fs.existsSync(file), 'Проверьте удаление файла ' + file)
    } else {
      check(safePath(file) && fs.lstatSync(file).isFile(), 'Проверьте файл перед отправкой: ' + file)
      if (file.startsWith('published/') && file !== 'published/content.json') {
        check(images.has(file.slice('published/'.length)), 'В папке published есть фото вне публикации: ' + file)
      }
      check(fs.statSync(file).size < 95 * 1024 * 1024, 'Файл слишком большой для GitHub: ' + file)
      if (!media.test(file)) check(!hasSecret(fs.readFileSync(file, 'utf8')), 'Возможен секрет в файле ' + file + '. Проверьте его вручную.')
    }
    files.push(file)
  }
  if (!files.length) return false
  git(['--literal-pathspecs','add','-A','--pathspec-from-file=-','--pathspec-file-nul'],
    'Git не смог подготовить изменения.', files.join('\0') + '\0')
  const staged = split(git(['diff','--cached','--name-only','--no-renames','--diff-filter=ACMT','-z']))
  checkBlobs('', staged)
  if (!git(['diff','--cached','--name-only']).trim()) return false
  const identity = []
  const config = git(['config','--get-regexp','^user\\.(name|email)$|^core\\.repositoryformatversion$'])
  if (!config.includes('user.name ')) identity.push('-c','user.name=Reklama59')
  if (!config.includes('user.email ')) identity.push('-c','user.email=editor@example.test')
  git([...identity,'commit','-m','Обновить проект и публикацию Реклама59 · ' + new Date().toISOString().slice(0,16).replace('T',' ') + ' UTC'],
    'Не удалось создать коммит. Проверьте имя и почту в настройках Git.')
  return true
}

async function withGitLock(operation) {
  verifyRepo()
  const lock = '.r59-local/git-send.lock'
  let fd
  try { fd = fs.openSync(lock,'wx') } catch { throw new Stop('Отправка уже идёт. Дождитесь результата.') }
  try { return await operation() }
  finally { fs.closeSync(fd); fs.unlinkSync(lock) }
}

async function send(config, expected) {
  return withGitLock(async () => {
    const head = git(['rev-parse','HEAD']).trim()
    git(['fetch','--no-tags','origin',branch], 'Не удалось получить версию GitHub. Проверьте интернет и вход в Git.')
    const base = git(['rev-parse','FETCH_HEAD']).trim()
    git(['merge-base','--is-ancestor',base,head],
      'В GitHub есть новые изменения. Сначала обновите проект. Ваши правки сохранены локально.')
    verifyPending(base)
    try {
      await exportForGit(config.url,config.ANON_KEY,expected)
    } catch (error) {
      if (error.message === 'publication conflict') throw new Stop('Публикации в Git и админке разошлись. Сверьте published/content.json.')
      if (error.message === 'publication changed') throw new Stop('Публикация изменилась во время отправки. Повторите.')
      throw new Stop('Не удалось выгрузить материалы. Проверьте запуск сайта и фотографии.')
    }
    verifyRepo()
    check(git(['rev-parse','HEAD']).trim() === head, 'Ветка изменилась. Повторите отправку.')
    commitChanges()
    const commit = git(['rev-parse','HEAD']).trim()
    if (commit === base) return 'Изменений нет. GitHub уже обновлён.'
    verifyPending(base)
    git(['push','origin',commit + ':' + branch],
      'GitHub не принял изменения. Коммит сохранён на компьютере. Проверьте доступ и ветку.')
    return 'Отправлено в GitHub · ' + commit.slice(0,7)
  })
}

module.exports = { send, Stop, verifyRepo, safePath, hasSecret, withGitLock, git, branch, split, check }
