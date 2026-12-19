import { shuffle, type Rng } from '../lib/random'

export interface Point {
  x: number
  y: number
}
export interface Box extends Point {
  w: number
  h: number
}

export interface ScatterArea {
  /** Stage size in px. */
  width: number
  height: number
  /** Top and bottom edge of the row of slots; letters go above and below it. */
  slotsTop: number
  slotsBottom: number
  /** Size of the largest tile. */
  tileW: number
  tileH: number
  count: number
}

/**
 * Where the letters fly to when the word bursts apart: a jittered grid of cells above and
 * below the slots, shuffled. Falls back to random spots if the word has more letters than cells.
 */
export function scatter(a: ScatterArea, rng: Rng = Math.random): Point[] {
  const { width: W, height: H, slotsTop, slotsBottom, tileW, tileH, count } = a
  const pad = 12
  const cells: Point[] = []
  for (const [y0, y1] of [
    [pad, slotsTop - tileH - 14],
    [slotsBottom + 14, H - tileH - pad],
  ]) {
    if (y1 < y0) continue
    const bw = W - 2 * pad
    const bh = y1 - y0 + tileH
    const cols = Math.max(1, Math.floor(bw / (tileW + 14)))
    const rows = Math.max(1, Math.floor(bh / (tileH + 6)))
    const cw = bw / cols
    const rh = bh / rows
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const jx = Math.max(0, cw - tileW) * 0.35 * (rng() * 2 - 1)
        const jy = Math.max(0, rh - tileH) * 0.35 * (rng() * 2 - 1)
        cells.push({ x: pad + c * cw + (cw - tileW) / 2 + jx, y: y0 + r * rh + (rh - tileH) / 2 + jy })
      }
  }
  const out = shuffle(cells, rng)
  while (out.length < count)
    out.push({ x: pad + rng() * (W - tileW - 2 * pad), y: pad + rng() * (H - tileH - 2 * pad) })
  return out.slice(0, Math.max(count, 0)).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }))
}

/**
 * The empty slot closest to the dragged tile's centre, if it is near enough to snap:
 * within 0.6 × letter size or 0.9 × tile width, whichever is larger.
 */
export function nearestSlot<S extends Box & { filled: boolean }>(
  tile: Box,
  slots: readonly S[],
  letterSize: number,
): S | null {
  const cx = tile.x + tile.w / 2
  const cy = tile.y + tile.h / 2
  let best: S | null = null
  let bd = Math.max(letterSize * 0.6, tile.w * 0.9)
  for (const s of slots) {
    if (s.filled) continue
    const d = Math.hypot(s.x + s.w / 2 - cx, s.y + s.h / 2 - cy)
    if (d < bd) {
      bd = d
      best = s
    }
  }
  return best
}

/** Keeps a dragged tile inside the stage. */
export function clampToStage(
  p: Point,
  tile: { w: number; h: number },
  stage: { w: number; h: number },
): Point {
  return {
    x: Math.min(Math.max(p.x, 0), stage.w - tile.w),
    y: Math.min(Math.max(p.y, 0), stage.h - tile.h),
  }
}

/** A drag counts as a move (not a tap) after this many px. */
export const DRAG_THRESHOLD = 6

/** The letter swings like it hangs from the finger: tilt follows horizontal speed, max ±28°. */
export function swing(prevRot: number, dx: number): number {
  return Math.max(-28, Math.min(28, prevRot * 0.75 + dx * 1.6))
}

/** Letter size for the build stage: as big as fits, and the word must stay on one line. */
export function letterSize(stageH: number, rowWidthAt: (size: number) => number, stageW: number): number {
  let f = Math.round(Math.min(150, stageH / 4.2))
  const w = rowWidthAt(f)
  if (w > stageW - 28) f = Math.floor((f * (stageW - 28)) / w)
  return f
}
