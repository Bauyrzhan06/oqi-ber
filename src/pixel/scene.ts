import { CLOUD, SCENE_PALETTE, YURT, type Grid } from './grids'

/** Just the drawing calls the scene needs, so tests can record them. */
export interface PixelCanvas {
  fillStyle: string | CanvasGradient | CanvasPattern
  fillRect(x: number, y: number, w: number, h: number): void
}

/** The scene is always 72 pixels tall; its width follows the element's aspect ratio. */
export const SCENE_HEIGHT = 72

export function sceneSize(clientWidth: number, clientHeight: number): { w: number; h: number } | null {
  if (!clientWidth || !clientHeight) return null
  return { w: Math.max(40, Math.round((SCENE_HEIGHT * clientWidth) / clientHeight)), h: SCENE_HEIGHT }
}

const SKY = ['#5FB4C2', '#7DC4CD', '#A0D4D6', '#C6E6DC']
const CLOUDS = [
  { x: 10, y: 6, v: 0.25 },
  { x: 55, y: 13, v: 0.15 },
  { x: 95, y: 4, v: 0.2 },
]
/** [base height, amplitude, wavelength, phase, colour, dither colour] for each hill layer, back to front. */
const HILLS: [number, number, number, number, string, string][] = [
  [0.6, 3, 9, 0, '#E2B867', '#D6A955'],
  [0.72, 2.5, 7, 1, '#C08A43', '#AE7A37'],
  [0.86, 2, 5, 2, '#8C5A2B', '#7A4D24'],
]

export function drawSprite(
  g: PixelCanvas,
  rows: Grid,
  ox: number,
  oy: number,
  palette: Readonly<Record<string, string>> = SCENE_PALETTE,
): void {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x]
      if (c !== '.') {
        g.fillStyle = palette[c]
        g.fillRect(ox + x, oy + y, 1, 1)
      }
    }
  })
}

/** The «Алтын үй» reward: the same киіз үй, in gold. */
const GOLD_PALETTE = { ...SCENE_PALETTE, w: '#F6CF5B', r: '#C9831F', o: '#FFF3DA' }

/**
 * Pixel steppe: banded sky, sun with a dithered halo, drifting clouds, Алатау peaks,
 * three golden hill layers and a киіз үй. `t` is the animation tick (clouds move with it).
 */
export function drawScene(g: PixelCanvas, W: number, H: number, t: number, goldYurt = false): void {
  const bh = Math.ceil((H * 0.6) / SKY.length)
  SKY.forEach((c, i) => {
    g.fillStyle = c
    g.fillRect(0, i * bh, W, bh + 1)
  })
  for (let i = 1; i < SKY.length; i++) {
    g.fillStyle = SKY[i]
    for (let x = i % 2; x < W; x += 2) g.fillRect(x, i * bh - 1, 1, 1)
  }
  g.fillStyle = SKY[3]
  g.fillRect(0, bh * 4, W, H)

  const sx = 9
  const sy = 9
  for (let y = -9; y <= 9; y++)
    for (let x = -9; x <= 9; x++) {
      const d = Math.hypot(x, y)
      if (d <= 5.6) {
        g.fillStyle = '#F4B23E'
        g.fillRect(sx + x, sy + y, 1, 1)
      } else if (d <= 8 && (x + y) % 2 === 0) {
        g.fillStyle = '#F8D78A'
        g.fillRect(sx + x, sy + y, 1, 1)
      }
    }

  for (const c of CLOUDS) drawSprite(g, CLOUD, Math.round(((c.x + t * c.v) % (W + 24)) - 12), c.y)

  const tri = (u: number) => Math.abs((u - Math.floor(u)) * 2 - 1)
  for (let x = 0; x < W; x++) {
    const tm = tri((x + 5) / 26)
    const m = Math.round(H * 0.3 + H * 0.17 * tm + (x % 3 === 0 ? 1 : 0))
    for (let y = m; y < H; y++) {
      g.fillStyle =
        y < m + 3 && tm < 0.3 ? '#FFF3DA' : y < m + 3 && tm < 0.4 && (x + y) % 2 ? '#E2EEF0' : '#7E9DAF'
      g.fillRect(x, y, 1, 1)
    }
  }

  const hill = (x: number, base: number, a: number, f: number, p: number) =>
    Math.round(H * base + a * Math.sin(x / f + p))
  HILLS.forEach(([b, a, f, p, c1, c2], li) => {
    for (let x = 0; x < W; x++) {
      const top = hill(x, b, a, f, p)
      for (let y = top; y < H; y++) {
        g.fillStyle = (x * 3 + y * 5) % 11 === 0 ? c2 : c1
        g.fillRect(x, y, 1, 1)
      }
    }
    if (li === 1) {
      const yx = Math.round(W * 0.74)
      drawSprite(g, YURT, yx - 5, hill(yx, b, a, f, p) - 7, goldYurt ? GOLD_PALETTE : SCENE_PALETTE)
    }
  })
}
