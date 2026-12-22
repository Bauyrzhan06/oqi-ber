import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameContext, type Game } from './app/game'
import type { Manifest } from './audio/clips'
import { audioContext } from './audio/context'
import { setSfxSettings } from './audio/sfx'
import { Speaker } from './audio/speaker'
import { words } from './content'
import { nextWordIndex, reviewWordIndex } from './game/progress'
import { sitePath } from './lib/paths'
import { isDone, loadProgress, saveProgress, type Progress } from './lib/storage'
import { cssUrl, wallpaperSvg } from './pixel/svg'
import { Home } from './screens/Home'
import { ParentalGate } from './screens/ParentalGate'
import { ParentsDialog } from './screens/ParentsDialog'
import { Play } from './screens/Play'
import { RewardsDialog } from './screens/RewardsDialog'

type Screen = { name: 'home' } | { name: 'play'; index: number; mode: 'normal' | 'review' }

export default function App() {
  const speaker = useMemo(() => new Speaker({ resolve: sitePath }), [])
  const [progress, setProgress] = useState<Progress>(() => loadProgress())
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const [gateOpen, setGateOpen] = useState(false)
  const [parents, setParents] = useState(false)
  const [rewards, setRewards] = useState(false)
  const fx = useRef<HTMLDivElement>(null)

  const updateProgress = useCallback((f: (p: Progress) => Progress) => {
    setProgress((p) => {
      const n = f(p)
      saveProgress(n)
      return n
    })
  }, [])

  // Keep audio volume and SFX mute in sync with saved settings.
  useEffect(() => {
    setSfxSettings(progress.audio.sfx, progress.audio.sfxVolume)
    speaker.setVolume(progress.audio.voiceVolume)
  }, [progress.audio, speaker])

  useEffect(() => {
    document.body.style.backgroundImage = cssUrl(wallpaperSvg())
    document.body.style.backgroundSize = '120px 72px'
    // Phones allow sound only after a finished touch, and may take it away after a call or a locked
    // screen, so every touch makes sure the sound is running.
    const unlock = () => {
      speaker.unlock()
      audioContext()
    }
    const touches = ['pointerup', 'touchend', 'click', 'keydown'] as const
    for (const e of touches) document.addEventListener(e, unlock, { capture: true, passive: true })
    speaker.pickVoice(progress.voice)
    const synth = 'speechSynthesis' in window ? window.speechSynthesis : null
    const onVoices = () => speaker.pickVoice(loadProgress().voice)
    synth?.addEventListener?.('voiceschanged', onVoices)
    fetch(sitePath('audio/manifest.json'))
      .then((r) => (r.ok ? (r.json() as Promise<Manifest>) : null))
      .then((m) => m?.clips && speaker.setManifest(m))
      .catch(() => {})
    return () => {
      for (const e of touches) document.removeEventListener(e, unlock, { capture: true })
      synth?.removeEventListener?.('voiceschanged', onVoices)
    }
    // Once on start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const game = useMemo<Game>(
    () => ({ speaker, progress, updateProgress, fxLayer: () => fx.current }),
    [speaker, progress, updateProgress],
  )

  const goHome = useCallback(() => {
    speaker.stop()
    setScreen({ name: 'home' })
  }, [speaker])
  const play = (index: number, mode: 'normal' | 'review' = 'normal') =>
    setScreen({ name: 'play', index, mode })
  const index = screen.name === 'play' ? screen.index : -1
  const mode = screen.name === 'play' ? screen.mode : 'normal'
  const progressRef = useRef(progress)
  useEffect(() => {
    progressRef.current = progress
  }, [progress])

  const onNext = useCallback(() => {
    const i =
      mode === 'review'
        ? reviewWordIndex(words, index, progressRef.current)
        : nextWordIndex(words, index, progressRef.current)
    if (i === null) goHome()
    else setScreen({ name: 'play', index: i, mode })
  }, [index, mode, goHome])

  return (
    <GameContext value={game}>
      {screen.name === 'home' ? (
        <Home
          onPlay={() => {
            const i = words.findIndex((w) => !isDone(progress, w.id))
            play(i < 0 ? Math.floor(Math.random() * words.length) : i, 'normal')
          }}
          onReview={() => {
            const i = reviewWordIndex(words, -1, progress)
            if (i !== null) play(i, 'review')
          }}
          onWord={(i) => play(i, 'normal')}
          onRewards={() => setRewards(true)}
          onParents={() => setGateOpen(true)}
        />
      ) : (
        <Play key={`${screen.index}-${screen.mode}`} index={screen.index} onHome={goHome} onNext={onNext} />
      )}
      <ParentalGate
        open={gateOpen}
        onPass={() => {
          setGateOpen(false)
          setParents(true)
        }}
        onClose={() => setGateOpen(false)}
      />
      <ParentsDialog open={parents} onClose={() => setParents(false)} />
      <RewardsDialog open={rewards} onClose={() => setRewards(false)} />
      <div className="fx-layer" ref={fx} aria-hidden="true" />
    </GameContext>
  )
}
