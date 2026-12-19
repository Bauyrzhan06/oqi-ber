import type { Fx } from '../content'
import { pixelEmoji } from '../pixel/emoji'

export const reducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Restarts a CSS animation class on an element (remove, reflow, add, remove after `ms`). */
export function flash(
  el: Element | null | undefined,
  cls: string,
  ms: number,
  exclusive: string[] = [],
): void {
  if (!el) return
  el.classList.remove(cls, ...exclusive)
  void (el as HTMLElement).offsetWidth
  el.classList.add(cls)
  const timers = ((el as HTMLElement & { _fx?: Record<string, number> })._fx ??= {})
  clearTimeout(timers[cls])
  timers[cls] = window.setTimeout(() => el.classList.remove(cls), ms)
}

const CONFETTI = ['#E9A23B', '#B5371F', '#1E8C93', '#FFF3DA', '#5C2E12']

/** Square pixel confetti bursting from the middle of `from`, drawn into the fixed fx layer. */
export function confetti(layer: HTMLElement | null, from: Element | null): void {
  if (reducedMotion() || !layer || !from) return
  const r = from.getBoundingClientRect()
  const cx = r.left + r.width / 2
  const cy = r.top + r.height / 2
  for (let i = 0; i < 32; i++) {
    const p = document.createElement('i')
    const a = Math.random() * Math.PI * 2
    const d = 70 + Math.random() * 140
    p.className = 'cf'
    p.style.cssText = `left:${cx}px;top:${cy}px;background:${CONFETTI[i % 5]};--dx:${Math.round((Math.cos(a) * d) / 5) * 5}px;--dy:${Math.round((Math.sin(a) * d - 40) / 5) * 5}px`
    layer.appendChild(p)
    setTimeout(() => p.remove(), 1300)
  }
}

const PARTICLES: Record<Fx, { ch: string; up: boolean; n: number }> = {
  stars: { ch: '✨', up: false, n: 10 },
  drops: { ch: '💧', up: false, n: 10 },
  snow: { ch: '❄️', up: false, n: 16 },
  steam: { ch: '☁️', up: true, n: 6 },
}

/** Snow, drops, stars falling over the stage, or steam rising from the picture. */
export function particles(
  kind: Fx | undefined,
  stage: HTMLElement | null,
  picture: HTMLElement | null,
): void {
  const f = kind && PARTICLES[kind]
  if (!f || reducedMotion() || !stage || !picture) return
  const W = stage.clientWidth
  const H = stage.clientHeight
  const src = pixelEmoji(f.ch, 10)
  for (let i = 0; i < f.n; i++) {
    const p = document.createElement('img')
    p.className = 'particle pixelated' + (f.up ? ' up' : '')
    p.src = src
    p.alt = ''
    const size = ((2 + Math.random() * 2) | 0) * 10
    if (f.up) {
      p.style.left = picture.offsetLeft - 20 + Math.random() * 40 + 'px'
      p.style.top = picture.offsetTop + picture.offsetHeight * 0.3 + 'px'
    } else {
      p.style.left = Math.random() * (W - 30) + 'px'
      p.style.top = '0px'
    }
    p.style.width = p.style.height = size + 'px'
    p.style.setProperty('--s', 1.6 + Math.random() * 1.6 + 's')
    p.style.setProperty('--h', H + 'px')
    p.style.animationDelay = Math.random() * 1.2 + 's'
    stage.appendChild(p)
    setTimeout(() => p.remove(), 4500)
  }
}
