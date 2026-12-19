import { isVowel } from './letters'

/**
 * Splits a single Kazakh word (no spaces) into syllables (буындар).
 * Each syllable contains one vowel. Follows standard Kazakh syllabification:
 * - V-V -> split between vowels
 * - V-C-V -> consonant starts the next syllable
 * - V-C1-C2-V -> split between C1 and C2
 * - V-C1-C2-C3+-V -> first two consonants stay with V1, rest start V2
 */
function splitSingleWord(word: string): string[] {
  const chars = [...word]
  const vowelPos: number[] = []
  chars.forEach((c, i) => {
    if (isVowel(c)) vowelPos.push(i)
  })
  if (vowelPos.length <= 1) return [word]

  const cuts: number[] = []
  for (let k = 0; k < vowelPos.length - 1; k++) {
    const v1 = vowelPos[k]
    const v2 = vowelPos[k + 1]
    const consCount = v2 - v1 - 1
    if (consCount === 0) {
      cuts.push(v2)
    } else if (consCount === 1) {
      cuts.push(v1 + 1)
    } else if (consCount === 2) {
      cuts.push(v1 + 2)
    } else {
      cuts.push(v2 - 1)
    }
  }

  const out: string[] = []
  let start = 0
  for (const cut of cuts) {
    out.push(chars.slice(start, cut).join(''))
    start = cut
  }
  out.push(chars.slice(start).join(''))
  return out
}

/**
 * Splits a Kazakh word (possibly multi-word like "он бір") into syllables.
 * Uses `custom` if provided.
 */
export function splitSyllables(word: string, custom?: readonly string[]): string[] {
  if (custom && custom.length > 0) return [...custom]
  return word
    .split(' ')
    .filter(Boolean)
    .flatMap((part) => splitSingleWord(part))
}

/**
 * Maps each non-space letter index of `word` to its syllable index (0, 1, 2, ...).
 * Useful for grouping and highlighting syllables in BuildStage.
 */
export function letterSyllableMap(word: string, custom?: readonly string[]): number[] {
  const syls = splitSyllables(word, custom)
  const map: number[] = []
  syls.forEach((s, idx) => {
    for (const ch of s) {
      if (ch !== ' ') map.push(idx)
    }
  })
  return map
}
