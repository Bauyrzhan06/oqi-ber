import type { Rng } from '../lib/random'
import type { Body } from './spring'

/** How long Бота takes to gallop across the stage, with the steppe wind and a қаңбақ behind her. */
export const RUN_MS = 1000
/** From her first step until the letters have settled enough to play. */
export const INTRO_MS = 1300

/** Left edge of the running Бота (`w` wide) `ms` after she sets off, on a stage `width` wide. */
export function runnerAt(ms: number, width: number, w: number): number {
  return -w + (width + 1.3 * w) * (ms / RUN_MS)
}

/** When her chest reaches `x`: the moment the letter standing there is knocked off. */
export function runnerReaches(x: number, width: number, w: number): number {
  const ms = ((x + w - w * 0.8) / (width + 1.3 * w)) * RUN_MS
  return Math.round(Math.max(0, Math.min(RUN_MS, ms)))
}

/** The push a letter gets as she passes: forward, up, and spinning. */
export function knock(b: Body, rng: Rng = Math.random): void {
  b.vx = 500 + rng() * 420
  b.vy = -(380 + rng() * 420)
  b.vr = (rng() < 0.5 ? -1 : 1) * (380 + rng() * 420)
}
