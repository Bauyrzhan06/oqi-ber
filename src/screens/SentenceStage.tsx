import { memo, useEffect, useMemo, useRef } from 'react'
import { useGame, type StageControls } from '../app/game'
import { playSfx } from '../audio/sfx'
import { plainSentence, words, type Word } from '../content'
import { DRAG_THRESHOLD, MAGNET } from '../game/layout'
import { glance } from '../game/look'
import { overBlank, sentencePuzzle, splitSentence, splitTail, tokenRanges } from '../game/sentence'
import {
  SPRINGS,
  advance,
  aim,
  bodyTransform,
  createBody,
  jump,
  settle,
  type Body,
  type Spring,
} from '../game/spring'
import { wait } from '../lib/random'
import type { Difficulty } from '../lib/storage'
import { confetti, dust, flash, reducedMotion } from '../ui/effects'
import { Eyes } from '../ui/Eyes'
import { turnEyes } from '../ui/turnEyes'
import { readAlong } from '../ui/karaoke'
import { FrameLoop } from '../ui/loop'
import { WordPicture } from '../ui/pictures'

interface BlankEl {
  text: string
  el: HTMLElement
  filled: boolean
  rect: DOMRect
}
interface WordTile {
  text: string
  el: HTMLButtonElement
  /** Offset from the tile's own spot under the sentence. */
  body: Body
  used: boolean
  misses: number
}
interface Drag {
  t: WordTile
  id: number
  sx: number
  sy: number
  lx: number
  /** Where the finger holds the tile, as an offset like body.x/y. */
  x: number
  y: number
  ox: number
  oy: number
  /** Centre of the tile's own spot on the screen. */
  cx: number
  cy: number
  /** Where the other tiles sit, so they can watch without measuring the page on every move. */
  spots: Map<WordTile, { cx: number; cy: number }>
  moved: boolean
  hot: BlankEl | null
}

/**
 * Step 2: a sentence with one or two words missing. The child drags the word tiles into it (or taps
 * them); each says itself when touched. Then the sentence is read with every word lighting up.
 */
export const SentenceStage = memo(function SentenceStage({
  word,
  difficulty,
  controls,
  onMistake,
  onSolved,
}: {
  word: Word
  difficulty: Difficulty
  controls: StageControls
  onMistake: () => void
  /** The sentence is filled and read: the word counts as done. */
  onSolved: () => void
}) {
  const { speaker, fxLayer } = useGame()
  const stageRef = useRef<HTMLDivElement>(null)
  const { tokens } = useMemo(() => splitSentence(word.sentence), [word])
  const puzzle = useMemo(() => sentencePuzzle(word, words, difficulty), [word, difficulty])

  useEffect(() => {
    const stage = stageRef.current!
    const blanks: BlankEl[] = [...stage.querySelectorAll<HTMLElement>('.blank')].map((el) => ({
      text: el.dataset.w!,
      el,
      filled: false,
      rect: el.getBoundingClientRect(),
    }))
    const tiles: WordTile[] = [...stage.querySelectorAll<HTMLButtonElement>('.word-tile')].map((el) => ({
      text: el.dataset.w!,
      el,
      body: createBody(),
      used: false,
      misses: 0,
    }))
    const spoken = plainSentence(word)
    const ranges = tokenRanges(tokens, spoken)
    const calm = reducedMotion()
    let alive = true
    let drag: Drag | null = null
    let reading = { stop: () => {} }
    const timers = new Set<number>()
    const later = (ms: number, f: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id)
        if (alive) f()
      }, ms)
      timers.add(id)
    }

    const loop = new FrameLoop((dt) => {
      let moving = false
      for (const t of tiles) {
        if (calm) jump(t.body)
        else advance(t.body, dt)
        if (!settle(t.body)) moving = true
        t.el.style.transform = bodyTransform(t.body)
      }
      return moving || drag !== null
    })
    function send(t: WordTile, x: number, y: number, spring: Spring) {
      aim(t.body, x, y, spring)
      loop.wake()
    }
    const say = (text: string) => void speaker.speak(splitTail(text)[0], { rate: 0.8 })
    const solved = () => blanks.every((b) => b.filled)

    /** Centre of the tile's own spot, wherever its spring has taken it (scale and tilt keep the centre). */
    function spot(t: WordTile) {
      const r = t.el.getBoundingClientRect()
      return { cx: r.left + r.width / 2 - t.body.x, cy: r.top + r.height / 2 - t.body.y }
    }
    function read() {
      reading.stop()
      const r = readAlong(speaker, spoken, ranges, [...stage.querySelectorAll('.tok,.blank')])
      reading = r
      return r.done
    }

    async function finish() {
      controls.look(null)
      await wait(420)
      if (!alive) return
      controls.bota('listening')
      await read()
      if (!alive) return
      playSfx('win')
      confetti(fxLayer(), stage.querySelector('.sentence'))
      onSolved()
    }
    function fill(t: WordTile, b: BlankEl, at: { cx: number; cy: number }) {
      b.filled = true
      t.used = true
      t.misses = 0
      const r = b.el.getBoundingClientRect()
      send(t, r.left + r.width / 2 - at.cx, r.top + r.height / 2 - at.cy, SPRINGS.land)
      playSfx('snap', blanks.filter((x) => x.filled).length * 2)
      flash(t.el, 'joy', 1200, ['wow'])
      t.el.disabled = true
      // The tile rests on the blank for a moment, laughing, then only the word stays.
      later(calm ? 0 : 640, () => t.el.classList.add('used'))
      later(calm ? 0 : 230, () => {
        b.el.classList.remove('hint')
        b.el.classList.add('filled')
        const s = stage.getBoundingClientRect()
        const at = b.el.getBoundingClientRect()
        dust(stage, at.left - s.left + at.width / 2, at.top - s.top + at.height * 0.8)
        if (solved()) void finish()
      })
    }
    function miss(t: WordTile, count: boolean) {
      playSfx('boing')
      controls.bota('hmm')
      controls.say('Тағы көрейік!')
      flash(t.el, 'jelly', 600)
      flash(t.el, 'wow', 450, ['joy'])
      if (count) onMistake()
      if (++t.misses >= 2) blanks.find((b) => !b.filled && b.text === t.text)?.el.classList.add('hint')
    }
    /**
     * A tap is a try too. With shapes showing, the word goes to its shape; without them it goes to the
     * first empty place. A wrong tap is not counted: children tap words just to hear them.
     */
    function tap(t: WordTile) {
      const b = puzzle.silhouettes
        ? blanks.find((b) => !b.filled && b.text === t.text)
        : blanks.find((b) => !b.filled)
      if (!b) return
      if (b.text === t.text) fill(t, b, spot(t))
      else miss(t, false)
    }

    function target(d: Drag): { b: BlankEl; right: boolean } | null {
      const near = blanks.filter((b) => !b.filled && overBlank(d.cx + d.x, d.cy + d.y, b.rect))
      const b = near.find((b) => b.text === d.t.text) ?? near[0]
      return b ? { b, right: b.text === d.t.text } : null
    }
    const ahead = () => tiles.forEach((t) => turnEyes(t.el, { x: 0, y: 0 }))
    /** The held word looks at its shape, or where it is going when no shapes show; the others watch it. */
    function followFinger(d: Drag, e: PointerEvent) {
      for (const [t, at] of d.spots) {
        if (t !== d.t) {
          turnEyes(t.el, glance(e.clientX - at.cx, e.clientY - at.cy, 34))
          continue
        }
        const b = puzzle.silhouettes ? blanks.find((b) => !b.filled && b.text === t.text) : undefined
        const to = b
          ? glance(
              b.rect.left + b.rect.width / 2 - d.cx - t.body.x,
              b.rect.top + b.rect.height / 2 - d.cy - t.body.y,
              14,
            )
          : glance(t.body.vx, t.body.vy, 60)
        if (b || to.x || to.y) turnEyes(t.el, to)
      }
    }
    function onDown(e: PointerEvent) {
      if (drag) return // a second finger
      const el = e.target as Element
      const t = tiles.find((t) => t.el === el.closest('.word-tile'))
      if (!t) {
        const tok = el.closest<HTMLElement>('.tok,.blank')
        // A tapped blank only gives its word away once it is filled or its shape is showing.
        if (tok && (!tok.classList.contains('blank') || tok.matches('.filled,.ghost'))) {
          say(tok.dataset.w!)
          flash(tok, 'ping', 500)
        }
        return
      }
      if (t.used) return
      e.preventDefault()
      t.el.setPointerCapture(e.pointerId)
      say(t.text)
      playSfx('pick')
      flash(t.el, 'jelly', 600)
      for (const b of blanks) b.rect = b.el.getBoundingClientRect()
      drag = {
        t,
        id: e.pointerId,
        sx: e.clientX,
        sy: e.clientY,
        lx: e.clientX,
        x: t.body.x,
        y: t.body.y,
        ox: t.body.x,
        oy: t.body.y,
        ...spot(t),
        spots: new Map(tiles.map((o) => [o, spot(o)])),
        moved: false,
        hot: null,
      }
      t.el.classList.add('drag')
      t.body.ts = 1.1
      send(t, t.body.x, t.body.y, SPRINGS.hold)
      controls.look({ x: e.clientX, y: e.clientY })
    }
    function onMove(e: PointerEvent) {
      const d = drag
      if (!d || e.pointerId !== d.id) return
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > DRAG_THRESHOLD) d.moved = true
      d.x = d.ox + e.clientX - d.sx
      d.y = d.oy + e.clientY - d.sy
      d.t.body.vr = Math.max(-260, Math.min(260, d.t.body.vr + (e.clientX - d.lx) * 3))
      d.lx = e.clientX
      const to = target(d)
      const hot = to?.right ? to.b : null
      const pull = hot ? MAGNET : 0
      const bx = hot ? hot.rect.left + hot.rect.width / 2 - d.cx : 0
      const by = hot ? hot.rect.top + hot.rect.height / 2 - d.cy : 0
      send(d.t, d.x + (bx - d.x) * pull, d.y + (by - d.y) * pull, SPRINGS.hold)
      if (hot !== d.hot) {
        d.hot?.el.classList.remove('hot')
        hot?.el.classList.add('hot')
        d.hot = hot
      }
      followFinger(d, e)
      controls.look({ x: e.clientX, y: e.clientY })
    }
    function onUp(e: PointerEvent) {
      const d = drag
      if (!d || e.pointerId !== d.id) return
      drag = null
      d.hot?.el.classList.remove('hot')
      d.t.el.classList.remove('drag')
      d.t.body.ts = 1
      ahead()
      controls.look(null)
      const up = e.type === 'pointerup'
      const to = d.moved && up ? target(d) : null
      if (to?.right) return fill(d.t, to.b, d)
      send(d.t, 0, 0, SPRINGS.home)
      if (to) miss(d.t, true)
      else if (up && !d.moved) tap(d.t)
    }
    function onClick(e: MouseEvent) {
      if (e.detail !== 0) return // keyboard only; touches are handled in onUp
      const t = tiles.find((t) => t.el === (e.target as Element).closest('.word-tile'))
      if (!t || t.used) return
      say(t.text)
      tap(t)
    }
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement
      if (e.key === 'Enter' && el.classList.contains('tok')) say(el.dataset.w!)
    }

    stage.addEventListener('pointerdown', onDown)
    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('pointerup', onUp)
    stage.addEventListener('pointercancel', onUp)
    stage.addEventListener('click', onClick)
    stage.addEventListener('keydown', onKey)
    controls.onListen(() => (solved() ? void read() : say(word.word)))
    controls.say('Сөзді сөйлемге апар')
    void speaker.speak('Сөзді сөйлемге апар')
    speaker.preload([spoken, ...puzzle.tiles, ...tokens.map((t) => splitTail(t.text)[0])])

    return () => {
      alive = false
      loop.stop()
      reading.stop()
      timers.forEach(clearTimeout)
      controls.look(null)
      stage.removeEventListener('pointerdown', onDown)
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerup', onUp)
      stage.removeEventListener('pointercancel', onUp)
      stage.removeEventListener('click', onClick)
      stage.removeEventListener('keydown', onKey)
    }
    // One stage per word and level (keyed).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="stage" ref={stageRef}>
      <div className="sent-wrap">
        <div className="sent-pic px" aria-hidden="true">
          <WordPicture word={word} />
        </div>
        <p className="sentence px">
          {tokens.map((tk, i) => {
            const [text, punct] = splitTail(tk.text)
            const blank = puzzle.blanks.some((b) => b.token === i)
            const delay = { '--d': `${i * 0.12}s` } as React.CSSProperties
            return (
              <span key={i}>
                {i > 0 && ' '}
                <span
                  className={blank ? `blank ${puzzle.silhouettes ? 'ghost' : ''}` : 'tok'}
                  data-w={text}
                  style={delay}
                  tabIndex={blank ? undefined : 0}
                >
                  <span className="tw">{text}</span>
                </span>
                {punct}
                {tk.tail}
              </span>
            )
          })}
        </p>
        <div className="choices">
          {puzzle.tiles.map((text, k) => (
            <button
              key={k}
              className={`word-tile px w${k % 3}`}
              style={{ '--dl': `${k * 0.45}s` } as React.CSSProperties}
              data-w={text}
            >
              <span>{text}</span>
              <Eyes />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
})
