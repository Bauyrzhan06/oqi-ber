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

/** Free space between the stage edge and the letters, and between letters and the word. */
const EDGE = 8
const ROOM = 10
/** Empty places on the harder levels have a dashed frame, which makes every letter box this much taller. */
const FRAME = 6
/** Eyes of the tallest letters (й, б) stick out this much above their box, in letter sizes. */
const EYES = 0.14

/**
 * Where the letters settle after the wind: a jittered grid of cells above and below the word,
 * shuffled. When there are many letters the cells move closer together, down to touching,
 * before anything has to go to a random spot.
 */
export function scatter(a: ScatterArea, rng: Rng = Math.random): Point[] {
  let cells: Point[] = []
  for (const gap of [14, 6, 0]) {
    cells = gridCells(a, gap, rng)
    if (cells.length >= a.count) break
  }
  const out = shuffle(cells, rng)
  while (out.length < a.count)
    out.push({
      x: EDGE + rng() * Math.max(0, a.width - a.tileW - 2 * EDGE),
      y: EDGE + rng() * Math.max(0, a.height - a.tileH - 2 * EDGE),
    })
  return out.slice(0, Math.max(a.count, 0)).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }))
}

function gridCells(a: ScatterArea, gap: number, rng: Rng): Point[] {
  const { width: W, height: H, slotsTop, slotsBottom, tileW, tileH } = a
  const cells: Point[] = []
  for (const [y0, y1] of [
    [EDGE + (tileH / LETTER_LINE) * EYES, slotsTop - tileH - ROOM],
    [slotsBottom + ROOM, H - tileH - EDGE],
  ]) {
    if (y1 < y0) continue
    const bw = W - 2 * EDGE
    const bh = y1 - y0 + tileH
    const cols = Math.max(1, Math.floor(bw / (tileW + gap)))
    const rows = Math.max(1, Math.floor(bh / (tileH + gap / 2)))
    const cw = bw / cols
    const rh = bh / rows
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        // Never more than half the free space of the cell, so neighbours cannot touch.
        const jx = Math.max(0, cw - tileW) * 0.4 * (rng() * 2 - 1)
        const jy = Math.max(0, rh - tileH) * 0.4 * (rng() * 2 - 1)
        cells.push({ x: EDGE + c * cw + (cw - tileW) / 2 + jx, y: y0 + r * rh + (rh - tileH) / 2 + jy })
      }
  }
  return cells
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

/** How strongly the right place pulls a letter held near it: 0 none, 1 glued. */
export const MAGNET = 0.5

export interface DropTarget<S> {
  slot: S
  /** The letter belongs here. */
  right: boolean
}

/**
 * Where a letter held at `tile` would go: its own place first, from a little further away
 * (small fingers miss), otherwise whatever other empty place is near.
 */
export function dropTarget<S extends Box & { filled: boolean; ch: string }>(
  tile: Box,
  ch: string | null,
  slots: readonly S[],
  letterSize: number,
): DropTarget<S> | null {
  const own =
    ch === null
      ? null
      : nearestSlot(
          tile,
          slots.filter((s) => s.ch === ch),
          letterSize * 1.35,
        )
  if (own) return { slot: own, right: true }
  const other = nearestSlot(tile, slots, letterSize)
  return other && { slot: other, right: false }
}

/** Height of a letter's box compared to its font size (line-height in game.css). */
export const LETTER_LINE = 1.1

/**
 * Letter size for the build stage: as big as fits, but the word stays on one line and there is
 * room for a row of letters above it and another below, also on a phone held sideways.
 */
export function letterSize(stageH: number, rowWidthAt: (size: number) => number, stageW: number): number {
  // The word stands in the middle, so whatever the row above needs is taken from both halves.
  const threeRows = (stageH - 2 * (EDGE + ROOM) - 3 * FRAME - 4) / (3 * LETTER_LINE + 2 * EYES)
  let f = Math.floor(Math.min(150, stageH / 4.2, threeRows))
  const w = rowWidthAt(f)
  if (w > stageW - 28) f = Math.floor((f * (stageW - 28)) / w)
  return f
}
