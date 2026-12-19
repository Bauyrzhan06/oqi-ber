import { ClipPlayer, clipPath, type Clip, type Manifest } from './clips'
import { audioContext, type AudioCtx } from './context'
import { chooseVoice, forVoice, speechEstimateMs, type VoiceLike, type VoiceMode } from './voice'

export interface SpeakOptions {
  /** Speech-synthesis rate (recorded clips ignore it). */
  rate?: number
  /** Called for each word boundary when speech synthesis is used. */
  onBoundary?: (e: SpeechSynthesisEvent) => void
}

/** The parts of window.speechSynthesis we use. */
export type Synth = Pick<SpeechSynthesis, 'speak' | 'cancel' | 'getVoices'>

export interface SpeakerDeps {
  ctx?: () => AudioCtx | null
  synth?: Synth | null
  /** Builds an utterance; tests pass a fake. */
  utterance?: (text: string) => SpeechSynthesisUtterance
  fetch?: ConstructorParameters<typeof ClipPlayer>[1]
  /** Turns a manifest path ("audio/words/it.mp3") into a URL to fetch. */
  resolve?: (path: string) => string
}

/**
 * Says things out loud: a recorded clip from audio/manifest.json when there is one,
 * otherwise the device's speech synthesis, with a Russian voice as a last resort.
 * Same behaviour as speak() in the original game.
 */
export class Speaker {
  manifest: Manifest | null = null
  voice: SpeechSynthesisVoice | null = null
  mode: VoiceMode = 'none'

  private player: ClipPlayer
  private synth: Synth | null
  private makeUtterance: (text: string) => SpeechSynthesisUtterance
  private resolve: (path: string) => string
  private unlocked = false
  private volume = 1

  constructor(deps: SpeakerDeps = {}) {
    const ctx = deps.ctx ?? audioContext
    this.player = new ClipPlayer(ctx, deps.fetch)
    this.synth = deps.synth !== undefined ? deps.synth : 'speechSynthesis' in globalThis ? globalThis.speechSynthesis : null
    this.makeUtterance = deps.utterance ?? ((t) => new SpeechSynthesisUtterance(t))
    this.resolve = deps.resolve ?? ((p) => p)
  }

  get hasSpeechSynthesis(): boolean {
    return this.synth !== null
  }

  setManifest(manifest: Manifest | null): void {
    this.manifest = manifest
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol))
    this.player.setVolume(this.volume)
  }

  /** Picks the voice again, e.g. after `voiceschanged` or a parent's choice. */
  pickVoice(savedURI = ''): void {
    const voices = this.voices()
    const { voice, mode } = chooseVoice(voices, savedURI)
    this.voice = voice
    this.mode = mode
  }

  voices(): SpeechSynthesisVoice[] {
    try {
      return this.synth?.getVoices() ?? []
    } catch {
      return []
    }
  }

  clipUrl(text: string): string | undefined {
    const p = clipPath(this.manifest, text)
    return p && this.resolve(p)
  }

  /** Starts loading the clips for these texts so they play without a delay. */
  preload(texts: readonly string[]): void {
    for (const t of texts) {
      const url = this.clipUrl(t)
      if (url) void this.player.load(url)
    }
  }

  /** The recorded clip for a text, if there is one (used to time the sentence highlight). */
  async clip(text: string): Promise<Clip | null> {
    const url = this.clipUrl(text)
    return url ? this.player.load(url) : null
  }

  /** Resolves when done speaking (or when it is safe to carry on if nothing could be said). */
  async speak(text: string, opts: SpeakOptions = {}): Promise<void> {
    const url = this.clipUrl(text)
    if (url) {
      this.cancelSpeech()
      if (await this.player.play(url)) return
    }
    return this.tts(text, opts)
  }

  /** Speech synthesis only. Without a voice it just waits about as long as speaking would take. */
  tts(text: string, { rate = 0.85, onBoundary }: SpeakOptions = {}): Promise<void> {
    return new Promise((resolve) => {
      const est = speechEstimateMs(text, rate)
      if (!this.synth || !this.voice) {
        setTimeout(resolve, Math.min(est, 1400))
        return
      }
      this.cancelSpeech()
      const u = this.makeUtterance(forVoice(text, this.mode))
      u.voice = this.voice
      u.lang = this.voice.lang
      u.rate = rate
      u.pitch = 1.08
      u.volume = this.volume
      let done = false
      const finish = () => {
        if (done) return
        done = true
        clearTimeout(timer)
        resolve()
      }
      // Some engines never fire onend; don't let the game hang.
      const timer = setTimeout(finish, est * 2 + 900)
      u.onend = finish
      u.onerror = finish
      if (onBoundary) u.onboundary = onBoundary
      this.synth.speak(u)
    })
  }

  /** Stops whatever is being said. */
  stop(): void {
    this.player.stop()
    this.cancelSpeech()
  }

  /**
   * Call on the first tap: browsers only allow audio after a user gesture,
   * and iOS needs one silent utterance before speech synthesis works.
   */
  unlock(ctx: () => AudioCtx | null = audioContext): void {
    if (this.unlocked) return
    this.unlocked = true
    ctx()
    if (!this.synth) return
    try {
      const u = this.makeUtterance(' ')
      u.volume = 0
      this.synth.speak(u)
    } catch {
      // Ignore: speech just stays unavailable.
    }
  }

  private cancelSpeech(): void {
    try {
      this.synth?.cancel()
    } catch {
      // Ignore.
    }
  }
}

export type { Clip, Manifest, VoiceLike, VoiceMode }
