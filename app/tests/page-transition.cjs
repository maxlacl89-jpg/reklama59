const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const source = path.resolve(__dirname, '../src/lib/page-transition.ts')
const bundle = require('esbuild').buildSync({ entryPoints: [source], write: false, bundle: true, format: 'cjs' })
const mod = { exports: {} }
new Function('module', 'exports', bundle.outputFiles[0].text)(mod, mod.exports)
const { transitionDirection, defaultCurtain, curtainVariables, curtainDuration, curtainPatch, readCurtain } = mod.exports
const page = path => new URL(path, 'https://reklama.office.test')
const move = (from, to, action = 'PUSH', delta = 1) => transitionDirection(page(from), page(to), action, delta)

test('existing sites keep their glass, reset removes all custom values', () => {
  assert.deepEqual(readCurtain({}), {
    enabled: true, speed: 100, width: 65, ribs: 16,
    color: '#203cfc', transparency: 39, refraction: 100,
  })
  assert.equal(curtainDuration(defaultCurtain.speed), 840)
  assert.deepEqual(JSON.parse(JSON.stringify(curtainPatch(defaultCurtain))), {})
})

test('draft settings round-trip through the CMS and survive switching off and on', () => {
  const settings = { enabled: false, speed: 150, width: 80, ribs: 25, color: '#f44b43', transparency: 65, refraction: 170 }
  const saved = JSON.parse(JSON.stringify(curtainPatch(settings)))
  assert.ok(Object.entries(saved).every(([key, value]) => /^site[.]curtain[.]/.test(key) && typeof value === 'string'))
  assert.deepEqual(readCurtain(saved), settings)
  const active = readCurtain({ ...saved, ...curtainPatch({ ...settings, enabled: true }) })
  assert.deepEqual(active, { ...settings, enabled: true })
  const variables = curtainVariables(active)
  assert.equal(variables['--glass-duration'], '560ms')
  assert.equal(variables['--glass-width'], '80%')
  assert.equal(variables['--glass-rib'], '4%')
  assert.equal(variables['--glass-rgb'], '244 75 67')
  assert.equal(variables['--glass-opacity'], '0.35')
})

test('glass tint and transparency can change independently of refraction', () => {
  const settings = readCurtain({
    'site.curtain.color': ' 00BFFF ', 'site.curtain.transparency': '100', 'site.curtain.refraction': '200',
  })
  assert.equal(settings.color, '#00bfff')
  assert.equal(curtainVariables(settings)['--glass-rgb'], '0 191 255')
  assert.equal(curtainVariables(settings)['--glass-opacity'], '0')
  assert.equal(settings.refraction, 200)
  const opaque = readCurtain(curtainPatch({ ...settings, transparency: 0, refraction: 0 }))
  assert.equal(curtainVariables(opaque)['--glass-opacity'], '1')
  assert.equal(opaque.refraction, 0)
  assert.equal(opaque.color, settings.color)
})

test('older drafts and malformed appearance fields use the original optics', () => {
  const legacy = { 'site.curtain.width': '90', 'site.curtain.speed': '150' }
  const expected = { ...defaultCurtain, width: 90, speed: 150 }
  assert.deepEqual(readCurtain(legacy), expected)
  for (const color of ['#ffcc', '#000000; color:red', 'red', {}, '', '#fff00000']) {
    assert.deepEqual(readCurtain({ ...legacy, 'site.curtain.color': color,
      'site.curtain.transparency': '101', 'site.curtain.refraction': '-1' }), expected)
  }
  assert.deepEqual(readCurtain({ 'site.curtain.transparency': '', 'site.curtain.refraction': ' ' }), defaultCurtain)
})

test('invalid values fall back independently without injecting styles', () => {
  assert.deepEqual(readCurtain({
    'site.curtain.enabled': '0', 'site.curtain.speed': '0',
    'site.curtain.width': '100%; color: red', 'site.curtain.ribs': '11.5',
  }), { ...defaultCurtain, enabled: false })
  assert.equal(readCurtain({ 'site.curtain.speed': 'Infinity' }).speed, 100)
  assert.equal(readCurtain({ 'site.curtain.ribs': '9000' }).ribs, 16)
  assert.equal(curtainDuration(50), 1680)
  assert.equal(curtainDuration(200), 420)
})

test('the glass follows browser history and links back to a parent', () => {
  assert.equal(move('/directions/design', '/projects'), 'forward')
  assert.equal(move('/projects', '/projects/may9'), 'forward')
  assert.equal(move('/projects/may9', '/projects?direction=prom'), 'back')
  assert.equal(move('/projects', '/directions/design', 'POP', -2), 'back')
  assert.equal(move('/directions/design', '/projects', 'POP', 2), 'forward')
  assert.equal(move('/company', '/', 'REPLACE', 0), 'back')
  assert.equal(move('/', '/production'), 'forward')
})

test('no effect for filter, anchor and same-page changes', () => {
  assert.equal(move('/projects', '/projects?direction=prom', 'REPLACE'), null)
  assert.equal(move('/company', '/company/#history'), null)
  assert.equal(move('/', '/'), null)
})

test('the shop, cart, legacy catalog links and admin bypass the curtain on entry and exit', () => {
  const paths = ['/production/metal/', '/production/metal?product=1', '/production/advertising',
    '/production#metal', '/production#advertising', '/production?product=1', '/cart', '/admin?return=/projects']
  for (const to of paths) {
    assert.equal(move('/production', to), null, to)
    assert.equal(move(to, '/projects', 'POP', -1), null, to)
  }
  assert.equal(move('/production/metal', '/production/advertising'), null)
})
