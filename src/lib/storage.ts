/**
 * Saved progress. Uses the same localStorage key and shape as the original game,
 * so children keep their stars when the React version replaces it.
 */
export const STORAGE_KEY = 'oqiber.v1'

export interface Progress {
  /** Word ids the child has finished (word built and sentence filled). */
  done: Record<string, 1 | true>
  /** voiceURI of the speech-synthesis voice a parent picked, or ''. */
  voice: string
}

/** The part of Storage we use, so tests can pass a plain object. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

export function emptyProgress(): Progress {
  return { done: {}, voice: '' }
}

function defaultStore(): KeyValueStore | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined // e.g. Safari with storage blocked
  }
}

export function loadProgress(store: KeyValueStore | undefined = defaultStore()): Progress {
  try {
    const raw: unknown = JSON.parse(store?.getItem(STORAGE_KEY) ?? 'null')
    if (raw && typeof raw === 'object') {
      const { done, voice } = raw as Partial<Progress>
      return {
        done: done && typeof done === 'object' ? done : {},
        voice: typeof voice === 'string' ? voice : '',
      }
    }
  } catch {
    // Corrupt JSON or blocked storage: start fresh rather than crash.
  }
  return emptyProgress()
}

export function saveProgress(progress: Progress, store: KeyValueStore | undefined = defaultStore()): void {
  try {
    store?.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {
    // Quota or private mode: progress just isn't kept.
  }
}

export function isDone(progress: Progress, wordId: string): boolean {
  return Boolean(progress.done[wordId])
}

export function markDone(progress: Progress, wordId: string): Progress {
  return { ...progress, done: { ...progress.done, [wordId]: 1 } }
}

export function resetDone(progress: Progress): Progress {
  return { ...progress, done: {} }
}

export function countDone(progress: Progress, wordIds: readonly string[]): number {
  return wordIds.filter((id) => isDone(progress, id)).length
}
