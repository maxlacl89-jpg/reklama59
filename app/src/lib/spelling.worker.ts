import nspell from 'nspell'
// The dictionary package's main entry uses node:fs. Bundle the data files locally instead.
import aff from '../../node_modules/dictionary-ru/index.aff?raw'
import dic from '../../node_modules/dictionary-ru/index.dic?raw'
import { matchCase, type SpellRequest } from './spelling'

const russian = nspell(aff, dic)
const cache = new Map<string, string[]>()

function suggest(word: string) {
  const key = word.toLowerCase()
  let values = cache.get(key)
  if (!values) {
    values = russian.suggest(key).slice(0, 6)
    if (cache.size >= 150) cache.clear()
    cache.set(key, values)
  }
  return values.map(value => matchCase(word, value))
}

self.onmessage = ({ data }: MessageEvent<SpellRequest>) => {
  const values = 'words' in data ? data.words.filter(word => !russian.correct(word) && !russian.correct(word.toLowerCase()))
    : suggest(data.suggest)
  self.postMessage({ id: data.id, values })
}
