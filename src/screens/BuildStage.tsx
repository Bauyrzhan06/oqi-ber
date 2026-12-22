import { memo, useEffect, useMemo, useRef } from 'react'
import { useGame, type StageControls } from '../app/game'
import { playSfx } from '../audio/sfx'
import { phrases, plainSentence, words, type Word } from '../content'
import { isVowel, lettersOf } from '../content/letters'
import { letterSyllableMap, splitSyllables } from '../content/syllables'
import { distractorLetters } from '../game/difficulty'
import { DRAG_THRESHOLD, MAGNET, clampToStage, dropTarget, letterSize, scatter } from '../game/layout'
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
import { INTRO_MS, knock, runnerReaches } from '../game/wind'
import { glance } from '../game/look'
import { pick, wait } from '../lib/random'
import type { Difficulty, ReadMode } from '../lib/storage'
import { confetti, dust, flash, particles, reducedMotion, windGust } from '../ui/effects'
import { Eyes } from '../ui/Eyes'
import { turnEyes } from '../ui/turnEyes'
import { letterTop, readingFont } from '../ui/glyphs'
import { FrameLoop } from '../ui/loop'
import { botaRun, gallopFrames, runnerWidth } from '../ui/run'
import { WordPicture } from '../ui/pictures'

interface Slot {
  ch: string
  el: HTMLSpanElement
  tile: Tile | null
  x: number
  y: number
  w: number
  h: number
  readonly filled: boolean
}
interface Tile {
  ch: string
  /** An extra letter that belongs to no slot (hard level). */
  extra: boolean
  el: HTMLButtonElement
  body: Body
  placed: Slot | null
  /** Free spot it flies back to. */
  hx: number
  hy: number
  w: number
  h: number
  /** Misses in a row; after two the right place lights up. */
  misses: number
}
interface Drag {
  t: Tile
  id: number
  /** Finger minus letter position when it was picked up. */
  gx: number
  gy: number
  sx: number
  sy: number
  lx: number
  /** Stage corner on the screen, to turn finger positions into stage positions. */
  left: number
  top: number
  /** Where the finger holds the letter; the letter itself follows on a spring. */
  x: number
  y: number
  moved: boolean
  hot: Slot | null
}

const HINT_AFTER_MS = 9000
/** Pause between repeats of a letter's sound while it is held. */
const CHANT_PAUSE_MS = 950
const ALL_LETTERS = [...new Set(words.flatMap((w) => lettersOf(w.word)))]

/**
 * Step 1: the word appears whole and is read aloud, Бота gallops through and knocks its letters off, and the
 * child brings each one back. Letters move on springs (game/spring.ts) and say their sound while held.
 * Three levels: grey letters to follow, empty places, empty places plus two extra letters.
 */
export const BuildStage = memo(function BuildStage({
  word,
  difficulty,
  readMode,
  accessories,
  controls,
  onMistake,
  onDone,
}: {
  word: Word
  difficulty: Difficulty
  readMode: ReadMode
  /** What Бота wears when she runs in. */
  accessories: readonly string[]
  controls: StageControls
  onMistake: () => void
  /** Called once the word is built and praised: show the button to the sentence. */
  onDone: () => void
}) {
  const { speaker, fxLayer } = useGame()
  const stageRef = useRef<HTMLDivElement>(null)
  const chars = [...word.word]
  const letters = lettersOf(word.word)
  const syllables = useMemo(() => splitSyllables(word.word, word.syllables), [word])
  const sylMap = useMemo(() => letterSyllableMap(word.word, word.syllables), [word])
  const distractors = useMemo(
    () => (difficulty === 'hard' ? distractorLetters(word.word, ALL_LETTERS, 2) : []),
    [difficulty, word.word],
  )
  const tileSpecs = useMemo(
    () => [...letters.map((ch) => ({ ch, extra: false })), ...distractors.map((ch) => ({ ch, extra: true }))],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [word.id, difficulty],
  )

  useEffect(() => {
    const stage = stageRef.current!
    const slotsBox = stage.querySelector<HTMLDivElement>('.slots')!
    const reveal = stage.querySelector<HTMLDivElement>('.reveal')!
    const slots: Slot[] = [...stage.querySelectorAll<HTMLSpanElement>('.slot')].map((el) => ({
      ch: el.dataset.ch!,
      el,
      tile: null,
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      get filled() {
        return this.tile !== null
      },
    }))
    const tiles: Tile[] = [...stage.querySelectorAll<HTMLButtonElement>('.tile')].map((el) => ({
      ch: el.dataset.ch!,
      extra: el.dataset.extra === '1',
      el,
      body: createBody(),
      placed: null,
      hx: 0,
      hy: 0,
      w: 0,
      h: 0,
      misses: 0,
    }))
    const own = tiles.filter((t) => !t.extra)
    const extras = tiles.filter((t) => t.extra)
    const calm = reducedMotion()

    let alive = true
    /** 'wait' ignores touches, 'run' can be cut short by one, 'play' is the child's turn. */
    let phase: 'wait' | 'run' | 'play' = 'wait'
    let drag: Drag | null = null
    let size = 64
    let hintTimer = 0
    let seq = 0
    let needsLayout = false
    let stopRun = () => {}
    const gallop = gallopFrames(accessories)
    const timers = new Set<number>()

    function later(ms: number, f: () => void) {
      const id = window.setTimeout(() => {
        timers.delete(id)
        if (alive) f()
      }, ms)
      timers.add(id)
    }
    const speak = (t: string, rate = 0.8) => speaker.speak(t, { rate })
    const hop = (t: Tile) => {
      flash(t.el, 'glow', 520, ['jelly', 'land'])
      flash(t.el, 'joy', 620, ['wow'])
    }
    const jelly = (el: Element) => flash(el, 'jelly', 600, ['land', 'glow'])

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
    function send(t: Tile, x: number, y: number, spring: Spring) {
      aim(t.body, x, y, spring)
      loop.wake()
    }

    /** Eyes sit just above the ink of their own letter, whatever its height. */
    function seatEyes() {
      for (const t of tiles) t.el.style.setProperty('--eye', letterTop(t.ch).toFixed(3))
    }
    const ahead = () => tiles.forEach((t) => turnEyes(t.el, { x: 0, y: 0 }))
    /** The held letter looks at its place (or where it is going, if that would give the place away). */
    function followFinger(d: Drag, e: PointerEvent) {
      const fx = e.clientX - d.left
      const fy = e.clientY - d.top
      for (const t of tiles) {
        const cx = t.body.x + t.w / 2
        const cy = t.body.y + t.h * 0.3
        if (t !== d.t) turnEyes(t.el, glance(fx - cx, fy - cy, t.w * 0.5))
        else {
          const s = difficulty === 'easy' ? slots.find((s) => !s.tile && s.ch === t.ch) : undefined
          const to = s
            ? glance(s.x + s.w / 2 - cx, s.y + s.h * 0.3 - cy, t.w * 0.3)
            : glance(d.t.body.vx, d.t.body.vy, 60)
          if (s || to.x || to.y) turnEyes(t.el, to)
        }
      }
    }

    function layout() {
      needsLayout = false
      const W = stage.clientWidth
      const H = stage.clientHeight
      size = letterSize(
        H,
        (f) => {
          stage.style.setProperty('--f', f + 'px')
          const gap = parseFloat(getComputedStyle(slotsBox).columnGap || '0')
          return (
            [...slotsBox.children].reduce((n, el) => n + (el as HTMLElement).offsetWidth, 0) +
            gap * (slotsBox.children.length - 1)
          )
        },
        W,
      )
      stage.style.setProperty('--f', size + 'px')
      const sTop = Math.round(H * 0.5 - slotsBox.offsetHeight / 2)
      slotsBox.style.top = sTop + 'px'
      stage.style.setProperty('--t', Math.round(Math.max(30, Math.min(size * 1.4, sTop - 20)) / 2.1) + 'px')
      slots.forEach((s) => {
        s.x = slotsBox.offsetLeft + s.el.offsetLeft
        s.y = slotsBox.offsetTop + s.el.offsetTop
        s.w = s.el.offsetWidth
        s.h = s.el.offsetHeight
      })
      tiles.forEach((t) => {
        const like = slots.find((s) => s.ch === t.ch) ?? slots[0]
        t.w = like.w
        t.h = like.h
        t.el.style.width = t.w + 'px'
        t.el.style.height = t.h + 'px'
      })
      reveal.style.top = Math.max(8, sTop - reveal.offsetHeight - 10) + 'px'
      const spots = scatter({
        width: W,
        height: H,
        slotsTop: sTop,
        slotsBottom: sTop + slotsBox.offsetHeight,
        tileW: Math.max(...tiles.map((t) => t.w)),
        tileH: Math.max(...tiles.map((t) => t.h)),
        count: tiles.length,
      })
      tiles.forEach((t, k) => {
        t.hx = Math.max(4, Math.min(spots[k].x, W - t.w - 8))
        t.hy = spots[k].y
        aim(t.body, t.placed?.x ?? t.hx, t.placed?.y ?? t.hy, SPRINGS.home)
        jump(t.body)
        t.el.style.transform = bodyTransform(t.body)
      })
    }

    function clearHint() {
      clearTimeout(hintTimer)
      stage.querySelectorAll('.hint').forEach((x) => x.classList.remove('hint'))
    }
    function showPlace(t: Tile) {
      const s = slots.find((s) => !s.tile && s.ch === t.ch)
      if (!s || t.extra) return
      s.el.classList.add('hint')
      t.el.classList.add('hint')
    }
    function resetHint() {
      clearHint()
      hintTimer = window.setTimeout(() => {
        const s = slots.find((s) => !s.tile)
        const t = s && own.find((t) => !t.placed && t.ch === s.ch)
        if (!t) return
        showPlace(t)
        void speak(t.ch)
      }, HINT_AFTER_MS)
    }

    function placeTile(t: Tile, s: Slot) {
      s.tile = t
      t.placed = s
      t.misses = 0
      t.el.classList.remove('idle')
      send(t, s.x, s.y, SPRINGS.land)
      flash(t.el, 'land', 500, ['jelly', 'glow'])
      flash(t.el, 'joy', 1200, ['wow'])
      dust(stage, s.x + s.w / 2, s.y + s.h * 0.85)
      playSfx('snap', slots.filter((x) => x.tile).length - 1)
      resetHint()
      if (slots.every((x) => x.tile)) {
        phase = 'wait'
        later(420, () => void wordBuilt())
      }
    }
    function miss(t: Tile) {
      playSfx('boing')
      controls.bota('hmm')
      controls.say('Тағы көрейік!')
      jelly(t.el)
      flash(t.el, 'wow', 450, ['joy'])
      onMistake()
      t.misses++
    }

    /** Draws the primer's arc under a syllable while it is read. */
    function arc(group: Slot[]): HTMLElement {
      const el = document.createElement('i')
      const last = group[group.length - 1]
      el.className = 'syl-arc'
      el.style.left = group[0].x + 'px'
      el.style.width = last.x + last.w - group[0].x + 'px'
      el.style.top = last.y + last.h * 0.96 + 'px'
      stage.appendChild(el)
      return el
    }

    async function wordBuilt() {
      clearHint()
      controls.look(null)
      for (const t of extras) {
        send(t, stage.clientWidth + 80, t.hy - 90, SPRINGS.drift)
        later(700, () => t.el.classList.add('gone'))
      }
      if (extras.length) playSfx('wind')
      const my = ++seq
      const live = () => alive && my === seq
      controls.bota('listening')

      if (readMode === 'syllables' && syllables.length > 1) {
        controls.say(syllables.join(' · '))
        for (let si = 0; si < syllables.length; si++) {
          const group = slots.filter((_, idx) => sylMap[idx] === si)
          const under = arc(group)
          group.forEach((s) => hop(s.tile!))
          if (speaker.clipUrl(syllables[si])) await speaker.speak(syllables[si], { rate: 0.78 })
          else for (const s of group) if (live()) await speak(s.ch)
          under.classList.add('read')
          if (!live()) return
          await wait(140)
        }
      } else {
        for (const s of slots) {
          hop(s.tile!)
          await speak(s.ch)
          if (!live()) return
          await wait(60)
        }
      }
      if (!live()) return
      stage.querySelectorAll('.syl-arc').forEach((x) => x.remove())
      stage.classList.add('built')
      own.forEach((t) => t.el.classList.add('proud'))
      reveal.classList.add('show')
      slots.forEach((s, k) => later(k * 60, () => hop(s.tile!)))
      playSfx('win')
      confetti(fxLayer(), reveal)
      controls.bota('happy')
      later(450, () => {
        reveal.querySelector('.act')?.classList.add('act-' + (word.act || 'bounce'))
        particles(word.fx, stage, reveal)
      })
      await speaker.speak(word.word, { rate: 0.75 })
      if (!live()) return
      const p = pick(phrases.praise)
      controls.say(p)
      await speaker.speak(p)
      if (!live()) return
      onDone()
    }

    /** Sends a letter flying from its place, or an extra one in from outside, in Бота's wake. */
    function throwOff(t: Tile) {
      if (t.placed) {
        t.placed.tile = null
        t.placed = null
        knock(t.body)
        flash(t.el, 'wow', 700, ['joy'])
      } else if (t.el.classList.contains('gone')) {
        t.el.classList.remove('gone')
        t.body.x = -t.w - 20
        t.body.y = t.hy
      } else return
      t.el.classList.add('idle')
      send(t, t.hx, t.hy, SPRINGS.drift)
      jelly(t.el)
      playSfx('pop')
    }
    function startPlay() {
      phase = 'play'
      ahead()
      if (needsLayout) layout()
      controls.say('Әріптерді орнына қой')
      resetHint()
    }
    async function intro() {
      const my = ++seq
      const live = () => alive && my === seq
      controls.say('Тыңда!')
      own.forEach((t, k) => {
        t.placed = slots[k]
        slots[k].tile = t
      })
      extras.forEach((t) => t.el.classList.add('gone'))
      layout()
      await wait(350)
      if (!live()) return
      controls.bota('listening')
      own.forEach((t, k) => later(k * 50, () => hop(t)))
      await speaker.speak(word.word, { rate: 0.75 })
      if (!live()) return
      await wait(250)
      if (!live()) return
      const frames = await gallop
      if (!live()) return
      phase = 'run'
      playSfx('stampede')
      if (!calm) {
        const stopWind = windGust(stage)
        const stopBota = botaRun(stage, frames, slots[0].y + slots[0].h)
        controls.botaAway(true)
        stopRun = () => {
          stopWind()
          stopBota()
          controls.botaAway(false)
        }
        later(INTRO_MS, () => controls.botaAway(false))
        own.forEach((t) => turnEyes(t.el, { x: -1, y: 0 }))
      }
      const W = stage.clientWidth
      const w = runnerWidth(W)
      own.forEach((t) => later(runnerReaches(t.body.x + t.w / 2, W, w), () => throwOff(t)))
      extras.forEach((t, k) => later(350 + k * 160, () => throwOff(t)))
      await wait(calm ? 500 : INTRO_MS)
      if (!live() || phase !== 'run') return
      startPlay()
      void speak('Әріптерді орнына қой', 0.85)
    }
    /** A child who already reaches for a letter does not have to wait for the run to finish. */
    function skipRun() {
      seq++
      stopRun()
      tiles.forEach(throwOff)
      startPlay()
    }

    const tileOf = (el: Element | null) => tiles.find((t) => t.el === el)

    /** Says the letter now and again about once a second for as long as it is held. */
    async function chant(d: Drag) {
      while (alive && drag === d) {
        await speak(d.t.ch)
        await wait(CHANT_PAUSE_MS)
      }
    }
    function target(d: Drag) {
      return dropTarget({ x: d.x, y: d.y, w: d.t.w, h: d.t.h }, d.t.extra ? null : d.t.ch, slots, size)
    }

    function onDown(e: PointerEvent) {
      if (drag) return // a second finger or a resting palm
      const el = e.target as Element
      if (phase === 'run') skipRun()
      if (phase !== 'play') return
      const t = tileOf(el.closest('.tile'))
      if (!t) {
        const s = el.closest<HTMLElement>('.slot')
        if (s) {
          void speak(s.dataset.ch!)
          flash(s, 'ping', 500)
        }
        return
      }
      jelly(t.el)
      if (t.placed) {
        void speak(t.ch)
        return
      }
      e.preventDefault()
      t.el.setPointerCapture(e.pointerId)
      clearHint()
      const stageBox = stage.getBoundingClientRect()
      drag = {
        t,
        id: e.pointerId,
        gx: e.clientX - t.body.x,
        gy: e.clientY - t.body.y,
        sx: e.clientX,
        sy: e.clientY,
        lx: e.clientX,
        left: stageBox.left,
        top: stageBox.top,
        x: t.body.x,
        y: t.body.y,
        moved: false,
        hot: null,
      }
      t.el.classList.remove('idle')
      t.el.classList.add('drag')
      t.body.ts = 1.18
      send(t, t.body.x, t.body.y, SPRINGS.hold)
      playSfx('pick')
      controls.look({ x: e.clientX, y: e.clientY })
      void chant(drag)
    }
    function onMove(e: PointerEvent) {
      const d = drag
      if (!d || e.pointerId !== d.id) return
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > DRAG_THRESHOLD) d.moved = true
      const p = clampToStage({ x: e.clientX - d.gx, y: e.clientY - d.gy }, d.t, {
        w: stage.clientWidth,
        h: stage.clientHeight,
      })
      d.x = p.x
      d.y = p.y
      // The letter swings like it hangs from the finger.
      d.t.body.vr = Math.max(-420, Math.min(420, d.t.body.vr + (e.clientX - d.lx) * 5))
      d.lx = e.clientX
      const to = target(d)
      const hot = to?.right ? to.slot : null
      const pull = hot ? MAGNET : 0
      send(d.t, p.x + ((hot?.x ?? 0) - p.x) * pull, p.y + ((hot?.y ?? 0) - p.y) * pull, SPRINGS.hold)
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
      const to = d.moved && e.type === 'pointerup' ? target(d) : null
      if (to?.right) return placeTile(d.t, to.slot)
      if (to) miss(d.t)
      d.t.el.classList.add('idle')
      send(d.t, d.t.hx, d.t.hy, SPRINGS.home)
      if (needsLayout) layout()
      resetHint()
      if (d.t.misses >= 2) showPlace(d.t)
    }
    // Keyboard: Enter/Space on a letter puts it in place.
    function onClick(e: MouseEvent) {
      if (e.detail !== 0 || phase !== 'play' || drag) return
      const t = tileOf((e.target as Element).closest('.tile'))
      if (!t || t.placed) return
      void speak(t.ch)
      if (t.extra) return miss(t)
      const s = slots.find((s) => !s.tile && s.ch === t.ch)
      if (s) placeTile(t, s)
    }

    stage.addEventListener('pointerdown', onDown)
    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('pointerup', onUp)
    stage.addEventListener('pointercancel', onUp)
    stage.addEventListener('click', onClick)
    let rz = 0
    let first = true
    const ro = new ResizeObserver(() => {
      if (first) {
        first = false // fires once on observe
        return
      }
      clearTimeout(rz)
      rz = window.setTimeout(() => {
        // Turning the phone mid-drag or mid-run: lay out as soon as that is over.
        if (drag || phase === 'run') needsLayout = true
        else layout()
      }, 120)
    })
    ro.observe(stage)
    seatEyes()
    void readingFont().then(() => alive && seatEyes())
    controls.onListen(() => void speaker.speak(word.word, { rate: 0.75 }))
    speaker.preload([
      word.word,
      ...letters,
      ...distractors,
      ...syllables,
      plainSentence(word),
      ...phrases.praise,
      ...phrases.ui,
    ])
    void intro()

    return () => {
      alive = false
      loop.stop()
      stopRun()
      clearHint()
      clearTimeout(rz)
      timers.forEach(clearTimeout)
      controls.look(null)
      ro.disconnect()
      stage.removeEventListener('pointerdown', onDown)
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerup', onUp)
      stage.removeEventListener('pointercancel', onUp)
      stage.removeEventListener('click', onClick)
    }
    // A new word gets a new stage (keyed by id + difficulty), so this runs once per stage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  let letterIdx = 0
  const blind = difficulty !== 'easy'

  return (
    <div className="stage" ref={stageRef}>
      <div className="reveal px" aria-hidden="true">
        <WordPicture word={word} className="act" />
      </div>
      <div className="slots">
        {chars.map((c, i) => {
          if (c === ' ') return <span key={i} className="gap" />
          const li = letterIdx++
          const sylIdx = sylMap[li] ?? 0
          const showSyl = readMode === 'syllables' && syllables.length > 1
          return (
            <span
              key={i}
              className={`slot ${blind ? 'blind' : ''} ${showSyl ? `syl syl-${sylIdx % 2}` : ''}`}
              data-ch={c}
            >
              {c}
            </span>
          )
        })}
      </div>
      {tileSpecs.map((spec, k) => (
        <button
          key={k}
          className={`tile ${isVowel(spec.ch) ? 'v' : 'c'}`}
          style={{ '--dl': `${(k * 0.37).toFixed(2)}s` } as React.CSSProperties}
          data-ch={spec.ch}
          data-extra={spec.extra ? '1' : '0'}
          aria-label={spec.ch}
        >
          <span>
            {spec.ch}
            <Eyes />
          </span>
        </button>
      ))}
    </div>
  )
})
