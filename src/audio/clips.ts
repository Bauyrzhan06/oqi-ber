import type { AudioCtx } from './context'

/** audio/manifest.json, written by tools/make_audio.py. */
export interface Manifest {
  /** e.g. "kk-KZ-AigulNeural". */
  voice: string
  /** Lowercase text -> path from the site root, e.g. "ит" -> "audio/words/it.mp3". */
  clips: Record<string, string>
}

export function clipPath(manifest: Manifest | null, text: string): string | undefined {
  return manifest?.clips[text.toLowerCase()]
}

/** "kk-KZ-AigulNeural" -> "Aigul", for the parents' panel. */
export function voiceLabel(manifestVoice: string): string {
  return manifestVoice.replace(/^kk-KZ-|Neural$/g, '')
}

/** A decoded clip with the silence at both ends trimmed off. */
export interface Clip {
  buffer: AudioBuffer
  /** Seconds into the buffer where sound starts. */
  start: number
  /** Seconds of sound. */
  dur: number
}

/**
 * Where the sound in a clip starts and how long it lasts, keeping `pad` seconds of
 * silence on each side. TTS clips have long silences that make the game feel slow.
 */
export function trimSilence(
  samples: Float32Array,
  sampleRate: number,
  { threshold = 0.006, pad = 0.06 } = {},
): { start: number; dur: number } {
  let s = 0
  let e = samples.length - 1
  while (s < e && Math.abs(samples[s]) < threshold) s++
  while (e > s && Math.abs(samples[e]) < threshold) e--
  const p = Math.floor(sampleRate * pad)
  const a = Math.max(0, s - p)
  const z = Math.min(samples.length, e + p)
  return { start: a / sampleRate, dur: (z - a) / sampleRate }
}

type Fetch = (url: string) => Promise<Pick<Response, 'ok' | 'arrayBuffer'>>

/**
 * Loads, decodes and plays clips through Web Audio, which starts faster than <audio>.
 * Each URL is fetched once. Playing a clip stops the one before it.
 */
export class ClipPlayer {
  private cache = new Map<string, Promise<Clip | null>>()
  private current: AudioBufferSourceNode | null = null
  private ctx: () => AudioCtx | null
  private fetcher: Fetch
  private volume = 1
  /** Grows with every play or stop, so a clip that loads late does not start over a newer one. */
  private turn = 0

  constructor(ctx: () => AudioCtx | null, fetcher: Fetch = (url) => fetch(url)) {
    this.ctx = ctx
    this.fetcher = fetcher
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol))
  }

  load(url: string): Promise<Clip | null> {
    const hit = this.cache.get(url)
    if (hit) return hit
    const p = (async () => {
      const c = this.ctx()
      if (!c) return null
      const r = await this.fetcher(url)
      if (!r.ok) return null
      const buffer = await c.decodeAudioData(await r.arrayBuffer())
      return { buffer, ...trimSilence(buffer.getChannelData(0), buffer.sampleRate) }
    })().catch(() => null)
    this.cache.set(url, p)
    return p
  }

  /** Resolves true when the clip has finished, false if it could not be played. */
  async play(url: string): Promise<boolean> {
    this.stop()
    const my = this.turn
    const clip = await this.load(url)
    const c = this.ctx()
    if (!clip || !c) return false
    if (my !== this.turn) return true
    return new Promise((resolve) => {
      const src = c.createBufferSource()
      src.buffer = clip.buffer
      if (this.volume < 0.999) {
        const gain = c.createGain()
        gain.gain.value = this.volume
        src.connect(gain).connect(c.destination)
      } else {
        src.connect(c.destination)
      }
      let done = false
      const finish = () => {
        if (!done) {
          done = true
          resolve(true)
        }
      }
      src.onended = finish
      // onended can be skipped when the tab is hidden; don't leave the game waiting.
      setTimeout(finish, clip.dur * 1000 + 400)
      src.start(0, clip.start, clip.dur)
      this.current = src
    })
  }

  stop(): void {
    this.turn++
    try {
      this.current?.stop()
    } catch {
      // Already stopped.
    }
    this.current = null
  }
}
