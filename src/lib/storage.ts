import type { UiLang } from './i18n'

/**
 * Saved progress. Uses the same localStorage key as the original game,
 * keeping backwards compatibility with `{ done, voice }` payloads.
 */
export const STORAGE_KEY = 'oqiber.v1'

export type Difficulty = 'easy' | 'medium' | 'hard'
export type ReadMode = 'letters' | 'syllables'

export interface AudioSettings {
  sfx: boolean
  /** 0..1 */
  sfxVolume: number
  /** 0..1 */
  voiceVolume: number
}

export interface WordStat {
  mistakes: number
  seen: number
}

export interface Profile {
  id: string
  name: string
  avatar: string
  done: Record<string, 1 | true>
  stats: Record<string, WordStat>
  difficulty: Difficulty
  readMode: ReadMode
  /** Equipped reward ids worn by Bota. */
  accessories: string[]
}

export interface Progress {
  /** Active profile's completed word ids (kept at top level for v1 compatibility). */
  done: Record<string, 1 | true>
  /** voiceURI of the speech-synthesis voice a parent picked, or ''. */
  voice: string
  uiLang: UiLang
  audio: AudioSettings
  activeProfileId: string
  profiles: Profile[]
}

/** The part of Storage we use, so tests can pass a plain object. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

export const PROFILE_AVATARS = ['🐫', '🦊', '🐻', '🦅', '🐎', '🐰'] as const

const DEFAULT_AUDIO: AudioSettings = { sfx: true, sfxVolume: 1, voiceVolume: 1 }

export function createProfile(id: string, name: string, avatar = '🐫'): Profile {
  return {
    id,
    name,
    avatar,
    done: {},
    stats: {},
    difficulty: 'easy',
    readMode: 'syllables',
    accessories: [],
  }
}

export function emptyProgress(): Progress {
  const first = createProfile('default', 'Бота', '🐫')
  return {
    done: first.done,
    voice: '',
    uiLang: 'kk',
    audio: { ...DEFAULT_AUDIO },
    activeProfileId: first.id,
    profiles: [first],
  }
}

export function activeProfile(progress: Progress): Profile {
  return progress.profiles.find((p) => p.id === progress.activeProfileId) ?? progress.profiles[0]
}

function clamp01(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback
}

function normalizeDifficulty(v: unknown): Difficulty {
  return v === 'easy' || v === 'medium' || v === 'hard' ? v : 'easy'
}

function normalizeReadMode(v: unknown): ReadMode {
  return v === 'letters' || v === 'syllables' ? v : 'syllables'
}

function normalizeStats(v: unknown): Record<string, WordStat> {
  if (!v || typeof v !== 'object') return {}
  const out: Record<string, WordStat> = {}
  for (const [k, raw] of Object.entries(v as Record<string, unknown>)) {
    if (raw && typeof raw === 'object') {
      const r = raw as Partial<WordStat>
      out[k] = {
        mistakes: typeof r.mistakes === 'number' && r.mistakes >= 0 ? Math.floor(r.mistakes) : 0,
        seen: typeof r.seen === 'number' && r.seen >= 0 ? Math.floor(r.seen) : 0,
      }
    }
  }
  return out
}

function normalizeProfile(raw: unknown, fallbackId: string): Profile | null {
  if (!raw || typeof raw !== 'object') return null
  const p = raw as Partial<Profile>
  return {
    id: typeof p.id === 'string' && p.id ? p.id : fallbackId,
    name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : 'Бота',
    avatar: typeof p.avatar === 'string' && p.avatar ? p.avatar : '🐫',
    done: p.done && typeof p.done === 'object' ? (p.done as Record<string, 1 | true>) : {},
    stats: normalizeStats(p.stats),
    difficulty: normalizeDifficulty(p.difficulty),
    readMode: normalizeReadMode(p.readMode),
    accessories: Array.isArray(p.accessories)
      ? p.accessories.filter((a): a is string => typeof a === 'string')
      : [],
  }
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
      const r = raw as Partial<Progress>
      const voice = typeof r.voice === 'string' ? r.voice : ''
      const uiLang: UiLang = r.uiLang === 'ru' ? 'ru' : 'kk'
      const rawAudio: Partial<AudioSettings> = r.audio && typeof r.audio === 'object' ? r.audio : {}
      const audio: AudioSettings = {
        sfx: typeof rawAudio.sfx === 'boolean' ? rawAudio.sfx : true,
        sfxVolume: clamp01(rawAudio.sfxVolume, 1),
        voiceVolume: clamp01(rawAudio.voiceVolume, 1),
      }
      const rawProfiles = Array.isArray(r.profiles)
        ? r.profiles.map((p, i) => normalizeProfile(p, `p${i}`)).filter((p): p is Profile => p !== null)
        : []
      if (rawProfiles.length > 0) {
        const activeId = rawProfiles.some((p) => p.id === r.activeProfileId)
          ? r.activeProfileId!
          : rawProfiles[0].id
        const active = rawProfiles.find((p) => p.id === activeId)!
        return { done: active.done, voice, uiLang, audio, activeProfileId: activeId, profiles: rawProfiles }
      }
      // Legacy v1 payload: { done, voice }
      const legacyDone = r.done && typeof r.done === 'object' ? (r.done as Record<string, 1 | true>) : {}
      const first: Profile = { ...createProfile('default', 'Бота', '🐫'), done: legacyDone }
      return { done: first.done, voice, uiLang, audio, activeProfileId: first.id, profiles: [first] }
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

function updateActive(progress: Progress, fn: (p: Profile) => Profile): Progress {
  const cur = activeProfile(progress)
  const next = fn(cur)
  const profiles = progress.profiles.map((p) => (p.id === cur.id ? next : p))
  return { ...progress, done: next.done, profiles }
}

export function isDone(progress: Progress, wordId: string): boolean {
  return Boolean(progress.done[wordId])
}

export function markDone(progress: Progress, wordId: string): Progress {
  return updateActive(progress, (p) => {
    const prev = p.stats[wordId] ?? { mistakes: 0, seen: 0 }
    return {
      ...p,
      done: { ...p.done, [wordId]: 1 },
      stats: { ...p.stats, [wordId]: { mistakes: Math.max(0, prev.mistakes - 1), seen: prev.seen + 1 } },
    }
  })
}

export function recordMistake(progress: Progress, wordId: string): Progress {
  return updateActive(progress, (p) => {
    const prev = p.stats[wordId] ?? { mistakes: 0, seen: 0 }
    return {
      ...p,
      stats: { ...p.stats, [wordId]: { ...prev, mistakes: prev.mistakes + 1 } },
    }
  })
}

export function resetDone(progress: Progress): Progress {
  return updateActive(progress, (p) => ({ ...p, done: {}, stats: {}, accessories: [] }))
}

export function countDone(progress: Progress, wordIds: readonly string[]): number {
  return wordIds.filter((id) => isDone(progress, id)).length
}

export function setDifficulty(progress: Progress, difficulty: Difficulty): Progress {
  return updateActive(progress, (p) => ({ ...p, difficulty }))
}

export function setReadMode(progress: Progress, readMode: ReadMode): Progress {
  return updateActive(progress, (p) => ({ ...p, readMode }))
}

export function setUiLang(progress: Progress, uiLang: UiLang): Progress {
  return { ...progress, uiLang }
}

export function setAudioSettings(progress: Progress, patch: Partial<AudioSettings>): Progress {
  return { ...progress, audio: { ...progress.audio, ...patch } }
}

export function toggleAccessory(progress: Progress, accessoryId: string): Progress {
  return updateActive(progress, (p) => {
    const has = p.accessories.includes(accessoryId)
    return {
      ...p,
      accessories: has ? p.accessories.filter((id) => id !== accessoryId) : [...p.accessories, accessoryId],
    }
  })
}

export function addProfile(progress: Progress, name: string, avatar?: string): Progress {
  const clean = name.trim() || `Бала ${progress.profiles.length + 1}`
  const id = `p_${Date.now().toString(36)}_${progress.profiles.length}`
  const av = avatar ?? PROFILE_AVATARS[progress.profiles.length % PROFILE_AVATARS.length]
  const profile = createProfile(id, clean, av)
  return {
    ...progress,
    done: profile.done,
    activeProfileId: profile.id,
    profiles: [...progress.profiles, profile],
  }
}

export function switchProfile(progress: Progress, profileId: string): Progress {
  const target = progress.profiles.find((p) => p.id === profileId)
  if (!target) return progress
  return { ...progress, done: target.done, activeProfileId: target.id }
}

export function deleteProfile(progress: Progress, profileId: string): Progress {
  if (progress.profiles.length <= 1) return progress
  const remaining = progress.profiles.filter((p) => p.id !== profileId)
  const nextActive =
    progress.activeProfileId === profileId
      ? remaining[0]
      : (remaining.find((p) => p.id === progress.activeProfileId) ?? remaining[0])
  return { ...progress, done: nextActive.done, activeProfileId: nextActive.id, profiles: remaining }
}
