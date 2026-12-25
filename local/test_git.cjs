// Run with node --test local/test_git.cjs. All commits and pushes stay in a temporary local repo.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const child = require('node:child_process')

test('only the named local SQL scripts are transferable, never database exports', () => {
  const { safePath, hasSecret } = require('./git-send.cjs')
  const fixture = 'local/test_revision_conflict.sql'
  assert.ok(safePath(fixture))
  assert.equal(hasSecret(fs.readFileSync(path.resolve(__dirname, '..', fixture), 'utf8')), false)
  for (const file of ['local/notes.sql', 'local/test_revision_conflict_copy.sql', 'postgres.sql', 'local/exports/test_revision_conflict.sql']) {
    assert.equal(safePath(file), false)
  }
})

test('public gallery media names, types and transfer size', async t => {
  const { images, photoType, mediaLimit, photo } = require('./materials.cjs')
  const id = '11111111-2222-3333-4444-555555555555'
  const files = [id+'.mp4',id+'.webm',id+'.jpg',id+'.webp']
  const doc = Object.fromEntries([...files,files[0]].map((object,i)=>['site.studio.gallery.work-'+i+'.video',{object}]))
  assert.deepEqual([...images(doc)],files)
  assert.deepEqual(files.map(photoType),['video/mp4','video/webm','image/jpeg','image/webp'])
  const {safePath} = require('./git-send.cjs')
  for (const file of files) {
    const relative = 'published/' + file
    assert.ok(safePath(relative))
    const ignored = child.spawnSync('git',['check-ignore','--no-index','-q',relative],{windowsHide:true})
    assert.equal(ignored.status,1,relative + ' must be available to Git')
  }
  assert.equal(mediaLimit,25 * 1024 * 1024)
  assert.throws(()=>images({video:{object:'../'+files[0]}}))
  assert.throws(()=>images({video:{object:id+'.svg'}}))
  const data = Buffer.alloc(6 * 1024 * 1024, 17)
  t.mock.method(globalThis,'fetch',async () => new Response(data,{headers:{'content-type':'video/mp4'}}))
  assert.ok((await photo(files[0],'test')).equals(data))
  await assert.rejects(photo(files[1],'test'), /формат/)
})

test('site-admin, export, repeat, pending commits, divergent remote and privacy', async t => {
  const prior = process.cwd()
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'r59-git-test-'))
  process.chdir(root)
  t.after(() => {
    process.chdir(prior)
    assert.equal(path.dirname(fs.realpathSync(root)),fs.realpathSync(os.tmpdir()))
    assert.match(path.basename(root),/^r59-git-test-\w{6}$/)
    fs.rmSync(root,{ recursive:true, force:true })
  })
  const proc = child.execFileSync
  const git = (...args) => proc('git', args, { encoding:'utf8', windowsHide:true, stdio:'pipe' }).trim()
  git('init','--bare','--initial-branch=site-admin','remote.git')
  git('init','--initial-branch=site-admin','project')
  process.chdir('project')
  git('config','user.name','Local test')
  git('config','user.email','local@example.test')
  git('remote','add','origin',path.join(root,'remote.git'))
  fs.mkdirSync('.r59-local/materials',{recursive:true})
  fs.mkdirSync('published')
  fs.writeFileSync('.gitignore','.r59-local/\n.env\n')
  fs.writeFileSync('published/content.json','{}\n')
  fs.writeFileSync('page.ts','original\n')
  git('add','.')
  git('commit','-m','initial')
  git('push','origin','site-admin')
  // Only the URL check is simulated. Git always uses the temporary bare repository.
  t.mock.method(child,'execFileSync',(cmd,args,opts) => {
    if (args[0] === 'remote' && args[1] === 'get-url') return 'https://github.com/maxlacl89-jpg/reklama59.git\n'
    return proc(cmd,args,opts)
  })
  // git-send captures execFileSync at import time. Earlier tests may have already
  // imported it, so load the pair with the local transport and restore the cache.
  for (const id of ['./git-send.cjs', './git-pull.cjs']) {
    const key = require.resolve(id)
    const original = require.cache[key]
    delete require.cache[key]
    t.after(() => {
      if (original) require.cache[key] = original
      else delete require.cache[key]
    })
  }
  const {send,hasSecret,safePath} = require('./git-send.cjs')
  assert.equal(safePath('.env.production'),false)
  assert.equal(safePath('user.key'),false)
  assert.equal(safePath('.r59-local/env'),false)
  assert.ok(hasSecret('SMTP_PASSWORD=' + 'x'.repeat(30)))
  const photo = '11111111-2222-3333-4444-555555555555.webp'
  const video = '22222222-3333-4444-5555-666666666666.webm'
  const clip = Buffer.alloc(6 * 1024 * 1024, 17)
  let content = {}
  t.mock.method(globalThis,'fetch',async url => url.endsWith(photo)
    ? new Response('test-photo',{headers:{'content-type':'image/webp'}})
    : url.endsWith(video) ? new Response(clip,{headers:{'content-type':'video/webm'}})
    : Response.json(content))
  const local = {url:'http://127.0.0.1:5959', ANON_KEY:'test'}
  await send(local)
  content = { 'site.home.cityPhoto':{object:photo}, 'site.home.title':'Новый заголовок' }
  content['site.studio.gallery.project-pulse.video'] = {object:video,alt:'',x:50,y:50}
  fs.writeFileSync('.env','ignored')
  fs.writeFileSync('.r59-local/LOGIN.txt','ignored')
  fs.writeFileSync('page.ts','updated\n')
  fs.writeFileSync('новая страница.ts','new\n')
  assert.match(await send(local),/Отправлено/)
  const pushed = git('rev-parse','origin/site-admin')
  assert.equal(git('rev-parse','HEAD'),pushed)
  assert.equal(git('show',pushed + ':page.ts'),'updated')
  assert.deepEqual(JSON.parse(git('show',pushed + ':published/content.json')),content)
  assert.equal(git('show',pushed + ':published/' + photo),'test-photo')
  assert.equal(Number(git('cat-file','-s',pushed + ':published/' + video)),clip.length)
  assert.equal(git('ls-files','.env','.r59-local'),'')
  assert.match(await send(local),/Изменений нет/)
  assert.equal(git('rev-parse','HEAD'),pushed)
  fs.writeFileSync('settings.json',JSON.stringify({api_key:'x'.repeat(32)}))
  await assert.rejects(send(local),/Возможен секрет/)
  assert.equal(git('diff','--cached','--name-only'),'')
  fs.unlinkSync('settings.json')
  fs.writeFileSync('published/content.json','{"changed":"outside editor"}')
  await assert.rejects(send(local),/разошлись/)
  assert.match(fs.readFileSync('published/content.json','utf8'),/outside editor/)
  fs.writeFileSync('published/content.json',JSON.stringify(content,null,2)+'\n')
  fs.unlinkSync('page.ts')
  git('add','-u')
  git('commit','-m','pending deletion')
  assert.match(await send(local),/Отправлено/)
  assert.equal(git('ls-tree','origin/site-admin','page.ts'),'')
  git('switch','-c','other')
  await assert.rejects(send(local),/ветка site-admin/)
  git('switch','site-admin')
  const other = git('commit-tree','HEAD^{tree}','-p','HEAD','-m','another PC')
  git('push','origin',other+':refs/heads/site-admin')
  fs.writeFileSync('only-local.ts','local work')
  await assert.rejects(send(local),/новые изменения/)
  assert.equal(git('rev-parse','origin/site-admin'),other)
  assert.equal(fs.readFileSync('only-local.ts','utf8'),'local work')
  const {pull} = require('./git-pull.cjs')
  const job = {ticket:'44444444-2222-4444-8888-222222222222', content, draft:{...content, 'site.draft':'draft'}}
  assert.match(await pull(local,job),/Обновлено из Git/)
  assert.equal(git('rev-parse','HEAD'),other)
  assert.equal(fs.readFileSync('only-local.ts','utf8'),'local work')
  const backup = JSON.parse(fs.readFileSync('.r59-local/git-backups/' + job.ticket + '/cms.json','utf8'))
  assert.deepEqual(backup.draft,job.draft)
  assert.equal(fs.readFileSync('.r59-local/git-backups/' + job.ticket + '/' + photo,'utf8'),'test-photo')
  assert.ok(fs.readFileSync('.r59-local/git-backups/' + job.ticket + '/' + video).equals(clip))
  assert.match(await pull(local,job),/Уже актуально/)
  git('commit','--allow-empty','-m','local change')
  await assert.rejects(pull(local,job),/локальные коммиты/)
})

test('only independent CMS edits are merged, including deletion and photo replacement', () => {
  const {mergeContent} = require('./git-pull.cjs')
  const base = {title:'Text', photo:{object:'a'}, obsolete:'removed'}
  const local = {...base,title:'Local'}
  const next = {title:'Text',photo:{object:'b'}}
  const merged = mergeContent(base,local,next)
  assert.deepEqual(merged,{title:'Local',photo:{object:'b'}})
  assert.deepEqual(mergeContent(local,{...local, extra:'draft'},merged), {...merged, extra:'draft'})
  assert.throws(() => mergeContent(base,local,{...next,title:'Remote'}),/Конфликт/)
  assert.throws(() => mergeContent(base,{...base,obsolete:'keep'},next),/Конфликт/)
  assert.throws(() => mergeContent(base,{...base,photo:{object:'c'}},next),/Конфликт/)
})
