import data from './letters.json'

/**
 * Kazakh vowels (red tiles) and how each consonant is voiced when a word is sounded out.
 * tools/make_audio.py reads the same letters.json.
 */
export const VOWELS: ReadonlySet<string> = new Set(data.vowels)
export const LETTER_SAY: Readonly<Record<string, string>> = data.say

export function isVowel(letter: string): boolean {
  return VOWELS.has(letter.toLowerCase())
}

/** The letters a child drags, in order. Spaces (он бір) are gaps, not tiles. */
export function lettersOf(word: string): string[] {
  return [...word].filter((c) => c !== ' ')
}
