const assert = require('node:assert/strict')
const { test } = require('node:test')
const path = require('node:path')
const { buildSync } = require('esbuild')

const code = buildSync({
  entryPoints: [path.join(__dirname, '../src/lib/motion.ts')],
  platform: 'node', bundle: true, packages: 'external', write: false,
}).outputFiles[0].text

function loadMotion(matches, storage = new Map()) {
  const handlers = {}
  const css = new Set()
  const listen = (event, fn) => { handlers[event] = fn }
  const media = { matches, addEventListener: listen }
  const window = { matchMedia: () => media, addEventListener: listen }
  const localStorage = {
    getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  }
  const document = { documentElement: { toggleAttribute: (name, value) => value ? css.add(name) : css.delete(name) } }
  const api = { exports: {} }
  new Function('module', 'exports', 'require', 'window', 'localStorage', 'document', code)(
    api, api.exports, require, window, localStorage, document,
  )
  const motion = api.exports
  motion.initMotion()
  const check = expected => {
    assert.equal(motion.isReducedMotion(), expected)
    assert.equal(css.has('data-reduced-motion'), expected)
  }
  return { ...motion, check, system: value => { media.matches = value; handlers.change() }, storageEvent: handlers.storage }
}

test('motion starts automatically for both browser preferences, including existing opt-ins', () => {
  for (const reduced of [true, false]) {
    const visitor = loadMotion(reduced)
    visitor.check(false)
    visitor.system(!reduced)
    visitor.check(false)
    loadMotion(reduced, new Map([['r59-full-motion', 'yes']])).check(false)
  }
})

test('only an explicit reduction persists across reloads and system changes', () => {
  const storage = new Map()
  const a = loadMotion(true, storage)
  a.setFullMotion(false)
  a.check(true)
  loadMotion(true, storage).check(true)
  const b = loadMotion(false, storage)
  b.check(true)
  b.system(true)
  b.check(true)
  b.setFullMotion(true)
  b.check(false)
  loadMotion(true, storage).check(false)
})

test('another tab can reduce motion and clearing the site preference restores animations', () => {
  const visitor = loadMotion(true)
  visitor.storageEvent({ key: 'r59-full-motion', newValue: 'no' })
  visitor.check(true)
  visitor.storageEvent({ key: 'unrelated', newValue: 'yes' })
  visitor.check(true)
  visitor.storageEvent({ key: null, newValue: null })
  visitor.check(false)
})

test('motion works when the browser blocks storage', () => {
  const denied = () => { throw new Error('Storage disabled') }
  const a = loadMotion(true, { get: denied, set: denied, delete: denied })
  a.check(false)
  a.setFullMotion(false)
  a.check(true)
  a.setFullMotion(true)
  a.check(false)
})

test('motion styles preserve viewport and pointer conditions, multiple selectors and keyframes', async () => {
  const { default: config } = await import('../postcss.config.js')
  const postcss = require('postcss')
  const css = [
    '@media (min-width: 800px) and (prefers-reduced-motion: no-preference) { .a,.b {animation: fly 1s} }',
    '@media (hover: hover) and (prefers-reduced-motion: no-preference) { @keyframes fly { from {opacity:0} } }',
    '@media(prefers-reduced-motion:reduce){.c{animation:none}}',
  ].join('\n')
  const compile = async file => (await postcss([config.plugins[0]]).process(css, { from: path.resolve(__dirname, '../src', file) })).css
  const site = await compile('Home.css')
  assert.match(site, /@media \(min-width: 800px\)/)
  assert.match(site, /@media \(hover: hover\)/)
  assert.match(site, /@keyframes fly \{ from/)
  assert.equal((site.match(/:where\(html:not\(\[data-reduced-motion\]\)\)/g) || []).length, 2)
  assert.match(site, /:where\(html\[data-reduced-motion\]\) \.c/)
  assert.equal(await compile('CrmWidget.css'), css)
})
