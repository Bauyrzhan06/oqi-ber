import { audioContext, type AudioCtx } from './context'

export interface Note {
  /** Start and end frequency in Hz (an exponential sweep between them). */
  from: number
  to: number
  /** Seconds. */
  dur: number
  type?: OscillatorType
  vol?: number
  /** Seconds after the effect starts. */
  delay?: number
}

/** Chiptune sound effects, the same notes as the original game. */
export const SFX = {
  pick: [{ from: 520, to: 780, dur: 0.07 }],
  pop: [{ from: 330, to: 990, dur: 0.1, vol: 0.05 }],
  snap: [
    { from: 660, to: 660, dur: 0.05 },
    { from: 990, to: 990, dur: 0.07, vol: 0.06, delay: 0.05 },
  ],
  nope: [{ from: 220, to: 140, dur: 0.22, vol: 0.05 }],
  win: [523, 659, 784, 1047, 784, 1047].map((f, i) => ({ from: f, to: f, dur: 0.11, vol: 0.055, delay: i * 0.08 })),
} satisfies Record<string, Note[]>

export type SfxName = keyof typeof SFX

export function playTone(ctx: AudioCtx, note: Note): void {
  const { from, to, dur, type = 'square', vol = 0.06, delay = 0 } = note
  const t = ctx.currentTime + delay
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(from, t)
  o.frequency.exponentialRampToValueAtTime(to, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

export function playSfx(name: SfxName, ctx: AudioCtx | null = audioContext()): void {
  if (!ctx) return
  for (const note of SFX[name]) playTone(ctx, note)
}
