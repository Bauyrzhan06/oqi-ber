import type { PropKind } from '../game/story'
import { drawSprite, type PixelCanvas } from './scene'
import type { Grid } from './grids'

const COLORS: Readonly<Record<string, string>> = {
  r: '#D63A2A',
  p: '#F58A7A',
  k: '#3B1D0E',
  y: '#F6CF3B',
  o: '#E9A23B',
  w: '#FFFFFF',
  b: '#5AB4E0',
  d: '#C9A46A',
  c: '#FFF3DA',
}

/** Small pixel things of the story scenes; letters are keys of COLORS. */
const GRIDS: Readonly<Record<Exclude<PropKind, 'item'>, Grid>> = {
  heart: ['.rr.rr.', 'rprrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  note: ['..kkkk', '..k..k', '..k..k', '.kk.kk', 'kkkkkk', '.k..k.'],
  star: ['..y..', '.yyy.', 'yywyy', '.yyy.', '..y..'],
  drop: ['.b.', 'bbb', 'bwb', 'bbb'],
  snow: ['.w.', 'www', '.w.'],
  puff: ['.www.', 'wwwww', 'wwwww', '.www.'],
  dust: ['.dd.', 'dddd', '.dd.'],
  streak: ['wwwwwwww'],
  wow: [
    '..kkkkkkk..',
    '.kccccccck.',
    'kcccrrcccck',
    'kcccrrcccck',
    'kcccrrcccck',
    'kccccccccck',
    'kcccrrcccck',
    '.kccccccck.',
    '..kkckkkk..',
    '...kck.....',
    '...kk......',
  ],
}

/** Draws a prop with its middle at (x, y). */
export function drawProp(g: PixelCanvas, kind: Exclude<PropKind, 'item'>, x: number, y: number): void {
  const grid = GRIDS[kind]
  drawSprite(g, grid, Math.round(x - grid[0].length / 2), Math.round(y - grid.length / 2), COLORS)
}
