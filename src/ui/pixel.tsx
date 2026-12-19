import { useEffect, useRef } from 'react'
import { drawBota } from '../pixel/bota'
import { drawScene, sceneSize } from '../pixel/scene'
import { logoSvg } from '../pixel/svg'
import { reducedMotion } from './effects'

/** The animated pixel steppe behind the hero and the play board. Clouds drift every 160 ms. */
export function SceneCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    let t = 0
    const draw = () => {
      const size = sceneSize(cv.clientWidth, cv.clientHeight)
      if (!size) return
      if (cv.width !== size.w || cv.height !== size.h) {
        cv.width = size.w
        cv.height = size.h
      }
      const g = cv.getContext('2d')
      if (g) drawScene(g, size.w, size.h, t)
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(cv)
    const timer = reducedMotion()
      ? undefined
      : window.setInterval(() => {
          t++
          draw()
        }, 160)
    return () => {
      ro.disconnect()
      clearInterval(timer)
    }
  }, [])
  return <canvas ref={ref} className="pixelated scene" aria-hidden="true" />
}

const LOGO_SVG = logoSvg()

export function Logo() {
  return <div className="logo" dangerouslySetInnerHTML={{ __html: LOGO_SVG }} />
}

export type BotaMood = 'happy' | 'hmm' | null

/** Бота, pixelated. `mood` plays the hop or the head tilt once each time `moodKey` changes. */
export function Bota({
  mood,
  moodKey,
  accessories = [],
}: {
  mood: BotaMood
  moodKey: number
  accessories?: readonly string[]
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const accKey = accessories.join(',')
  useEffect(() => {
    if (canvas.current) void drawBota(canvas.current, 52, accessories)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accKey])
  useEffect(() => {
    const el = box.current
    if (!el || !mood) return
    el.classList.remove('happy', 'hmm')
    void el.offsetWidth
    el.classList.add(mood)
    const t = setTimeout(() => el.classList.remove(mood), mood === 'happy' ? 1100 : 700)
    return () => clearTimeout(t)
  }, [mood, moodKey])
  return (
    <div className="bota" ref={box}>
      <canvas ref={canvas} className="pixelated" />
    </div>
  )
}

export function HomeIcon() {
  return (
    <svg viewBox="0 0 13 13" shapeRendering="crispEdges">
      <path
        fill="var(--brown)"
        d="M6 1h1v1h1v1h1v1h1v1h1v1h1v1h-1v5h-3v-3h-3v3h-3v-5h-1v-1h1v-1h1v-1h1v-1h1v-1h1z"
      />
      <path fill="var(--red)" d="M6 3h1v1h1v1h1v1h1v1H3V6h1V5h1V4h1z" />
    </svg>
  )
}

export function SpeakerIcon() {
  return (
    <svg viewBox="0 0 13 13" shapeRendering="crispEdges">
      <path fill="var(--brown)" d="M1 4h3v-1h1v-1h1v-1h1v11h-1v-1h-1v-1h-1v-1h-3z" />
      <path fill="var(--turq)" d="M9 4h1v5h-1zM11 2h1v9h-1z" />
    </svg>
  )
}
