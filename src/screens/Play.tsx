import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useGame, type StageControls } from '../app/game'
import { categoryPosition, words } from '../content'
import { allDone } from '../game/progress'
import { hasGoldYurt } from '../game/rewards'
import { activeProfile, countDone, markDone, recordMistake } from '../lib/storage'
import { Bota, type BotaHandle, type BotaMood } from '../ui/Bota'
import { HomeIcon, SceneCanvas, SpeakerIcon } from '../ui/pixel'
import { BuildStage } from './BuildStage'
import { SentenceStage } from './SentenceStage'
import { StoryStage } from './StoryStage'

type Phase = 'build' | 'sentence' | 'story'

export function Play({ index, onHome, onNext }: { index: number; onHome: () => void; onNext: () => void }) {
  const { updateProgress, progress } = useGame()
  const profile = activeProfile(progress)
  const word = words[index]
  const pos = categoryPosition(word)
  const [phase, setPhase] = useState<Phase>('build')
  const [bubble, setBubble] = useState('')
  const [mood, setMood] = useState<{ mood: BotaMood; key: number }>({ mood: null, key: 0 })
  const [next, setNext] = useState<{ label: string; action: () => void } | null>(null)
  const listen = useRef<() => void>(() => {})
  const bota = useRef<BotaHandle>(null)
  const goldYurt = hasGoldYurt(
    countDone(
      progress,
      words.map((w) => w.id),
    ),
  )

  // Stable callbacks, so the stages (memo) never re-render while a child drags.
  const controls = useMemo<StageControls>(
    () => ({
      say: setBubble,
      bota: (m) => setMood((s) => ({ mood: m, key: s.key + 1 })),
      look: (at) => bota.current?.look(at),
      botaAway: (on) => bota.current?.away(on),
      setNext,
      onListen: (read) => {
        listen.current = read
      },
    }),
    [],
  )
  const progressRef = useRef(progress)
  useEffect(() => {
    progressRef.current = progress
  }, [progress])

  const builtDone = useCallback(
    () => setNext({ label: 'Әрі қарай →', action: () => setPhase('sentence') }),
    [],
  )
  const onMistake = useCallback(
    () => updateProgress((p) => recordMistake(p, word.id)),
    [updateProgress, word.id],
  )
  const solved = useCallback(() => {
    const finished = allDone(words, markDone(progressRef.current, word.id))
    updateProgress((p) => markDone(p, word.id))
    setPhase('story')
    setNext({ label: finished ? 'Басты бет →' : 'Келесі сөз →', action: onNext })
  }, [updateProgress, onNext, word.id])

  return (
    <section className="screen">
      <div className="topbar">
        <button className="icon-btn px" aria-label="Басты бет" onClick={onHome}>
          <HomeIcon />
        </button>
        <div className="steps">
          <span className={`step px ${phase === 'build' ? 'on' : 'done'}`}>Сөз</span>
          <span className={`step px ${phase === 'build' ? '' : phase === 'sentence' ? 'on' : 'done'}`}>
            Сөйлем
          </span>
        </div>
        <span className="count" aria-label={`${pos.category.kk}: ${pos.n} / ${pos.of}`}>
          {pos.n}/{pos.of}
        </span>
      </div>
      <div className="board px">
        <SceneCanvas goldYurt={goldYurt} />
        {phase === 'build' ? (
          <BuildStage
            key={`b-${word.id}-${profile.difficulty}-${profile.readMode}`}
            word={word}
            difficulty={profile.difficulty}
            readMode={profile.readMode}
            accessories={profile.accessories}
            controls={controls}
            onMistake={onMistake}
            onDone={builtDone}
          />
        ) : phase === 'sentence' ? (
          <SentenceStage
            key={`s-${word.id}-${profile.difficulty}`}
            word={word}
            difficulty={profile.difficulty}
            controls={controls}
            onMistake={onMistake}
            onSolved={solved}
          />
        ) : (
          <StoryStage
            key={`t-${word.id}`}
            word={word}
            accessories={profile.accessories}
            goldYurt={goldYurt}
            controls={controls}
          />
        )}
      </div>
      <div className="footbar">
        <Bota mood={mood.mood} moodKey={mood.key} accessories={profile.accessories} handleRef={bota} />
        <div className="bubble px" aria-live="polite">
          {bubble}
        </div>
        <div className="actions">
          <button className="icon-btn px" aria-label="Тыңда" onClick={() => listen.current()}>
            <SpeakerIcon />
          </button>
          {next && (
            <button
              className="btn ochre px next"
              onClick={() => {
                setNext(null)
                next.action()
              }}
            >
              {next.label}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
