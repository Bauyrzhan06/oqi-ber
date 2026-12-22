import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClipPlayer, clipPath, trimSilence, voiceLabel } from './clips'
import { fakeAudio, fakeFetch, fakeSynth } from './fakes'
import { SFX, playSfx, scaleNote, setSfxSettings, type Note } from './sfx'
import { Speaker } from './speaker'
import { chooseVoice, forVoice, modeOf, rankVoices, speechEstimateMs } from './voice'

const kk = { voiceURI: 'kk1', lang: 'kk-KZ', name: 'Aru' }
const ru = { voiceURI: 'ru1', lang: 'ru-RU', name: 'Milena' }
const en = { voiceURI: 'en1', lang: 'en-US', name: 'Samantha' }
const tr = { voiceURI: 'tr1', lang: 'tr-TR', name: 'Yelda' }

afterEach(() => void vi.useRealTimers())

describe('voice choice', () => {
  it('prefers the saved voice, then Kazakh, then Russian', () => {
    expect(chooseVoice([en, ru, kk], 'en1')).toEqual({ voice: en, mode: 'other' })
    expect(chooseVoice([en, ru, kk], 'gone')).toEqual({ voice: kk, mode: 'kk' })
    expect(chooseVoice([en, ru])).toEqual({ voice: ru, mode: 'ru' })
    expect(chooseVoice([en])).toEqual({ voice: null, mode: 'none' })
    expect(modeOf(null)).toBe('none')
  })

  it('lists Kazakh, Russian and Turkic voices first for parents', () => {
    expect(rankVoices([en, tr, ru, kk]).map((v) => v.voiceURI)).toEqual(['kk1', 'ru1', 'tr1', 'en1'])
  })

  it('swaps Kazakh-only letters for a Russian voice, one for one', () => {
    expect(forVoice('Құс ұшады', 'ru')).toBe('Кус ушады')
    expect(forVoice('Әже бауырсақ пісіреді', 'ru')).toBe('Эже бауырсак писиреди')
    expect(forVoice('Құс ұшады', 'kk')).toBe('Құс ұшады')
    const t = 'Қыста қар жауады.'
    expect(forVoice(t, 'ru')).toHaveLength(t.length)
  })

  it('estimates speech time from length and rate', () => {
    expect(speechEstimateMs('ит', 1)).toBe(670)
    expect(speechEstimateMs('ит', 0.5)).toBe(890)
  })
})

describe('clips', () => {
  const manifest = { voice: 'kk-KZ-AigulNeural', clips: { ит: 'audio/words/it.mp3' } }

  it('looks clips up by lowercase text', () => {
    expect(clipPath(manifest, 'Ит')).toBe('audio/words/it.mp3')
    expect(clipPath(manifest, 'ат')).toBeUndefined()
    expect(clipPath(null, 'ит')).toBeUndefined()
    expect(voiceLabel('kk-KZ-AigulNeural')).toBe('Aigul')
  })

  it('trims silence but keeps a little padding', () => {
    const s = new Float32Array(100)
    s.fill(0.5, 40, 60)
    expect(trimSilence(s, 100, { pad: 0.05 })).toEqual({ start: 0.35, dur: 0.29 })
    // All silence: nothing to play.
    expect(trimSilence(new Float32Array(10), 10).dur).toBe(0)
  })

  it('fetches and decodes each clip once, and plays only the sound', async () => {
    const { ctx, log } = fakeAudio(new Float32Array([0, 0, 0, 0.5, 0.5, 0, 0, 0, 0, 0]), 100)
    const f = fakeFetch()
    const p = new ClipPlayer(() => ctx, f.fn)
    expect(await p.play('a.mp3')).toBe(true)
    expect(await p.play('a.mp3')).toBe(true)
    expect(f.urls).toEqual(['a.mp3'])
    expect(log.decoded).toBe(1)
    // 0.06 s padding reaches both ends of this 0.1 s clip.
    expect(log.played[0]).toEqual({ start: 0, offset: 0, dur: 0.1 })
  })

  it('does not start a slow clip over a newer one', async () => {
    const { ctx, log } = fakeAudio()
    let release = () => {}
    const slow = new Promise<void>((r) => (release = r))
    const p = new ClipPlayer(
      () => ctx,
      async (url) => {
        if (url === 'slow.mp3') await slow
        return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }
      },
    )
    const first = p.play('slow.mp3')
    await p.play('fast.mp3')
    release()
    await first
    expect(log.played).toHaveLength(1)
  })

  it('reports a missing clip instead of throwing', async () => {
    const { ctx } = fakeAudio()
    const p = new ClipPlayer(() => ctx, fakeFetch().fn)
    expect(await p.load('missing.mp3')).toBeNull()
    expect(await p.play('missing.mp3')).toBe(false)
    expect(await new ClipPlayer(() => null).play('a.mp3')).toBe(false)
  })
})

describe('sound effects', () => {
  it('uses only soft waves, never the square beeps', () => {
    for (const make of Object.values(SFX) as ((step?: number) => Note[])[])
      for (const n of make(0)) {
        expect(['sine', 'triangle', 'noise']).toContain(n.type)
        expect(n.vol).toBeLessThanOrEqual(0.16)
      }
  })

  it('climbs one note for each letter in place', () => {
    expect(scaleNote(5)).toBeCloseTo(scaleNote(0) * 2)
    for (let i = 0; i < 9; i++) expect(scaleNote(i + 1)).toBeGreaterThan(scaleNote(i))
    const { ctx, log } = fakeAudio()
    playSfx('snap', 0, ctx)
    playSfx('snap', 1, ctx)
    expect(log.tones.filter((_, i) => i % 2 === 0).map((t) => t.from)).toEqual([scaleNote(0), scaleNote(1)])
  })

  it('plays wind as filtered noise and survives a device without audio', () => {
    const { ctx, log } = fakeAudio()
    playSfx('wind', 0, ctx)
    expect(log.played).toHaveLength(1)
    expect(log.tones).toHaveLength(0)
    expect(() => playSfx('pick', 0, null)).not.toThrow()
  })

  it('stays silent when a parent turned effects off', () => {
    const { ctx, log } = fakeAudio()
    setSfxSettings(false)
    playSfx('win', 0, ctx)
    setSfxSettings(true)
    expect(log.tones).toHaveLength(0)
  })
})

describe('Speaker', () => {
  const manifest = { voice: 'kk-KZ-AigulNeural', clips: { ит: 'audio/words/it.mp3' } }

  function setup(voices = [kk], opts?: { autoEnd?: boolean }) {
    const audio = fakeAudio()
    const f = fakeFetch()
    const s = fakeSynth(voices, opts)
    const speaker = new Speaker({
      ctx: () => audio.ctx,
      synth: s.synth,
      utterance: s.utterance,
      fetch: f.fn,
      resolve: (p) => '../' + p,
    })
    speaker.setManifest(manifest)
    speaker.pickVoice()
    return { speaker, audio, f, s }
  }

  it('plays the recorded clip when there is one', async () => {
    const { speaker, audio, f, s } = setup()
    await speaker.speak('Ит')
    expect(f.urls).toEqual(['../audio/words/it.mp3'])
    expect(audio.log.played).toHaveLength(1)
    expect(s.spoken).toHaveLength(0)
  })

  it('falls back to speech synthesis, adapting the text for a Russian voice', async () => {
    const { speaker, s } = setup([ru])
    expect(speaker.mode).toBe('ru')
    await speaker.speak('Құс ұшады', { rate: 0.8 })
    expect(s.spoken[0]).toMatchObject({ text: 'Кус ушады', rate: 0.8, pitch: 1.08, lang: 'ru-RU' })
  })

  it('falls back to speech synthesis when a clip fails to load', async () => {
    const { speaker, s } = setup()
    speaker.setManifest({ voice: '', clips: { ит: 'audio/missing.mp3' } })
    await speaker.speak('ит')
    expect(s.spoken.map((u) => u.text)).toEqual(['ит'])
  })

  it('waits instead of hanging when there is no voice at all', async () => {
    vi.useFakeTimers()
    const { speaker } = setup([])
    let done = false
    // A long sentence: the wait is capped at 1.4 s.
    void speaker.speak('Сыныпта жиырма бала бар.', { rate: 1 }).then(() => (done = true))
    await vi.advanceTimersByTimeAsync(1399)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(2)
    expect(done).toBe(true)
  })

  it('gives up waiting if the engine never says it finished', async () => {
    vi.useFakeTimers()
    const { speaker } = setup([kk], { autoEnd: false })
    let done = false
    void speaker.tts('ит', { rate: 1 }).then(() => (done = true))
    await vi.advanceTimersByTimeAsync(speechEstimateMs('ит', 1) * 2 + 901)
    expect(done).toBe(true)
  })

  it('unlocks once with a silent utterance', () => {
    const { speaker, s } = setup()
    speaker.unlock(() => null)
    speaker.unlock(() => null)
    expect(s.spoken).toHaveLength(1)
    expect(s.spoken[0]).toMatchObject({ text: ' ', volume: 0 })
  })

  it('preloads only texts that have clips', async () => {
    const { speaker, f } = setup()
    speaker.preload(['ит', 'ат', 'ИТ'])
    await Promise.resolve()
    expect(f.urls).toEqual(['../audio/words/it.mp3'])
  })
})
