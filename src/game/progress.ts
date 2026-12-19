import type { Word } from '../content'
import { activeProfile, isDone, type Progress } from '../lib/storage'

export function allDone(words: readonly Word[], progress: Progress): boolean {
  return words.every((w) => isDone(progress, w.id))
}

/** Words the child made mistakes on, sorted from hardest to easiest. */
export function trickyWords(words: readonly Word[], progress: Progress): Word[] {
  const stats = activeProfile(progress).stats
  return words
    .filter((w) => (stats[w.id]?.mistakes ?? 0) > 0)
    .sort((a, b) => (stats[b.id]?.mistakes ?? 0) - (stats[a.id]?.mistakes ?? 0))
}

/**
 * Picks the best word to review (highest mistake count, avoiding `current` if possible).
 * Returns null if there are no tricky words.
 */
export function reviewWordIndex(words: readonly Word[], current: number, progress: Progress): number | null {
  const tricky = trickyWords(words, progress)
  if (tricky.length === 0) return null
  const pick = tricky.find((w) => words.indexOf(w) !== current) ?? tricky[0]
  return words.indexOf(pick)
}

/**
 * Which word comes after words[current]: the next unread word in the same category,
 * then any unread word in that category, then the next unread word anywhere.
 * Returns null when every word is done (go back home).
 */
export function nextWordIndex(words: readonly Word[], current: number, progress: Progress): number | null {
  if (allDone(words, progress)) return null
  const cat = words[current].category
  const unread = (w: Word) => !isDone(progress, w.id)
  let i = words.findIndex((w, k) => k > current && w.category === cat && unread(w))
  if (i < 0) i = words.findIndex((w) => w.category === cat && unread(w))
  if (i < 0) {
    i = (current + 1) % words.length
    while (!unread(words[i])) i = (i + 1) % words.length
  }
  return i
}
