import { memo, useEffect, useMemo, useRef } from 'react'
import { playSfx } from '../audio/sfx'
import { phrases, plainSentence, words, type Word } from '../content'
import { DRAG_THRESHOLD } from '../game/layout'
import {
  choicesFor,
  estimatedHighlightTimes,
  highlightTimes,
  overBlank,
  splitSentence,
  tokenAt,
  tokenRanges,
} from '../game/sentence'
import { pick, wait } from '../lib/random'
import { useGame, type StageControls } from '../app/game'
import { confetti, flash, particles } from '../ui/effects'
import { WordPicture } from '../ui/pictures'

const stripPunct = (s: string) => s.replace(/[.,!?]/g, '')

/**
 * Step 2: the sentence with a blank, and three words to choose from.
 * The child drags (or taps) the right word into the blank, then the sentence is read with each
 * word lit up as it is spoken.
 */
export const SentenceStage = memo(function SentenceStage({
  word,
  controls,
  onMistake,
  onSolved,
  onDone,
}: {
  word: Word
  controls: StageControls
  onMistake: () => void
  /** The sentence is filled and read: the word counts as done. */
  onSolved: () => void
  /** Praise finished: show the next button. */
  onDone: () => void
}) {
  const { speaker, fxLayer } = useGame()
  const stageRef = useRef<HTMLDivElement>(null)
  const { tokens, target } = useMemo(() => splitSentence(word.sentence), [word])
  const choices = useMemo(() => choicesFor(word, words), [word])

  useEffect(() => {
    const stage = stageRef.current!
    const blank = stage.querySelector<HTMLElement>('.blank')!
    const spoken = plainSentence(word)
    const ranges = tokenRanges(tokens, spoken)
    let alive = true
    let filled = false
    let drag: { ch: HTMLButtonElement; id: number; sx: number; sy: number; moved: boolean } | null = null
    const timers: number[] = []

    async function readSentence() {
      const els = [...stage.querySelectorAll('.tok,.blank')]
      const hl = (i: number) => els.forEach((el, k) => el.classList.toggle('on', k === i))
      const clear = () => {
        timers.splice(0).forEach(clearTimeout)
        hl(-1)
      }
      const clip = await speaker.clip(spoken)
      if (clip) {
        // Recorded clip: spread the highlight over its real length, by word length.
        highlightTimes(ranges, clip.dur * 1000).forEach((t, i) =>
          timers.push(window.setTimeout(() => hl(i), t)),
        )
        await speaker.speak(spoken)
        clear()
        return
      }
      let gotBoundary = false
      const onBoundary = (ev: SpeechSynthesisEvent) => {
        if (ev.name && ev.name !== 'word') return
        gotBoundary = true
        timers.splice(0).forEach(clearTimeout)
        const i = tokenAt(ranges, ev.charIndex)
        if (i >= 0) hl(i)
      }
      // Engines that send no word boundaries get an estimated highlight.
      const fallback = window.setTimeout(() => {
        if (gotBoundary) return
        estimatedHighlightTimes(ranges).forEach((t, i) =>
          timers.push(window.setTimeout(() => !gotBoundary && hl(i), t)),
        )
      }, 350)
      await speaker.speak(spoken, { rate: 0.8, onBoundary })
      clearTimeout(fallback)
      clear()
    }

    async function choose(ch: HTMLButtonElement) {
      if (filled || ch.disabled) return
      const w = ch.dataset.w!
      if (w !== target) {
        playSfx('nope')
        controls.bota('hmm')
        flash(ch, 'wrong', 450)
        onMistake()
        void speaker.speak(w, { rate: 0.8 })
        return
      }
      filled = true
      ch.classList.add('right')
      stage.querySelectorAll<HTMLButtonElement>('.choice').forEach((b) => (b.disabled = true))
      blank.classList.add('filled')
      playSfx('snap')
      await wait(350)
      await readSentence()
      if (!alive) return
      playSfx('win')
      const pic = stage.querySelector<HTMLElement>('.sent-pic')
      pic?.querySelector('.act')?.classList.add('act-' + (word.act || 'bounce'))
      if (pic) particles(word.fx, stage, pic)
      confetti(fxLayer(), pic)
      controls.bota('happy')
      onSolved()
      const p = pick(phrases.praise)
      controls.say(p)
      await speaker.speak(p)
      if (alive) onDone()
    }

    function onDown(e: PointerEvent) {
      const target = e.target as Element
      const tok = target.closest('.tok,.blank.filled')
      if (tok) {
        void speaker.speak(stripPunct(tok.textContent ?? ''), { rate: 0.8 })
        return
      }
      const ch = target.closest<HTMLButtonElement>('.choice')
      if (!ch || ch.disabled || filled) return
      e.preventDefault()
      ch.setPointerCapture(e.pointerId)
      ch.classList.remove('back', 'wrong')
      ch.classList.add('drag')
      playSfx('pick')
      drag = { ch, id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false }
    }
    function onMove(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.sx
      const dy = e.clientY - drag.sy
      if (Math.hypot(dx, dy) > DRAG_THRESHOLD) drag.moved = true
      drag.ch.style.transform = `translate(${Math.round(dx / 3) * 3}px,${Math.round(dy / 3) * 3}px) scale(1.08)`
      blank.classList.toggle('hot', overBlank(drag.ch.getBoundingClientRect(), blank.getBoundingClientRect()))
    }
    function onUp(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return
      const { ch, moved } = drag
      drag = null
      blank.classList.remove('hot')
      const hit = moved && overBlank(ch.getBoundingClientRect(), blank.getBoundingClientRect())
      ch.classList.remove('drag')
      ch.classList.add('back')
      ch.style.transform = ''
      if (e.type !== 'pointerup') return
      if (!moved || hit) void choose(ch)
    }
    function onClick(e: MouseEvent) {
      if (e.detail !== 0) return // keyboard only; pointer taps are handled in onUp
      const ch = (e.target as Element).closest<HTMLButtonElement>('.choice')
      if (ch) void choose(ch)
    }
    function onKey(e: KeyboardEvent) {
      const el = e.target as Element
      if (e.key === 'Enter' && el.classList.contains('tok'))
        void speaker.speak(stripPunct(el.textContent ?? ''), { rate: 0.8 })
    }

    stage.addEventListener('pointerdown', onDown)
    stage.addEventListener('pointermove', onMove)
    stage.addEventListener('pointerup', onUp)
    stage.addEventListener('pointercancel', onUp)
    stage.addEventListener('click', onClick)
    stage.addEventListener('keydown', onKey)
    controls.onListen(() => void (filled ? readSentence() : speaker.speak(word.word, { rate: 0.75 })))
    controls.say('Сөзді сөйлемге апар')
    void speaker.speak('Сөзді сөйлемге апар')
    speaker.preload([spoken])

    return () => {
      alive = false
      timers.forEach(clearTimeout)
      stage.removeEventListener('pointerdown', onDown)
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerup', onUp)
      stage.removeEventListener('pointercancel', onUp)
      stage.removeEventListener('click', onClick)
      stage.removeEventListener('keydown', onKey)
    }
    // One stage per word (keyed by id).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="stage" ref={stageRef}>
      <div className="sent-wrap">
        <div className="sent-pic px" aria-hidden="true">
          <WordPicture word={word} className="act" />
        </div>
        <p className="sentence px">
          {tokens.map((tk, i) => (
            <span key={i}>
              {i > 0 && ' '}
              {tk.target ? (
                <>
                  <span className="blank" style={{ '--d': `${i * 0.12}s` } as React.CSSProperties}>
                    <span className="tw">{target}</span>
                  </span>
                  {tk.tail}
                </>
              ) : (
                <span className="tok" style={{ '--d': `${i * 0.12}s` } as React.CSSProperties} tabIndex={0}>
                  {tk.text}
                </span>
              )}
            </span>
          ))}
        </p>
        <div className="choices">
          {choices.map((c) => (
            <button key={c} className="choice px" data-w={c}>
              {c}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
})
