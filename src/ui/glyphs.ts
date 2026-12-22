/** Line height of letter tiles, as in game.css. */
const LINE = 1.1
const PX = 200

type Metrics = Pick<
  TextMetrics,
  'fontBoundingBoxAscent' | 'fontBoundingBoxDescent' | 'actualBoundingBoxAscent'
>

/** From the top of a letter's line box to the top of its ink, in em. Negative if the ink sticks out. */
export function inkTop(m: Metrics, px: number, line = LINE): number {
  const { fontBoundingBoxAscent: a, fontBoundingBoxDescent: d } = m
  const baseline = (line * px - (a + d)) / 2 + a
  return (baseline - m.actualBoundingBoxAscent) / px
}

let pen: CanvasRenderingContext2D | null = null

/** Where the ink of this letter starts in the reading font, so eyes can sit above it and never on it. */
export function letterTop(ch: string): number {
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return 0
  pen.font = `900 ${PX}px Nunito, system-ui, sans-serif`
  return inkTop(pen.measureText(ch), PX)
}

/** Resolves when the reading font can be measured. */
export function readingFont(): Promise<unknown> {
  return document.fonts.load(`900 ${PX}px Nunito`, 'әй').catch(() => {})
}
