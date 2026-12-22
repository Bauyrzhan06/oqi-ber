import { memo, useEffect, useMemo, useRef } from 'react'
import { useGame, type StageControls } from '../app/game'
import { playSfx } from '../audio/sfx'
import { phrases, plainSentence, type Word } from '../content'
import { splitSentence, splitTail, tokenRanges } from '../game/sentence'
import { STORY, stillFrame, storyFrame, storySounds } from '../game/story'
import { pick, wait } from '../lib/random'
import { reducedMotion } from '../ui/effects'
import { readAlong } from '../ui/karaoke'
import { FrameLoop } from '../ui/loop'
import { storyPainter } from '../ui/storyCanvas'

/** The scene rests after this long, so a forgotten tablet does not draw all night. */
const REST_AFTER_S = 25

/**
 * Step 3, the reward: the word's picture and Бота act out the sentence in the steppe while it is
 * read again. A tap plays it once more, as many times as the child likes.
 */
export const StoryStage = memo(function StoryStage({
  word,
  accessories,
  goldYurt,
  controls,
}: {
  word: Word
  accessories: readonly string[]
  goldYurt: boolean
  controls: StageControls
}) {
  const { speaker } = useGame()
  const stageRef = useRef<HTMLDivElement>(null)
  const { tokens } = useMemo(() => splitSentence(word.sentence), [word])

  useEffect(() => {
    const stage = stageRef.current!
    const canvas = stage.querySelector('canvas')!
    const button = stage.querySelector<HTMLButtonElement>('.story')!
    const g = canvas.getContext('2d')
    const spoken = plainSentence(word)
    const ranges = tokenRanges(tokens, spoken)
    const calm = reducedMotion()
    let alive = true
    let turn = 0
    let t = 0
    let timers: number[] = []
    let reading = { stop: () => {} }
    let paint: ((t: number) => void) | null = null

    const loop = new FrameLoop((dt) => {
      t += Math.min(dt, 0.1)
      paint?.(t)
      return !calm && t < REST_AFTER_S
    })

    async function read() {
      reading.stop()
      const r = readAlong(speaker, spoken, ranges, [...stage.querySelectorAll('.tok')])
      reading = r
      await r.done
    }
    async function play(first: boolean) {
      const my = ++turn
      timers.forEach(clearTimeout)
      timers = storySounds(word).map(([at, name, step]) =>
        window.setTimeout(() => playSfx(name, step), at * 1000),
      )
      t = 0
      loop.wake()
      controls.bota('excited')
      await wait(500)
      if (!alive || my !== turn) return
      await read()
      if (!alive || my !== turn || !first) return
      const p = pick(phrases.praise)
      controls.say(p)
      controls.bota('cheering')
      await speaker.speak(p)
    }
    const again = () => void play(false)

    controls.say(spoken)
    controls.onListen(() => void read())
    button.addEventListener('click', again)
    void storyPainter(word, accessories, goldYurt).then((p) => {
      if (!alive || !g) return
      const still = calm ? stillFrame(word) : null
      paint = (t) => p.paint(g, still ?? storyFrame(word, t), Math.floor(t * 5))
      void play(true)
    })

    return () => {
      alive = false
      loop.stop()
      reading.stop()
      timers.forEach(clearTimeout)
      button.removeEventListener('click', again)
    }
    // One stage per word (keyed by id).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="stage story-stage" ref={stageRef}>
      <button className="story px" aria-label="Тағы көру">
        <canvas className="pixelated" width={STORY.w} height={STORY.h} />
        <span className="again" aria-hidden="true">
          ↻
        </span>
      </button>
      <p className="sentence px">
        {tokens.map((tk, i) => {
          const [text, punct] = splitTail(tk.text)
          return (
            <span key={i}>
              {i > 0 && ' '}
              <span className={`tok ${tk.target ? 'new' : ''}`}>{text}</span>
              {punct}
              {tk.tail}
            </span>
          )
        })}
      </p>
    </div>
  )
})
