const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { runInNewContext } = require('node:vm')
const { outputFiles } = require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, '../src/components/site/crm-transport.ts')],
  format: 'cjs', write: false,
})
const api = { exports: {} }
runInNewContext(outputFiles[0].text, { module: api })
const fill = 'https://rpkreklama59.bitrix24.ru/bitrix/services/main/ajax.php?action=crm.site.form.fill'
function setup(response, id = 119) {
  const calls = []
  const window = { fetch: async (url, options) => {
    calls.push({ url, options })
    if (response instanceof Error) throw response
    return response
  } }
  runInNewContext(api.exports.crmTransport(id), { window, FormData })
  const body = new FormData()
  body.set('id', String(id))
  body.set('attemptId', 'test')
  body.set('explicitConsents', '{}')
  return { calls, request: window.fetch, options: { method: 'POST', body } }
}

for (const id of [119, 207, 121, 127, 125, 209, 9, 13]) {
  test('CRM form ' + id + ' keeps the original payload and returns the original response', async () => {
    const response = { ok: true }
    const { calls, request, options } = setup(response, id)
    assert.equal(await request(fill, options), response)
    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, '/cms/crm/submit')
    assert.equal(calls[0].options.body, options.body)
    assert.equal(calls[0].options.credentials, 'omit')
    assert.equal(calls[0].options.headers['X-R59-Form'], String(id))
  })
}

test('analytics, unrelated hosts, and other forms retain the native transport', async () => {
  const { calls, request, options } = setup({ ok: true })
  const urls = [fill.replace('.fill', '.handleAnalytics'), fill.replace('rpkreklama59', 'other')]
  for (const url of urls) await request(url, options)
  options.body.set('id', '121')
  await request(fill, options)
  assert.deepEqual(calls.map(c => c.url), [...urls, fill])
})

test('an uncertain result never triggers another submission', async () => {
  for (const response of [new Error('connection lost'), { ok: false, status: 504 }]) {
    const { calls, request, options } = setup(response)
    await assert.rejects(request(fill, options))
    assert.equal(calls.length, 1)
  }
})
