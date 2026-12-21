// Outbound polling only. Nothing listens on the host and the browser cannot pass commands.
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const { send, Stop, verifyRepo } = require('./git-send.cjs')
const { pull } = require('./git-pull.cjs')

process.chdir(path.join(__dirname,'..'))
const agentFile = '.r59-local/git-agent'
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const message = error => error instanceof Stop ? error.message : 'Git недоступен. Проверьте запуск сайта.'
function config() {
  if (fs.existsSync('.r59-local/server')) throw new Stop('На сервере отправка в Git отключена.')
  if (!fs.existsSync('.r59-local/env')) throw new Stop('Сначала запустите сайт через START.cmd или sh start.sh.')
  const env = Object.fromEntries(fs.readFileSync('.r59-local/env','utf8').trim().split(/\r?\n/).map(line => line.split('=')))
  const port = Number(env.R59_PORT || 5959)
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Stop('Проверьте порт в .r59-local/env.')
  return { ...env, url: 'http://127.0.0.1:' + port }
}
async function request(local, body) {
  const res = await fetch(local.url + '/cms/rest/v1/rpc/local_git_worker', {
    method:'POST', redirect:'error', signal: AbortSignal.timeout(6000),
    headers:{ Authorization:'Bearer ' + local.SERVICE_KEY, 'Content-Type':'application/json' },
    body:JSON.stringify(body),
  })
  if (!res.ok) throw new Error('RPC ' + res.status)
  return res.json()
}

async function serve(local, id) {
  let errors = 0
  while (!fs.existsSync('.r59-local/server') && fs.existsSync(agentFile) && fs.readFileSync(agentFile,'utf8') === id) {
    try {
      const job = await request(local,{})
      errors = 0
      if (job?.ticket) {
        let reply
        try {
          if (job.changed) throw new Stop('Публикация изменилась в другой вкладке. Обновите страницу.')
          const result = job.action === 'pull' ? await pull(local,job) : await send(local,job.content)
          reply = { ok:true, result }
        } catch (error) {
          reply = { ok:false, result:message(error) }
        }
        for (let attempt = 0; attempt < 20; attempt++) {
          try { await request(local,{ finished:job.ticket, ...reply }); break }
          catch { await pause(1500) }
        }
      }
    } catch {
      if (++errors >= 3) break
    }
    await pause(2000)
  }
}

async function main() {
  const [action,id] = process.argv.slice(2)
  if (action === 'stop') {
    if (fs.existsSync(agentFile)) fs.unlinkSync(agentFile)
    return
  }
  verifyRepo()
  const local = config()
  if (action === 'start') {
    const next = randomUUID()
    fs.writeFileSync(agentFile,next)
    const worker = spawn(process.execPath,[__filename,'serve',next],{
      detached:true, windowsHide:true, stdio:'ignore',
    })
    worker.unref()
  } else if (action === 'serve') {
    await serve(local,id)
  } else if (action === 'send') {
    console.log(await send(local))
  }
}

main().catch(error => { console.error(message(error)); process.exitCode = 1 })
