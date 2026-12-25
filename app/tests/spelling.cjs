const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { buildSync } = require('esbuild')

const { outputFiles } = buildSync({
  stdin: {
    resolveDir: path.resolve(__dirname, '../src/lib'),
    contents: "import './spelling.worker'; export * from './spelling'",
  },
  bundle: true, write: false, platform: 'node', format: 'cjs',
  loader: { '.aff': 'text', '.dic': 'text' },
})
const worker = { postMessage(message) { this.reply = message } }
const mod = { exports: {} }
new Function('module', 'self', outputFiles[0].text)(mod, worker)

test('Russian spellcheck uses DOM offsets and skips URLs, email, product codes and short acronyms', () => {
  const text = '💡 Наша компния — Реклама59, ЧПУ.\nhttps://сайт.рф/ошипка почта@пример.рф и проект'
  const issues = mod.exports.wordsToCheck(text)
  assert.deepEqual(issues.map(i => i.word), ['Наша', 'компния', 'проект'])
  for (const i of issues) assert.equal(text.slice(i.start, i.end), i.word)
})

test('the offline worker finds Russian typos and offers replacements with original casing', () => {
  worker.onmessage({ data: { id: 1, words: ['компания', 'Пермь', 'компния', 'проэкт', 'компании', 'печати'] } })
  assert.deepEqual(worker.reply, { id: 1, values: ['компния', 'проэкт'] })
  for (const [suggest, expected] of [['Компния', 'Компания'], ['проэкт', 'проект'], ['ПРОЭКТ', 'ПРОЕКТ']]) {
    worker.onmessage({ data: { id: 2, suggest } })
    assert.equal(worker.reply.id, 2)
    assert.ok(worker.reply.values.includes(expected))
  }
})
