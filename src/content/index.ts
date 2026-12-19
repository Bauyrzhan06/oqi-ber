import type { Category, CategoryId, Content, Word } from './types'
import data from './words.json'

export type { Act, Category, CategoryId, Content, Fx, Word } from './types'

/** All game content, checked against the Content type. src/content/words.test.ts checks the values. */
export const content: Content = data as Content

export const { categories, words, phrases } = content

export function wordsIn(category: CategoryId): Word[] {
  return words.filter((w) => w.category === category)
}

export function categoryOf(word: Word): Category | undefined {
  return categories.find((c) => c.id === word.category)
}

/** The sentence as it is read aloud: "{Ит} үреді." -> "Ит үреді." */
export function plainSentence(word: Word): string {
  return word.sentence.replace(/[{}]/g, '')
}

/** The part inside the braces, as written in the sentence (may be capitalised). */
export function blankIn(word: Word): string | undefined {
  return /\{([^{}]+)\}/.exec(word.sentence)?.[1]
}
