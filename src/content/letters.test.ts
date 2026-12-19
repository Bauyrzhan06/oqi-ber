import { describe, expect, it } from 'vitest'
import { LETTER_SAY, VOWELS, isVowel, lettersOf } from './letters'
import { words } from './index'

describe('letters', () => {
  it('knows the Kazakh vowels', () => {
    for (const v of 'аәеиіоөұүыуя') expect(isVowel(v), v).toBe(true)
    for (const c of 'бқғңшт') expect(isVowel(c), c).toBe(false)
    expect(isVowel('Ә')).toBe(true)
  })

  it('has a sound for every consonant used in the words', () => {
    const used = new Set(words.flatMap((w) => lettersOf(w.word)))
    for (const c of used) if (!VOWELS.has(c)) expect(LETTER_SAY[c], c).toBeDefined()
  })

  it('splits words into letters without spaces', () => {
    expect(lettersOf('он бір')).toEqual(['о', 'н', 'б', 'і', 'р'])
    expect(lettersOf('құс')).toEqual(['қ', 'ұ', 'с'])
  })
})
