import { isVowel } from '../content/letters'
import { shuffle, type Rng } from '../lib/random'

/**
 * Picks `count` distractor letters not present in `word`, drawn from `alphabet`
 * (typically the letters that have recorded audio clips in the game).
 * Balances vowels and consonants so hard mode stays readable and fair.
 */
export function distractorLetters(
  word: string,
  alphabet: readonly string[],
  count = 2,
  rng: Rng = Math.random,
): string[] {
  const used = new Set([...word].filter((c) => c !== ' '))
  const pool = [...new Set(alphabet)].filter((c) => c !== ' ' && !used.has(c))
  if (pool.length <= count) return shuffle(pool, rng)

  const vowels = shuffle(
    pool.filter((c) => isVowel(c)),
    rng,
  )
  const cons = shuffle(
    pool.filter((c) => !isVowel(c)),
    rng,
  )

  const out: string[] = []
  if (count >= 2 && vowels.length > 0 && cons.length > 0) {
    out.push(vowels[0], cons[0])
    const rest = shuffle([...vowels.slice(1), ...cons.slice(1)], rng)
    while (out.length < count && rest.length > 0) out.push(rest.shift()!)
  } else {
    return shuffle(pool, rng).slice(0, count)
  }
  return shuffle(out, rng)
}
