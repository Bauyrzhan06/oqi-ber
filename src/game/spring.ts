import type { Point } from './layout'

/**
 * A letter or word tile that moves on springs: it always pulls towards its target and
 * carries its own speed, so it can be thrown by the wind, swing under a finger and bounce home.
 */
export interface Body extends Point {
  vx: number
  vy: number
  /** Where the spring pulls it. */
  tx: number
  ty: number
  /** Tilt in degrees; its spring always pulls back to upright. */
  rot: number
  vr: number
  scale: number
  vs: number
  ts: number
  spring: Spring
}

export interface Spring {
  /** Stiffness: how hard it pulls. */
  k: number
  /** Damping: how fast the wobble dies. */
  d: number
}

export const SPRINGS = {
  /** Under a finger: quick, almost no wobble. */
  hold: { k: 520, d: 38 },
  /** Dropped into its place. */
  land: { k: 300, d: 21 },
  /** Bouncing home after a miss. */
  home: { k: 95, d: 11 },
  /** Carried by the wind, then settling. */
  drift: { k: 42, d: 8.5 },
} satisfies Record<string, Spring>

export function createBody(x = 0, y = 0): Body {
  return { x, y, vx: 0, vy: 0, tx: x, ty: y, rot: 0, vr: 0, scale: 1, vs: 0, ts: 1, spring: SPRINGS.home }
}

const STEP = 1 / 120
/** After a hidden tab or a slow frame the game must not jump through seconds of physics. */
const MAX_FRAME = 0.05

/** Moves a body forward by `dt` seconds, in small fixed steps so slow devices get the same motion. */
export function advance(b: Body, dt: number): void {
  let left = Math.min(dt, MAX_FRAME)
  while (left > 1e-6) {
    const h = Math.min(STEP, left)
    left -= h
    const { k, d } = b.spring
    b.vx += (k * (b.tx - b.x) - d * b.vx) * h
    b.vy += (k * (b.ty - b.y) - d * b.vy) * h
    b.vr += (-120 * b.rot - 9 * b.vr) * h
    b.vs += (320 * (b.ts - b.scale) - 18 * b.vs) * h
    b.x += b.vx * h
    b.y += b.vy * h
    b.rot += b.vr * h
    b.scale += b.vs * h
  }
}

/** Still enough to stop drawing; also puts it exactly on its target. */
export function settle(b: Body): boolean {
  const still =
    Math.abs(b.tx - b.x) < 0.3 &&
    Math.abs(b.ty - b.y) < 0.3 &&
    Math.hypot(b.vx, b.vy) < 6 &&
    Math.abs(b.rot) < 0.3 &&
    Math.abs(b.vr) < 4 &&
    Math.abs(b.ts - b.scale) < 0.004 &&
    Math.abs(b.vs) < 0.05
  if (still) jump(b)
  return still
}

/** Goes straight to the target with no motion (reduced motion, resizing). */
export function jump(b: Body): void {
  b.x = b.tx
  b.y = b.ty
  b.scale = b.ts
  b.vx = b.vy = b.rot = b.vr = b.vs = 0
}

export function aim(b: Body, x: number, y: number, spring: Spring): void {
  b.tx = x
  b.ty = y
  b.spring = spring
}

/** Stretches along fast movement and thins across it, up to 16%. */
export function stretch(b: Body): { sx: number; sy: number } {
  const x = Math.min(Math.abs(b.vx) / 2600, 1)
  const y = Math.min(Math.abs(b.vy) / 2600, 1)
  const s = (x - y) * 0.16
  return { sx: b.scale * (1 + s), sy: b.scale * (1 - s) }
}

export function bodyTransform(b: Body): string {
  const { sx, sy } = stretch(b)
  return `translate3d(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px,0) rotate(${b.rot.toFixed(1)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`
}
