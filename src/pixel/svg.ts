import { LOGO, ORNAMENT, STAR, type Grid } from './grids'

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
