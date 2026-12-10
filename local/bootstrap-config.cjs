const { createHmac, randomBytes } = require('node:crypto')

const secret = randomBytes(48).toString('hex')
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
function key(role) {
  const payload = encode({ role, iss: 'reklama59-local' })
  const body = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + payload
  return body + '.' + createHmac('sha256', secret).update(body).digest('base64url')
}
const settings = {
  COMPOSE_PROJECT_NAME: 'reklama59-local-' + randomBytes(5).toString('hex'),
  JWT_SECRET: secret,
  DB_PASSWORD: randomBytes(24).toString('hex'),
  ANON_KEY: key('anon'),
  SERVICE_KEY: key('service_role'),
  EDITOR_PASSWORD: randomBytes(12).toString('hex'),
}
process.stdout.write(Object.entries(settings).map(([k, v]) => k + '=' + v).join('\n') + '\n')
