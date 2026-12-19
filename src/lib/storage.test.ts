import { describe, expect, it } from 'vitest'
import {
  STORAGE_KEY,
  activeProfile,
  addProfile,
  countDone,
  deleteProfile,
  emptyProgress,
  isDone,
  loadProgress,
  markDone,
  recordMistake,
  resetDone,
  saveProgress,
  setAudioSettings,
  setDifficulty,
  setReadMode,
  setUiLang,
  switchProfile,
  toggleAccessory,
  type KeyValueStore,
} from './storage'

function memory(initial?: string): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  if (initial !== undefined) data.set(STORAGE_KEY, initial)
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }
}

describe('progress storage', () => {
  it('migrates what the original v1 game saved', () => {
    const p = loadProgress(memory('{"done":{"it":1,"at":1},"voice":"com.apple.voice.Aru"}'))
    expect(p.done).toEqual({ it: 1, at: 1 })
    expect(p.voice).toBe('com.apple.voice.Aru')
    expect(activeProfile(p).done).toEqual({ it: 1, at: 1 })
  })

  it('starts empty when nothing, junk or the wrong shape is stored', () => {
    for (const raw of [undefined, 'not json', 'null', '42', '{"done":"x","voice":3}']) {
      expect(loadProgress(memory(raw))).toEqual(emptyProgress())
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
    expect(loadProgress(broken)).toEqual(emptyProgress())
    expect(() => saveProgress(emptyProgress(), broken)).not.toThrow()
  })

  it('round-trips through save and load with profiles and settings', () => {
    const store = memory()
    let p = emptyProgress()
    p = markDone(p, 'qus')
    p = recordMistake(p, 'at')
    p = setDifficulty(p, 'hard')
    p = setReadMode(p, 'letters')
    p = setUiLang(p, 'ru')
    p = setAudioSettings(p, { sfx: false, voiceVolume: 0.7 })
    p = toggleAccessory(p, 'taqiya')
    saveProgress(p, store)

    const loaded = loadProgress(store)
    expect(isDone(loaded, 'qus')).toBe(true)
    expect(activeProfile(loaded).stats.at?.mistakes).toBe(1)
    expect(activeProfile(loaded).difficulty).toBe('hard')
    expect(activeProfile(loaded).readMode).toBe('letters')
    expect(activeProfile(loaded).accessories).toEqual(['taqiya'])
    expect(loaded.uiLang).toBe('ru')
    expect(loaded.audio).toEqual({ sfx: false, sfxVolume: 1, voiceVolume: 0.7 })
  })

  it('marks, counts, resets and switches profiles without mutating', () => {
    const a = emptyProgress()
    const b = markDone(markDone(a, 'it'), 'at')
    expect(a.done).toEqual({})
    expect(countDone(b, ['it', 'at', 'ayu'])).toBe(2)
    expect(resetDone(b).done).toEqual({})

    const c = addProfile(b, 'Айша')
    expect(c.profiles).toHaveLength(2)
    expect(activeProfile(c).name).toBe('Айша')
    expect(c.done).toEqual({})

    const back = switchProfile(c, b.activeProfileId)
    expect(countDone(back, ['it', 'at'])).toBe(2)

    const del = deleteProfile(c, c.activeProfileId)
    expect(del.profiles).toHaveLength(1)
  })
})
