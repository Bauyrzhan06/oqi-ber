import { RUN_MS, runnerAt } from '../game/wind'
import { CALM, botaFrame, type BotaPose } from '../pixel/bota'
import { reducedMotion } from './effects'

const PIXELS = 64
const GALLOP: BotaPose = { ...CALM, eyes: 'laugh', mouth: 'open', ear: true }
const STRIDE_MS = 85

/** The two pictures of galloping Бота in what she is wearing; ask early so the run starts on time. */
export function gallopFrames(accessories: readonly string[]): Promise<(HTMLCanvasElement | null)[]> {
  return Promise.all((['a', 'b'] as const).map((gait) => botaFrame(PIXELS, accessories, { ...GALLOP, gait })))
}

/** How wide the running Бота is on a stage of this width. */
export function runnerWidth(stageW: number): number {
  return Math.round(Math.max(110, Math.min(200, stageW * 0.4)))
}

/** Бота gallops across the stage with her feet at `ground`, raising dust. Returns a function that ends it. */
export function botaRun(
  stage: HTMLElement,
  frames: readonly (HTMLCanvasElement | null)[],
  ground: number,
): () => void {
  const [a, b] = frames
  if (reducedMotion() || !a || !b) return () => {}
  const W = stage.clientWidth
  const w = runnerWidth(W)
  const h = Math.round((w * a.height) / a.width)
  const box = document.createElement('div')
  box.className = 'runner'
  box.setAttribute('aria-hidden', 'true')
  box.style.cssText = `width:${w}px;height:${h}px;top:${Math.round(ground - h)}px`
  const cv = document.createElement('canvas')
  cv.className = 'pixelated'
  cv.width = a.width
  cv.height = a.height
  box.appendChild(cv)
  stage.appendChild(box)
  const move = box.animate(
    [
      { transform: `translateX(${runnerAt(0, W, w)}px)` },
      { transform: `translateX(${runnerAt(RUN_MS, W, w)}px)` },
    ],
    { duration: RUN_MS, fill: 'forwards' },
  )

  const g = cv.getContext('2d')
  const began = performance.now()
  let n = 0
  const stride = () => {
    const frame = n % 2 ? b : a
    g?.clearRect(0, 0, cv.width, cv.height)
    g?.drawImage(frame, 0, 0)
    cv.style.transform = n % 2 ? 'translateY(-7%)' : ''
    const puff = document.createElement('i')
    puff.className = 'puff'
    puff.style.left = runnerAt(performance.now() - began, W, w) + w * 0.25 + 'px'
    puff.style.top = ground - 6 - (n % 3) * 5 + 'px'
    stage.appendChild(puff)
    setTimeout(() => puff.remove(), 520)
    n++
  }
  stride()
  const strides = window.setInterval(stride, STRIDE_MS)
  const stop = () => {
    clearInterval(strides)
    clearTimeout(end)
    move.cancel()
    box.remove()
  }
  const end = window.setTimeout(stop, RUN_MS)
  return stop
}
