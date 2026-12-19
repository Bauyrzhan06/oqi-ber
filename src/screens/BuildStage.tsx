import { memo, useEffect, useMemo, useRef } from 'react'
import { useGame, type StageControls } from '../app/game'
import { playSfx } from '../audio/sfx'
import { phrases, words, type Word } from '../content'
import { isVowel, lettersOf } from '../content/letters'
import { letterSyllableMap, splitSyllables } from '../content/syllables'
import { distractorLetters } from '../game/difficulty'
import { DRAG_THRESHOLD, clampToStage, letterSize, nearestSlot, scatter, swing } from '../game/layout'
import { pick, wait } from '../lib/random'
import type { Difficulty, ReadMode } from '../lib/storage'
import { confetti, flash, particles } from '../ui/effects'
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
  distractor: boolean
  el: HTMLButtonElement
  placed: Slot | null
  x: number
  y: number
  /** Home spot it flies back to. */
  hx: number
  hy: number
  w: number
  h: number
}
interface Drag {
  t: Tile
  id: number
  sx: number
  sy: number
  ox: number
  oy: number
  lx: number
  rot: number
  moved: boolean
  hot: Slot | null
}

const HINT_AFTER_MS = 9000
const ALL_LETTERS = [...new Set(words.flatMap((w) => lettersOf(w.word)))]

/**
 * Step 1: the word appears whole and is read aloud, its letters burst out, and the child drags
 * each letter back into place. Supports 3 difficulty levels (easy silhouettes, medium blank slots,
 * hard blank slots + distractor letters) and syllable/letter reading modes.
 */
export const BuildStage = memo(function BuildStage({
  word,
  difficulty,
  readMode,
  controls,
  onMistake,
  onDone,
}: {
  word: Word
  difficulty: Difficulty
  readMode: ReadMode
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
    () => [
      ...letters.map((ch) => ({ ch, distractor: false })),
      ...distractors.map((ch) => ({ ch, distractor: true })),
    ],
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
      distractor: el.dataset.distractor === '1',
      el,
      placed: null,
      x: 0,
      y: 0,
      hx: 0,
      hy: 0,
      w: 0,
      h: 0,
    }))
    const realTiles = tiles.filter((t) => !t.distractor)
    const extraTiles = tiles.filter((t) => t.distractor)

    let alive = true
    let busy = true
    let drag: Drag | null = null
    let size = 64
    let hintTimer = 0
    let seq = 0

    const say = (t: string) => controls.say(t)
    const speak = (t: string, rate = 0.8) => speaker.speak(t, { rate })
    const pos = (t: Tile, scale = 1, rot = 0) => {
      t.el.style.transform = `translate(${t.x}px,${t.y}px) rotate(${rot.toFixed(1)}deg) scale(${scale})`
    }
    const jelly = (el: Element) => flash(el, 'jelly', 600, ['land'])
    const land = (el: Element) => flash(el, 'land', 500, ['jelly'])

    function layout(rescatter: boolean) {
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
      slots.forEach((s, k) => {
        s.x = slotsBox.offsetLeft + s.el.offsetLeft
        s.y = slotsBox.offsetTop + s.el.offsetTop
        s.w = s.el.offsetWidth
        s.h = s.el.offsetHeight
        const t = realTiles[k]
        t.w = s.w
        t.h = s.h
        t.el.style.width = s.w + 'px'
        t.el.style.height = s.h + 'px'
      })
      const refW = slots[0]?.w ?? Math.round(size * 0.72)
      const refH = slots[0]?.h ?? Math.round(size * 1.1)
      for (const t of extraTiles) {
        t.w = refW
        t.h = refH
        t.el.style.width = refW + 'px'
        t.el.style.height = refH + 'px'
      }
      reveal.style.top = Math.max(8, sTop - reveal.offsetHeight - 10) + 'px'
      if (rescatter) {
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
          t.hx = Math.min(spots[k].x, W - t.w - 8)
          t.hy = spots[k].y
        })
      }
      for (const t of tiles) {
        if (t.placed) {
          t.x = t.placed.x
          t.y = t.placed.y
        } else {
          t.x = t.hx
          t.y = t.hy
        }
        pos(t)
      }
    }

    function clearHint() {
      clearTimeout(hintTimer)
      stage.querySelectorAll('.hint').forEach((x) => x.classList.remove('hint'))
    }
    function resetHint() {
      clearHint()
      hintTimer = window.setTimeout(() => {
        const s = slots.find((s) => !s.tile)
        const t = s && realTiles.find((t) => !t.placed && t.ch === s.ch)
        if (!s || !t) return
        s.el.classList.add('hint')
        t.el.classList.add('hint')
        void speak(s.ch)
      }, HINT_AFTER_MS)
    }

    function placeTile(t: Tile, s: Slot) {
      s.tile = t
      t.placed = s
      t.x = s.x
      t.y = s.y
      t.el.classList.remove('idle')
      pos(t)
      land(t.el)
      playSfx('snap')
      resetHint()
      if (slots.every((s) => s.tile)) setTimeout(() => void wordBuilt(), 380)
    }

    async function wordBuilt() {
      busy = true
      clearHint()
      for (const t of extraTiles) t.el.classList.add('gone')
      const my = ++seq
      const live = () => alive && my === seq

      if (readMode === 'syllables' && syllables.length > 1) {
        say(syllables.join(' · '))
        for (let si = 0; si < syllables.length; si++) {
          const group = slots.filter((_, idx) => sylMap[idx] === si)
          group.forEach((s) => s.tile?.el.classList.add('glow'))
          const syl = syllables[si]
          if (speaker.clipUrl(syl)) {
            await speaker.speak(syl, { rate: 0.78 })
          } else {
            for (const s of group) {
              await speak(s.ch)
              if (!live()) return
            }
          }
          group.forEach((s) => s.tile?.el.classList.remove('glow'))
          if (!live()) return
          await wait(90)
        }
      } else {
        for (const s of slots) {
          s.tile!.el.classList.add('glow')
          await speak(s.ch)
          s.tile!.el.classList.remove('glow')
          if (!live()) return
          await wait(60)
        }
      }

      stage.classList.add('built')
      reveal.classList.add('show')
      realTiles.forEach((t) => t.el.classList.add('glow'))
      playSfx('win')
      confetti(fxLayer(), reveal)
      controls.bota('happy')
      setTimeout(() => {
        if (!live()) return
        reveal.querySelector('.act')?.classList.add('act-' + (word.act || 'bounce'))
        particles(word.fx, stage, reveal)
      }, 450)
      await speaker.speak(word.word, { rate: 0.75 })
      if (!live()) return
      realTiles.forEach((t) => t.el.classList.remove('glow'))
      const p = pick(phrases.praise)
      say(p)
      await speaker.speak(p)
      if (!live()) return
      busy = false
      onDone()
    }

    async function intro() {
      const my = ++seq
      const live = () => alive && my === seq
      say('Тыңда!')
      // The word first appears whole, is read aloud, then its letters burst out.
      realTiles.forEach((t, k) => {
        t.placed = slots[k]
        slots[k].tile = t
      })
      for (const t of extraTiles) t.el.classList.add('gone')
      layout(true)
      await wait(350)
      if (!live()) return
      realTiles.forEach((t) => t.el.classList.add('glow'))
      await speaker.speak(word.word, { rate: 0.75 })
      if (!live()) return
      realTiles.forEach((t) => t.el.classList.remove('glow'))
      await wait(200)
      realTiles.forEach((t, k) =>
        setTimeout(() => {
          if (!live()) return
          t.placed!.tile = null
          t.placed = null
          t.x = t.hx
          t.y = t.hy
          pos(t)
          t.el.classList.add('idle')
          jelly(t.el)
          playSfx('pop')
        }, k * 110),
      )
      extraTiles.forEach((t, k) =>
        setTimeout(
          () => {
            if (!live()) return
            t.el.classList.remove('gone')
            t.x = t.hx
            t.y = t.hy
            pos(t)
            t.el.classList.add('idle')
            jelly(t.el)
            playSfx('pop')
          },
          (realTiles.length + k) * 110,
        ),
      )
      await wait(tiles.length * 110 + 450)
      if (!live()) return
      busy = false
      say('Әріптерді орнына қой')
      void speak('Әріптерді орнына қой', 0.85)
      resetHint()
    }

    const tileOf = (el: Element | null) => tiles.find((t) => t.el === el)

    function onDown(e: PointerEvent) {
      const target = e.target as Element
      const sl = target.closest<HTMLElement>('.slot')
      if (sl && !busy) {
        void speak(sl.dataset.ch!)
        flash(sl, 'ping', 500)
        return
      }
      const t = tileOf(target.closest('.tile'))
      if (!t || busy) return
      void speak(t.ch)
      jelly(t.el)
      if (t.placed) return
      e.preventDefault()
      t.el.setPointerCapture(e.pointerId)
      clearHint()
      drag = {
        t,
        id: e.pointerId,
        sx: e.clientX,
        sy: e.clientY,
        ox: t.x,
        oy: t.y,
        lx: e.clientX,
        rot: 0,
        moved: false,
        hot: null,
      }
      t.el.classList.remove('idle')
      t.el.classList.add('drag')
      playSfx('pick')
      pos(t, 1.15)
    }
    function onMove(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.sx
      const dy = e.clientY - drag.sy
      if (Math.hypot(dx, dy) > DRAG_THRESHOLD) drag.moved = true
      const t = drag.t
      const p = clampToStage({ x: drag.ox + dx, y: drag.oy + dy }, t, {
        w: stage.clientWidth,
        h: stage.clientHeight,
      })
      t.x = p.x
      t.y = p.y
      drag.rot = swing(drag.rot, e.clientX - drag.lx)
      drag.lx = e.clientX
      pos(t, 1.15, drag.rot)
      const s = nearestSlot(t, slots, size)
      if (s !== drag.hot) {
        drag.hot?.el.classList.remove('hot')
        s?.el.classList.add('hot')
        drag.hot = s
      }
    }
    function onUp(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return
      const { t, moved, hot } = drag
      drag = null
      hot?.el.classList.remove('hot')
      t.el.classList.remove('drag')
      const s = moved && e.type === 'pointerup' ? nearestSlot(t, slots, size) : null
      if (s && !t.distractor && s.ch === t.ch) return placeTile(t, s)
      if (s) {
        playSfx('nope')
        controls.bota('hmm')
        flash(t.el, 'shake', 450)
        onMistake()
      }
      t.el.classList.add('idle')
      t.x = t.hx
      t.y = t.hy
      pos(t)
      resetHint()
    }
    // Keyboard: Enter/Space on a tile puts it in place.
    function onClick(e: MouseEvent) {
      if (e.detail !== 0 || busy) return
      const t = tileOf((e.target as Element).closest('.tile'))
      if (!t || t.placed) return
      void speak(t.ch)
      if (t.distractor) {
        playSfx('nope')
        controls.bota('hmm')
        flash(t.el, 'shake', 450)
        onMistake()
        return
      }
      const s = slots.find((s) => !s.tile && s.ch === t.ch)
      if (s) placeTile(t, s)
    }

    stage.addEventListener('pointerdown', onDown)
    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('pointerup', onUp)
    stage.addEventListener('pointercancel', onUp)
    stage.addEventListener('click', onClick)
    let rz = 0
    const ro = new ResizeObserver(() => {
      clearTimeout(rz)
      rz = window.setTimeout(() => {
        if (!drag && !busy) layout(true)
      }, 120)
    })
    ro.observe(stage)
    controls.onListen(() => void speaker.speak(word.word, { rate: 0.75 }))
    speaker.preload([word.word, ...letters, ...distractors, ...syllables, ...phrases.praise, ...phrases.ui])
    void intro()

    return () => {
      alive = false
      clearHint()
      clearTimeout(rz)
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
          className={`tile ${isVowel(spec.ch) ? 'v' : 'c'} ${spec.distractor ? 'distractor' : ''}`}
          style={{ '--dl': `${(k * 0.37).toFixed(2)}s` } as React.CSSProperties}
          data-ch={spec.ch}
          data-distractor={spec.distractor ? '1' : '0'}
          aria-label={spec.ch}
        >
          <span>{spec.ch}</span>
        </button>
      ))}
    </div>
  )
})
