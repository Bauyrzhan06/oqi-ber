import type { Rng } from '../lib/random'
import type { Body } from './spring'

/** The gust that opens every word: it crosses the stage left to right and carries the letters off. */
export const GUST_MS = 750
/** From the first puff until the letters have settled enough to play. */
export const INTRO_MS = 1250

/** When the front of the gust reaches `x`, in ms after it starts at the left edge. */
export function gustReaches(x: number, width: number): number {
  return Math.round(Math.max(0, Math.min(1, x / Math.max(1, width))) * GUST_MS)
}

/** The push a letter gets when the gust reaches it: along the wind, up, and spinning. */
export function blow(b: Body, rng: Rng = Math.random): void {
  b.vx = 500 + rng() * 420
  b.vy = -(380 + rng() * 420)
  b.vr = (rng() < 0.5 ? -1 : 1) * (380 + rng() * 420)
}
