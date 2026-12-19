import type { Word } from '../content'
import { isDone, type Progress } from '../lib/storage'

export function allDone(words: readonly Word[], progress: Progress): boolean {
  return words.every((w) => isDone(progress, w.id))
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
