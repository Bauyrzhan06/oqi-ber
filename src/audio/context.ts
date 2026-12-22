/** The parts of Web Audio we use, so tests can pass a fake. */
export type AudioCtx = Pick<
  AudioContext,
  'state' | 'resume' | 'currentTime' | 'destination' | 'createOscillator' | 'createGain' | 'createBufferSource' | 'createBuffer' | 'createBiquadFilter' | 'decodeAudioData' | 'sampleRate'
>

let shared: AudioContext | null = null

/**
 * One AudioContext for the whole app, created on first use and resumed if the browser suspended it.
 * Browsers only allow sound after a tap, so App calls this on the first touches (see App.tsx).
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
    // Phones also use 'interrupted' (a call, a locked screen), which resumes the same way.
    if (shared.state !== 'running' && shared.state !== 'closed') void shared.resume().catch(() => {})
  } catch {
    return null
  }
  return shared
}
