export interface SpellingIssue {
  start: number
  end: number
  word: string
}

// Offsets use UTF-16, just like DOM ranges and textarea.selectionStart.
export function wordsToCheck(text: string) {
  const tokens = /(?:https?:\/\/|www\.)\S+|\S+@\S+|[\p{L}\p{N}_]+/giu
  const words: SpellingIssue[] = []
  for (const match of text.matchAll(tokens)) {
    const word = match[0]
    if (!/^[а-яё]{3,40}$/iu.test(word) || (word.length <= 4 && word === word.toUpperCase())) continue
    words.push({ word, start: match.index, end: match.index + word.length })
  }
  return words
}

export function matchCase(word: string, value: string) {
  if (word === word.toUpperCase()) return value.toUpperCase()
  if (word[0] === word[0].toUpperCase()) return value[0].toUpperCase() + value.slice(1)
  return value
}

export type SpellRequest = { id: number; words: string[] } | { id: number; suggest: string }
export type SpellReply = { id: number; values: string[] }
