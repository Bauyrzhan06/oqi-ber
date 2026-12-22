import type { Look } from '../game/look'

/** Turns a tile's eyes, touching the page only when they really move. */
export function turnEyes(el: HTMLElement, look: Look): void {
  const key = `${look.x},${look.y}`
  if (el.dataset.look === key) return
  el.dataset.look = key
  el.style.setProperty('--ex', String(look.x))
  el.style.setProperty('--ey', String(look.y))
}
