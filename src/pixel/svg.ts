import { LOGO, ORNAMENT, QANBAQ, QANBAQ_TWIGS, STAR, TITLE_FONT, type Grid } from './grids'

/**
 * SVG <rect>s for the '#' pixels of a grid, merging each horizontal run into one rect.
 * Height 1.02 hides hairline gaps between rows when the SVG is scaled.
 */
export function gridRects(rows: Grid, fill: string, ox = 0, oy = 0): string {
  let s = ''
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      if (row[x] === '#') {
        let e = x
        while (e < row.length && row[e] === '#') e++
        s += `<rect x="${x + ox}" y="${y + oy}" width="${e - x}" height="1.02" fill="${fill}"/>`
        x = e
      } else x++
    }
  })
  return s
}

export function svgDataUrl(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

/** For style.backgroundImage. */
export function cssUrl(svg: string): string {
  return `url("${svgDataUrl(svg)}")`
}

const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"'

/** The 40×40 logo: red notched square, ochre frame, cream қошқар мүйіз. */
export function logoSvg(): string {
  const N = 40
  const cut = (i: number, j: number, s: number) => Math.min(i, N - 1 - i) + Math.min(j, N - 1 - j) < s
  const bg: string[] = []
  const frame: string[] = []
  for (let j = 0; j < N; j++) {
    let b = ''
    let f = ''
    for (let i = 0; i < N; i++) {
      const c = cut(i, j, 3)
      b += c ? '.' : '#'
      f += !c && Math.min(i, j, N - 1 - i, N - 1 - j) === 2 && !cut(i, j, 6) ? '#' : '.'
    }
    bg.push(b)
    frame.push(f)
  }
  return (
    `<svg ${SVG_NS} viewBox="0 0 40 40" shape-rendering="crispEdges" role="img" aria-label="Оқи бер">` +
    gridRects(bg, 'var(--color-red)') +
    gridRects(frame, 'var(--color-ochre)') +
    gridRects(LOGO, 'var(--color-cream-hi)', 4, 4) +
    '</svg>'
  )
}

/** Faint ornament wallpaper for the page background (use at 120×72px). */
export function wallpaperSvg(): string {
  return (
    `<svg ${SVG_NS} opacity=".07" viewBox="0 0 40 24" shape-rendering="crispEdges">` +
    gridRects(ORNAMENT, '#5C2E12', 3, 3) +
    gridRects(ORNAMENT, '#5C2E12', 23, 15) +
    '</svg>'
  )
}

/** One repeat of the bright ornament band under the hero. */
export function ornamentBandSvg(fill = '#E9A23B', gap = 6): string {
  return (
    `<svg ${SVG_NS} viewBox="0 0 ${14 + gap} 8" shape-rendering="crispEdges">` +
    gridRects(ORNAMENT, fill, gap / 2, 0) +
    '</svg>'
  )
}

export const STAR_URL = svgDataUrl(
  `<svg ${SVG_NS} viewBox="0 0 11 7" shape-rendering="crispEdges">${gridRects(STAR, '#B9741C')}</svg>`,
)

export interface TitleLine {
  /** Letters from TITLE_FONT. */
  text: string
  /** Fill per letter index; defaults to cream. */
  colors?: Record<number, string>
}

/**
 * The «ОҚИ БЕР!» title as pixel art: cream letters, a brown outline and a brown drop shadow,
 * the same look as the old text-shadow title but with every Kazakh letter drawn in full.
 * Each letter pixel is 3×3 units, the outline 2 units and the shadow 4 units, like the old 3px/7px shadows.
 */
export function titleSvg(
  lines: TitleLine[],
  { fill = 'var(--color-cream-hi)', edge = 'var(--color-brown)' } = {},
): string {
  const S = 3
  const OUTLINE = 2
  const SHADOW = 4
  const GAP = 1
  const LINE_GAP = 1
  const pad = OUTLINE
  const letters: { x: number; y: number; colour: string }[] = []
  let y0 = 0
  let cols = 0
  for (const line of lines) {
    let x = 0
    let rows = 7
    ;[...line.text].forEach((ch, i) => {
      const g = TITLE_FONT[ch]
      if (!g) throw new Error(`No title glyph for ${ch}`)
      const colour = line.colors?.[i] ?? fill
      g.forEach((row, y) => {
        for (let gx = 0; gx < row.length; gx++)
          if (row[gx] === '#') letters.push({ x: x + gx, y: y0 + y, colour })
      })
      rows = Math.max(rows, g.length)
      x += g[0].length + GAP
    })
    cols = Math.max(cols, x - GAP)
    y0 += rows + LINE_GAP
  }
  const width = cols * S + 2 * pad
  const height = (y0 - LINE_GAP) * S + 2 * pad + SHADOW
  // Merge each row's neighbouring pixels of one colour into a run, so the SVG stays small.
  letters.sort((a, b) => a.y - b.y || a.x - b.x)
  const runs: { x: number; y: number; w: number; colour: string }[] = []
  for (const p of letters) {
    const last = runs.at(-1)
    if (last && last.y === p.y && last.colour === p.colour && last.x + last.w === p.x) last.w++
    else runs.push({ x: p.x, y: p.y, w: 1, colour: p.colour })
  }
  const box = (x: number, y: number, w: number, h: number, extra = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}"${extra}/>`
  // Outline: every run grown by OUTLINE units on all sides; the shadow is the outline moved down.
  const grown = (dy: number) =>
    runs
      .map((r) =>
        box(pad + r.x * S - OUTLINE, pad + r.y * S - OUTLINE + dy, r.w * S + 2 * OUTLINE, S + 2 * OUTLINE),
      )
      .join('')
  return (
    `<svg ${SVG_NS} viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges" aria-hidden="true">` +
    `<g fill="${edge}">${grown(SHADOW)}${grown(0)}</g>` +
    runs.map((r) => box(pad + r.x * S, pad + r.y * S, r.w * S, S + 0.05, ` fill="${r.colour}"`)).join('') +
    '</svg>'
  )
}

/** Қаңбақ, the tumbleweed that rolls across the steppe when the wind blows. */
export const QANBAQ_URL = svgDataUrl(
  `<svg ${SVG_NS} viewBox="0 0 12 12" shape-rendering="crispEdges">` +
    gridRects(QANBAQ, '#8C5A2B') +
    gridRects(QANBAQ_TWIGS, '#D6A955') +
    '</svg>',
)
