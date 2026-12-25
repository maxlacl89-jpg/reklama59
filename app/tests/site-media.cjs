const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')

const bundle = require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, '../src/lib/site-cms.ts')],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  define: {
    'import.meta.env': JSON.stringify({ VITE_CMS_URL: '/cms', VITE_CMS_PUBLISHABLE_KEY: 'test' }),
    'window.location.origin': '"https://example.test"',
  },
})

function mediaApi(createSignedUrls) {
  const mock = { createClient: () => ({ storage: { from: () => ({ createSignedUrls }) } }) }
  const api = { exports: {} }
  new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(
    api, api.exports, name => name === '@supabase/supabase-js' ? mock : require(name),
  )
  return api.exports
}

const content = { title: 'Публикация', a: { object: 'a' }, b: { object: 'b' }, another: { object: 'a' } }

test('a missing photo keeps the other signed URLs on the site and fails a strict draft check', async () => {
  const api = mediaApi(async paths => {
    assert.deepEqual(paths, ['a', 'b'])
    return { data: [{ path: 'a', signedUrl: '/media/a' }, { path: 'b', signedUrl: null, error: 'missing' }] }
  })
  assert.deepEqual(await api.publishedPhotos(content), { urls: { a: '/media/a' }, missing: ['b'] })
  await assert.rejects(api.signedPhotos(content), /фотографии/)
})

test('interrupted signing, an API error or a truncated batch cannot mark missing media as loaded', async () => {
  for (const sign of [async () => { throw new Error('offline') }, async () => ({ error: new Error('503') }), async () => ({ data: [] })]) {
    const api = mediaApi(sign)
    assert.deepEqual(await api.publishedPhotos(content), { urls: {}, missing: ['a', 'b'] })
    await assert.rejects(api.signedPhotos(content))
  }
})

test('a recovered signing service returns the full set in public and editing modes', async () => {
  const api = mediaApi(async paths => ({ data: paths.map(path => ({ path, signedUrl: '/' + path })) }))
  const urls = { a: '/a', b: '/b' }
  assert.deepEqual(await api.publishedPhotos(content), { urls, missing: [] })
  assert.deepEqual(await api.signedPhotos(content), urls)
  assert.deepEqual(await api.publishedPhotos({ title: 'Без фото' }), { urls: {}, missing: [] })
})
