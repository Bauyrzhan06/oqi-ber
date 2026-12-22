import { useEffect, useRef } from 'react'
import { playSfx } from '../audio/sfx'
import { glance } from '../game/look'
import { CALM, botaFrame, type BotaPose } from '../pixel/bota'
import { reducedMotion } from './effects'

export type BotaMood = 'happy' | 'hmm' | 'excited' | 'listening' | 'cheering' | null

type Mood = Exclude<BotaMood, null>

/** Face and length of each mood; the matching movement is `.bota.<mood>` in game.css. */
const MOODS: Record<Mood, { ms: number; pose: Partial<BotaPose> }> = {
  happy: { ms: 1100, pose: { eyes: 'laugh', mouth: 'open' } },
  cheering: { ms: 1800, pose: { eyes: 'laugh', mouth: 'open', ear: true } },
  excited: { ms: 1100, pose: { mouth: 'open', ear: true } },
  listening: { ms: 1400, pose: { mouth: 'calm', ear: true } },
  hmm: { ms: 900, pose: { mouth: 'calm', lookY: 1 } },
}
const WIDTH = 64

/** Lets the stages point Бота's eyes without re-rendering React while a child drags. */
export interface BotaHandle {
  look: (at: { x: number; y: number } | null) => void
  /** While she runs across the stage she is not in her corner. */
  away: (on: boolean) => void
}

/**
 * Бота, pixelated and alive: blinks, twitches an ear, watches the letter being dragged,
 * shows a mood each time `moodKey` changes, and hops with a giggle when tapped.
 */
export function Bota({
  mood = null,
  moodKey = 0,
  accessories = [],
  handleRef,
}: {
  mood?: BotaMood
  moodKey?: number
  accessories?: readonly string[]
  handleRef?: React.RefObject<BotaHandle | null>
}) {
  const box = useRef<HTMLButtonElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const show = useRef<(m: Mood) => void>(() => {})
  const worn = accessories.join(',')

  useEffect(() => {
    const el = box.current!
    const cv = canvas.current!
    const wearing = worn ? worn.split(',') : []
    const timers = new Set<number>()
    const later = (ms: number, f: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id)
        f()
      }, ms)
      timers.add(id)
    }
    let alive = true
    let blink = false
    let ear = false
    let now: Mood | null = null
    let moodTurn = 0
    let eyes: Pick<BotaPose, 'lookX' | 'lookY'> = { lookX: 0, lookY: 0 }
    let drawn = 0

    async function paint() {
      const my = ++drawn
      const pose: BotaPose = { ...CALM, ...eyes, ...(now ? MOODS[now].pose : {}) }
      if (ear) pose.ear = !pose.ear
      if (blink && pose.eyes === 'open') pose.eyes = 'closed'
      const frame = await botaFrame(WIDTH, wearing, pose)
      if (!alive || my !== drawn || !frame) return
      if (cv.width !== frame.width) {
        cv.width = frame.width
        cv.height = frame.height
      }
      const g = cv.getContext('2d')
      g?.clearRect(0, 0, cv.width, cv.height)
      g?.drawImage(frame, 0, 0)
    }
    function idle() {
      later(2400 + Math.random() * 2600, () => {
        if (Math.random() < 0.3) ear = true
        else blink = true
        void paint()
        later(140, () => {
          blink = ear = false
          void paint()
          idle()
        })
      })
    }
    show.current = (m) => {
      const my = ++moodTurn
      now = m
      el.classList.remove(...Object.keys(MOODS))
      void el.offsetWidth
      el.classList.add(m)
      void paint()
      later(MOODS[m].ms, () => {
        if (my !== moodTurn) return
        now = null
        el.classList.remove(m)
        void paint()
      })
    }
    if (handleRef)
      handleRef.current = {
        away: (on) => el.classList.toggle('away', on),
        look(at) {
          let next: typeof eyes = { lookX: 0, lookY: 0 }
          if (at) {
            const r = el.getBoundingClientRect()
            const to = glance(at.x - (r.left + r.width * 0.8), at.y - (r.top + r.height * 0.25), 30)
            next = { lookX: to.x, lookY: to.y }
          }
          if (next.lookX === eyes.lookX && next.lookY === eyes.lookY) return
          eyes = next
          void paint()
        },
      }
    void paint()
    if (!reducedMotion()) idle()
    return () => {
      alive = false
      timers.forEach(clearTimeout)
      if (handleRef) handleRef.current = null
    }
  }, [worn, handleRef])

  useEffect(() => {
    if (mood) show.current(mood)
  }, [mood, moodKey])

  return (
    <button
      type="button"
      className="bota"
      ref={box}
      aria-label="Бота"
      onClick={() => {
        playSfx('giggle')
        show.current('happy')
      }}
    >
      <canvas ref={canvas} className="pixelated" />
    </button>
  )
}
