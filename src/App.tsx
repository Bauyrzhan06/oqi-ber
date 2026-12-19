import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameContext, type Game } from './app/game'
import type { Manifest } from './audio/clips'
import { Speaker } from './audio/speaker'
import { words } from './content'
import { nextWordIndex } from './game/progress'
import { sitePath } from './lib/paths'
import { loadProgress, saveProgress, isDone, type Progress } from './lib/storage'
import { cssUrl, wallpaperSvg } from './pixel/svg'
import { Home } from './screens/Home'
import { ParentsDialog } from './screens/ParentsDialog'
import { Play } from './screens/Play'

type Screen = { name: 'home' } | { name: 'play'; index: number }

export default function App() {
  const speaker = useMemo(() => new Speaker({ resolve: sitePath }), [])
  const [progress, setProgress] = useState<Progress>(() => loadProgress())
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const [parents, setParents] = useState(false)
  const fx = useRef<HTMLDivElement>(null)

  const updateProgress = useCallback((f: (p: Progress) => Progress) => {
    setProgress((p) => {
      const n = f(p)
      saveProgress(n)
      return n
    })
  }, [])

  useEffect(() => {
    document.body.style.backgroundImage = cssUrl(wallpaperSvg())
    document.body.style.backgroundSize = '120px 72px'
    // Browsers only allow sound after a tap.
    const unlock = () => speaker.unlock()
    document.addEventListener('pointerdown', unlock, { capture: true, once: true })
    speaker.pickVoice(progress.voice)
    const synth = 'speechSynthesis' in window ? window.speechSynthesis : null
    const onVoices = () => speaker.pickVoice(loadProgress().voice)
    synth?.addEventListener?.('voiceschanged', onVoices)
    fetch(sitePath('audio/manifest.json'))
      .then((r) => (r.ok ? (r.json() as Promise<Manifest>) : null))
      .then((m) => m?.clips && speaker.setManifest(m))
      .catch(() => {})
    return () => {
      document.removeEventListener('pointerdown', unlock, { capture: true })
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
  const play = (index: number) => setScreen({ name: 'play', index })
  const index = screen.name === 'play' ? screen.index : -1
  const progressRef = useRef(progress)
  useEffect(() => {
    progressRef.current = progress
  }, [progress])
  const onNext = useCallback(() => {
    const i = nextWordIndex(words, index, progressRef.current)
    if (i === null) goHome()
    else setScreen({ name: 'play', index: i })
  }, [index, goHome])

  return (
    <GameContext value={game}>
      {screen.name === 'home' ? (
        <Home
          onPlay={() => {
            const i = words.findIndex((w) => !isDone(progress, w.id))
            play(i < 0 ? Math.floor(Math.random() * words.length) : i)
          }}
          onWord={play}
          onParents={() => setParents(true)}
        />
      ) : (
        <Play key={screen.index} index={screen.index} onHome={goHome} onNext={onNext} />
      )}
      <ParentsDialog open={parents} onClose={() => setParents(false)} />
      <div className="fx-layer" ref={fx} aria-hidden="true" />
    </GameContext>
  )
}
