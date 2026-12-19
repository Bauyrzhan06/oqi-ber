import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useGame, type StageControls } from '../app/game'
import { categoryPosition, words } from '../content'
import { allDone } from '../game/progress'
import { activeProfile, markDone, recordMistake } from '../lib/storage'
import { Bota, HomeIcon, SceneCanvas, SpeakerIcon, type BotaMood } from '../ui/pixel'
import { BuildStage } from './BuildStage'
import { SentenceStage } from './SentenceStage'

type Phase = 'build' | 'sentence'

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

  // Stable callbacks, so the stages (memo) never re-render while a child drags.
  const controls = useMemo<StageControls>(
    () => ({
      say: setBubble,
      bota: (m) => setMood((s) => ({ mood: m, key: s.key + 1 })),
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
  const solved = useCallback(() => updateProgress((p) => markDone(p, word.id)), [updateProgress, word.id])
  const sentenceDone = useCallback(() => {
    const finished = allDone(words, markDone(progressRef.current, word.id))
    setNext({ label: finished ? 'Басты бет →' : 'Келесі сөз →', action: onNext })
  }, [onNext, word.id])

  return (
    <section className="screen">
      <div className="topbar">
        <button className="icon-btn px" aria-label="Басты бет" onClick={onHome}>
          <HomeIcon />
        </button>
        <div className="steps">
          <span className={`step px ${phase === 'build' ? 'on' : 'done'}`}>Сөз</span>
          <span className={`step px ${phase === 'sentence' ? 'on' : ''}`}>Сөйлем</span>
        </div>
        <span className="count" aria-label={`${pos.category.kk}: ${pos.n} / ${pos.of}`}>
          {pos.n}/{pos.of}
        </span>
      </div>
      <div className="board px">
        <SceneCanvas />
        {phase === 'build' ? (
          <BuildStage
            key={`b-${word.id}-${profile.difficulty}-${profile.readMode}`}
            word={word}
            difficulty={profile.difficulty}
            readMode={profile.readMode}
            controls={controls}
            onMistake={onMistake}
            onDone={builtDone}
          />
        ) : (
          <SentenceStage
            key={`s-${word.id}`}
            word={word}
            controls={controls}
            onMistake={onMistake}
            onSolved={solved}
            onDone={sentenceDone}
          />
        )}
      </div>
      <div className="footbar">
        <Bota mood={mood.mood} moodKey={mood.key} accessories={profile.accessories} />
        <div className="bubble px" aria-live="polite">
          {bubble}
        </div>
        <div className="actions">
          <button className="icon-btn px" aria-label="Тыңда" onClick={() => listen.current()}>
            <SpeakerIcon />
          </button>
          {next && (
            <button
              className="btn ochre px"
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
