/** Eyes point one of nine ways: -1 left/up, 0 ahead, 1 right/down. Few steps keep them pixel-sharp. */
export type Glance = -1 | 0 | 1

export interface Look {
  x: Glance
  y: Glance
}

const step = (v: number, dead: number): Glance => (v > dead ? 1 : v < -dead ? -1 : 0)

/** Which way eyes turn to see something (dx, dy) away; closer than `dead` they look straight ahead. */
export function glance(dx: number, dy: number, dead: number): Look {
  return { x: step(dx, dead), y: step(dy, dead) }
}
