const { createHmac, randomBytes } = require('node:crypto')
const fs = require('node:fs')

const secret = randomBytes(48).toString('hex')
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
function key(role) {
  const payload = encode({ role, iss: 'reklama59-local' })
  const body = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + payload
  return body + '.' + createHmac('sha256', secret).update(body).digest('base64url')
}
const settings = {
  COMPOSE_PROJECT_NAME: 'reklama59-local-' + randomBytes(5).toString('hex'),
  R59_PORT: process.env.R59_PORT || '5959',
  JWT_SECRET: secret,
  DB_PASSWORD: randomBytes(24).toString('hex'),
  ANON_KEY: key('anon'),
  SERVICE_KEY: key('service_role'),
  EDITOR_PASSWORD: randomBytes(12).toString('hex'),
}
function checkPort(port) {
  if (!/^[1-9]\d{3,4}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
    throw new Error('R59_PORT must be between 1024 and 65535')
  }
}
const file = '/settings/env'
if (!fs.existsSync(file)) {
  checkPort(settings.R59_PORT)
  fs.writeFileSync(file, Object.entries(settings).map(([k, v]) => k + '=' + v).join('\n') + '\n',
    { flag: 'wx', mode: 0o600 })
}
const config = Object.fromEntries(fs.readFileSync(file, 'utf8').trim().split(/\r?\n/).map(line => line.split('=')))
const port = config.R59_PORT || '5959'
checkPort(port)
if (!config.EDITOR_PASSWORD || !config.COMPOSE_PROJECT_NAME) throw new Error('Check .r59-local/env')
fs.mkdirSync('/settings/materials', { recursive: true })
fs.mkdirSync('/settings/callbacks', { recursive: true })
const url = 'http://127.0.0.1:' + port
fs.writeFileSync('/settings/LOGIN.txt', url + '/admin\nEmail: editor@example.test\nPassword: ' +
  config.EDITOR_PASSWORD + '\n', { mode: 0o600 })
console.log(url + '/admin')
