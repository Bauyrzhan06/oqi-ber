import { NEW_CATEGORY } from './live'
import type { Category, CategoryId, Content, Word } from './types'
import data from './words.json'

export type { Act, Category, CategoryId, Content, Fx, Word } from './types'

/** All game content, checked against the Content type. src/content/words.test.ts checks the values. */
export const content: Content = data as Content

export const { categories, words, phrases } = content

/** The words the game shows right now: the bundled ones, plus any checked against Wikidata. */
export interface Library {
  categories: readonly Category[]
  words: readonly Word[]
}

/** The bundled words alone, which never depend on the network. */
export const bundled: Library = { categories, words }

/** Adds the live words, in their own category after the bundled ones. */
export function makeLibrary(live: readonly Word[]): Library {
  if (!live.length) return bundled
  return { categories: [...categories, NEW_CATEGORY], words: [...words, ...live] }
}

export function wordsIn(category: CategoryId, library: Library = bundled): Word[] {
  return library.words.filter((w) => w.category === category)
}

export function categoryOf(word: Word, library: Library = bundled): Category | undefined {
  return library.categories.find((c) => c.id === word.category)
}

/** Where a word sits in its category, for the "3/9" counter on the play screen (1-based). */
export function categoryPosition(
  word: Word,
  library: Library = bundled,
): { category: Category; n: number; of: number } {
  const list = wordsIn(word.category, library)
  return { category: categoryOf(word, library)!, n: list.indexOf(word) + 1, of: list.length }
}

/** The sentence as it is read aloud: "{Ит} үреді." -> "Ит үреді." */
export function plainSentence(word: Word): string {
  return word.sentence.replace(/[{}]/g, '')
}

/** The part inside the braces, as written in the sentence (may be capitalised). */
export function blankIn(word: Word): string | undefined {
  return /\{([^{}]+)\}/.exec(word.sentence)?.[1]
}
