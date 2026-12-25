const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const app = path.resolve(__dirname, '..')
const bundle = require('esbuild').buildSync({
  absWorkingDir: app,
  stdin: { resolveDir: app, contents: "export * from './src/lib/callback'; export * from './src/lib/contact-validation'; export * from './src/components/site/crm-validation'" },
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', tsconfig: 'tsconfig.app.json',
})
const api = { exports: {} }
new Function('module', 'exports', 'require', bundle.outputFiles[0].text)(api, api.exports, require)
const { callbackNumber, displayPhone, editCallbackPhone, phoneDraft, contactNumber, validEmail, installCrmValidation } = api.exports

test('national, trunk and international forms of the same Russian number', () => {
  for (const raw of ['+7 (912) 345-67-89', '9123456789', '8 912 345 67 89', '79123456789']) {
    assert.equal(callbackNumber(raw), '+79123456789')
    assert.equal(contactNumber(raw, true), '+79123456789')
  }
  assert.equal(displayPhone(callbackNumber('8 (342) 214-82-00')), '+7 (342) 214-82-00')
})

test('typing is bounded and a pasted long number never becomes a different valid number', () => {
  const phone = '+7 (912) 345-67-89'
  for (let i = 0; i <= phone.length; i++) assert.notEqual(phoneDraft(phone.slice(0, i)), null)
  assert.equal(phoneDraft(phone + '1', true), null)
  assert.equal(phoneDraft('91234567890'), null)
  const edit = inputType => ({ currentTarget: { value: phone + '1' }, nativeEvent: { inputType, data: '1' } })
  assert.equal(editCallbackPhone(edit('insertText'), phone), phone)
  assert.equal(editCallbackPhone(edit('insertFromPaste'), phone), '')
})

test('invalid prefixes, partial numbers, repeated digits and extra characters are rejected', () => {
  for (const value of ['', '+', '8', '+791234', '8 912 345-67-8', '71234567890', '+791234567899', '9123456xyz789', '+7 (912 3456789', '79999999999', '++79123456789']) {
    assert.equal(callbackNumber(value), '', value)
    assert.equal(contactNumber(value, true), '', value)
  }
})

test('international codes are accepted by CRM only, with the corresponding lengths', () => {
  assert.equal(contactNumber('+1 (202) 555-0180', true), '+12025550180')
  assert.equal(callbackNumber('+12025550180'), '')
  assert.equal(phoneDraft('+120255501801', true), null)
  assert.equal(contactNumber('+999123456789', true), '')
})

test('email accepts aliases and domains with subdomains and rejects malformed addresses', () => {
  for (const email of ['info@example.ru', 'first.last+shop@one.example.org', 'a@xn--80aqeigdi5k.xn--p1ai']) {
    assert.equal(validEmail(email), true, email)
  }
  for (const email of ['', 'a@@b.ru', 'a@b', 'ru', '.a@b.ru', 'a.@b.ru', 'foo bar@example.com', 'a..b@mail.ru',
    'a@mail..ru', 'a@-mail.ru', 'a@mail-.ru', 'a@mai_l.ru', 'a@mail.1', 'a@site.123', 'a'.repeat(65) + '@mail.ru']) {
    assert.equal(validEmail(email), false, email)
  }
})

test('Bitrix keeps the email as typed and retains unrelated field rules', () => {
  const handlers = {}
  const doc = { defaultView: { addEventListener(name, fn) { handlers[name] = fn } }, addEventListener() {} }
  installCrmValidation(doc)
  const strip = value => value.replace(/\+/g, '')
  const custom = value => value.length <= 64
  const email = { type: 'email', validators: [custom, value => !value.includes('+')], normalizers: [strip], filters: [strip] }
  const phone = { type: 'phone', validators: [] }
  handlers['b24:form:init']({ detail: { object: { getFields: () => [phone, email] } } })
  assert.ok(email.validators.includes(custom))
  const value = 'a+b@example.ru'
  assert.equal([...email.normalizers, ...email.filters].reduce((v, fn) => fn(v), value), value)
  assert.ok(email.validators.every(fn => fn(value)))
  assert.ok(email.validators.some(fn => !fn('a..b@example.ru')))
  assert.ok(phone.validators.some(fn => !fn('+7 912 345')))
  assert.ok(phone.validators.every(fn => fn('')))
})
