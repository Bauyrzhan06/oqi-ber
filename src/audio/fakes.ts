/* Test doubles for Web Audio and speech synthesis. Only imported by tests. */
import type { AudioCtx } from './context'

export interface Played {
  start: number
  offset: number
  dur: number
}

export function fakeAudio(samples = new Float32Array([0, 0, 0.5, 0.5, 0, 0]), sampleRate = 10) {
  const log = { tones: [] as { type: string; from: number; to: number; at: number }[], played: [] as Played[], decoded: 0 }
  const param = () => {
    const calls: [string, number, number][] = []
    return {
      calls,
      setValueAtTime: (v: number, t: number) => calls.push(['set', v, t]),
      exponentialRampToValueAtTime: (v: number, t: number) => calls.push(['ramp', v, t]),
    }
  }
  const ctx = {
    state: 'running',
    currentTime: 1,
    sampleRate,
    destination: {},
    resume: async () => {},
    createGain: () => ({ gain: param(), connect: (n: unknown) => n }),
    createBuffer: (_: number, length: number, rate: number) => {
      const data = new Float32Array(length)
      return { sampleRate: rate, getChannelData: () => data }
    },
    createBiquadFilter: () => ({
      type: '',
      Q: { value: 1 },
      frequency: param(),
      connect: (n: unknown) => n,
    }),
    createOscillator: () => {
      const o = {
        type: 'sine',
        frequency: param(),
        connect: (n: unknown) => n,
        start: (at: number) => {
          const f = o.frequency.calls
          log.tones.push({ type: o.type, from: f[0][1], to: f[1][1], at })
        },
        stop: () => {},
      }
      return o
    },
    createBufferSource: () => {
      const s = {
        buffer: null as unknown,
        onended: null as null | (() => void),
        connect: (n: unknown) => n,
        start: (start: number, offset: number, dur: number) => {
          log.played.push({ start, offset, dur })
          queueMicrotask(() => s.onended?.())
        },
        stop: () => {},
      }
      return s
    },
    decodeAudioData: async () => {
      log.decoded++
      return { sampleRate, getChannelData: () => samples } as unknown as AudioBuffer
    },
  }
  return { ctx: ctx as unknown as AudioCtx, log }
}

export function fakeFetch(ok = (url: string) => !url.includes('missing')) {
  const urls: string[] = []
  const fn = async (url: string) => {
    urls.push(url)
    return { ok: ok(url), arrayBuffer: async () => new ArrayBuffer(8) }
  }
  return { fn, urls }
}

export interface FakeUtterance {
  text: string
  voice: unknown
  lang: string
  rate: number
  pitch: number
  volume: number
  onend: null | (() => void)
  onerror: null | (() => void)
  onboundary: unknown
}

export function fakeSynth(voices: { voiceURI: string; lang: string; name: string }[], { autoEnd = true } = {}) {
  const spoken: FakeUtterance[] = []
  let cancels = 0
  const synth = {
    getVoices: () => voices as unknown as SpeechSynthesisVoice[],
    cancel: () => void cancels++,
    speak: (u: SpeechSynthesisUtterance) => {
      const f = u as unknown as FakeUtterance
      spoken.push(f)
      if (autoEnd) queueMicrotask(() => f.onend?.())
    },
  }
  const utterance = (text: string) =>
    ({ text, voice: null, lang: '', rate: 1, pitch: 1, volume: 1, onend: null, onerror: null, onboundary: null }) as unknown as SpeechSynthesisUtterance
  return { synth, utterance, spoken, cancels: () => cancels }
}
