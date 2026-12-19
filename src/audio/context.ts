/** The parts of Web Audio we use, so tests can pass a fake. */
export type AudioCtx = Pick<
  AudioContext,
  'state' | 'resume' | 'currentTime' | 'destination' | 'createOscillator' | 'createGain' | 'createBufferSource' | 'decodeAudioData' | 'sampleRate'
>

let shared: AudioContext | null = null

/**
 * One AudioContext for the whole app, created on first use and resumed if the browser suspended it.
 * Browsers only allow sound after a tap, so call this from a pointer handler first (see unlockAudio).
 */
export function audioContext(): AudioContext | null {
  try {
    if (!shared) {
      const Ctor =
        globalThis.AudioContext ??
        (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      shared = new Ctor()
    }
    if (shared.state === 'suspended') void shared.resume()
  } catch {
    return null
  }
  return shared
}
