import { audioContext, type AudioCtx } from './context'

export interface Note {
  /** Start and end frequency in Hz (a sweep between them). For noise, the filter's frequency. */
  from: number
  to: number
  /** Seconds. */
  dur: number
  type?: OscillatorType | 'noise'
  vol?: number
  /** Seconds after the effect starts. */
  delay?: number
  /** Seconds until full volume: short is a strike, long is a breath of wind. */
  attack?: number
}

/** Five-note scale from C5, the scale of many Kazakh küi melodies. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880]

/** Note `step` of the scale, climbing an octave every five steps. */
export function scaleNote(step: number): number {
  const s = Math.max(0, Math.floor(step))
  return SCALE[s % SCALE.length] * 2 ** Math.floor(s / SCALE.length)
}

/** A wooden bar: a round tone with a short bright knock on top. */
function marimba(f: number, delay = 0, vol = 0.14): Note[] {
  return [
    { type: 'sine', from: f, to: f, dur: 0.34, vol, delay },
    { type: 'sine', from: f * 4, to: f * 4, dur: 0.06, vol: vol * 0.25, delay },
  ]
}

/** A plucked dombyra string. */
function pluck(f: number, delay = 0, vol = 0.1): Note[] {
  return [
    { type: 'triangle', from: f * 1.01, to: f, dur: 0.28, vol, delay },
    { type: 'sine', from: f * 2, to: f * 2, dur: 0.12, vol: vol * 0.35, delay },
  ]
}

const wind = (dur: number, vol: number): Note => ({
  type: 'noise',
  from: 260,
  to: 900,
  dur,
  vol,
  attack: dur * 0.45,
})

export const SFX = {
  pick: () => pluck(392),
  tap: () => marimba(scaleNote(2), 0, 0.09),
  wind: () => [wind(1, 0.16)],
  /** Hooves on the steppe, coming and going. */
  stampede: () =>
    Array.from({ length: 10 }, (_, i): Note => ({
      type: 'sine',
      from: i % 2 ? 150 : 190,
      to: 70,
      dur: 0.08,
      vol: 0.06 + 0.09 * Math.sin(((i + 1) / 11) * Math.PI),
      delay: i * 0.095,
    })),
  pop: () => [{ type: 'sine', from: 300, to: 640, dur: 0.12, vol: 0.09 }],
  /** Each letter in place is one note higher, so a finished word is a little tune. */
  snap: (step = 0) => marimba(scaleNote(step)),
  boing: () => [
    { type: 'sine', from: 210, to: 330, dur: 0.12, vol: 0.12 },
    { type: 'sine', from: 330, to: 190, dur: 0.2, vol: 0.1, delay: 0.1 },
  ],
  giggle: () => [0, 2, 1, 3].flatMap((s, i) => marimba(scaleNote(s + 3), i * 0.07, 0.08)),
  win: () => [...[0, 2, 3, 5].flatMap((s, i) => pluck(scaleNote(s), i * 0.1)), ...marimba(scaleNote(5), 0.42)],
  jump: () => [{ type: 'sine', from: 240, to: 480, dur: 0.16, vol: 0.09 }],
  splash: () => [{ type: 'noise', from: 1400, to: 420, dur: 0.32, vol: 0.12 }],
  horn: () => [
    { type: 'triangle', from: 294, to: 294, dur: 0.24, vol: 0.11, attack: 0.03 },
    { type: 'triangle', from: 370, to: 370, dur: 0.24, vol: 0.08, attack: 0.03 },
  ],
  sparkle: () => [5, 7, 9].flatMap((s, i) => marimba(scaleNote(s), i * 0.09, 0.05)),
} satisfies Record<string, (step?: number) => Note[]>

export type SfxName = keyof typeof SFX

let sfxEnabled = true
let sfxVolume = 1

export function setSfxSettings(enabled: boolean, volume = 1): void {
  sfxEnabled = enabled
  sfxVolume = Math.max(0, Math.min(1, volume))
}

let noise: AudioBuffer | null = null
function noiseBuffer(ctx: AudioCtx): AudioBuffer {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise
  noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return noise
}

export function playTone(ctx: AudioCtx, note: Note, gainScale = 1): void {
  const { from, to, dur, type = 'sine', vol = 0.1, delay = 0, attack = 0.006 } = note
  const t = ctx.currentTime + delay
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * gainScale), t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  g.connect(ctx.destination)
  if (type === 'noise') {
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer(ctx)
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 0.8
    f.frequency.setValueAtTime(from, t)
    f.frequency.exponentialRampToValueAtTime(to, t + dur)
    src.connect(f).connect(g)
    src.start(t, 0, dur + 0.02)
    return
  }
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + dur)
  o.connect(g)
  o.start(t)
  o.stop(t + dur + 0.02)
}

export function playSfx(name: SfxName, step = 0, ctx: AudioCtx | null = audioContext()): void {
  if (!ctx || !sfxEnabled || sfxVolume <= 0) return
  const make: (step?: number) => Note[] = SFX[name]
  for (const note of make(step)) playTone(ctx, note, sfxVolume)
}
