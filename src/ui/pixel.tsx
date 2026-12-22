import { useEffect, useRef } from 'react'
import { drawScene, sceneSize } from '../pixel/scene'
import { logoSvg, titleSvg } from '../pixel/svg'
import { reducedMotion } from './effects'

/** The animated pixel steppe behind the hero and the play board. Clouds drift every 160 ms. */
export function SceneCanvas({ goldYurt = false }: { goldYurt?: boolean }) {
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
      if (g) drawScene(g, size.w, size.h, t, goldYurt)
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
  }, [goldYurt])
  return <canvas ref={ref} className="pixelated scene" aria-hidden="true" />
}

const LOGO_SVG = logoSvg()

export function Logo() {
  return <div className="logo" dangerouslySetInnerHTML={{ __html: LOGO_SVG }} />
}

const TITLE_SVG = titleSvg([{ text: 'ОҚИ' }, { text: 'БЕР!', colors: { 3: 'var(--color-ochre)' } }])

/** The game's name in pixel letters, with every Kazakh letter drawn in full. */
export function Title() {
  return <h1 aria-label="Оқи бер!" dangerouslySetInnerHTML={{ __html: TITLE_SVG }} />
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
