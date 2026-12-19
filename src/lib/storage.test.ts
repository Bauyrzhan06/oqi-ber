import { describe, expect, it } from 'vitest'
import {
  STORAGE_KEY,
  countDone,
  isDone,
  loadProgress,
  markDone,
  resetDone,
  saveProgress,
  type KeyValueStore,
} from './storage'

function memory(initial?: string): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  if (initial !== undefined) data.set(STORAGE_KEY, initial)
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }
}

describe('progress storage', () => {
  it('reads what the original game saved', () => {
    const p = loadProgress(memory('{"done":{"it":1,"at":1},"voice":"com.apple.voice.Aru"}'))
    expect(p).toEqual({ done: { it: 1, at: 1 }, voice: 'com.apple.voice.Aru' })
  })

  it('starts empty when nothing, junk or the wrong shape is stored', () => {
    for (const raw of [undefined, 'not json', 'null', '42', '{"done":"x","voice":3}']) {
      expect(loadProgress(memory(raw))).toEqual({ done: {}, voice: '' })
    }
  })

  it('survives storage that throws', () => {
    const broken: KeyValueStore = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('quota')
      },
    }
    expect(loadProgress(broken)).toEqual({ done: {}, voice: '' })
    expect(() => saveProgress({ done: {}, voice: '' }, broken)).not.toThrow()
  })

  it('round-trips through save and load', () => {
    const store = memory()
    saveProgress(markDone({ done: {}, voice: 'v' }, 'qus'), store)
    expect(JSON.parse(store.data.get(STORAGE_KEY)!)).toEqual({ done: { qus: 1 }, voice: 'v' })
    expect(isDone(loadProgress(store), 'qus')).toBe(true)
  })

  it('marks, counts and resets without mutating', () => {
    const a = { done: {}, voice: 'v' }
    const b = markDone(markDone(a, 'it'), 'at')
    expect(a.done).toEqual({})
    expect(countDone(b, ['it', 'at', 'ayu'])).toBe(2)
    expect(resetDone(b)).toEqual({ done: {}, voice: 'v' })
  })
})
