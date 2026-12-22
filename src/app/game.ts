import { createContext, useContext } from 'react'
import type { Speaker } from '../audio/speaker'
import type { Progress } from '../lib/storage'
import type { BotaMood } from '../ui/Bota'

/** What every screen needs: the voice, saved progress and the fixed layer for confetti. */
export interface Game {
  speaker: Speaker
  progress: Progress
  updateProgress: (f: (p: Progress) => Progress) => void
  fxLayer: () => HTMLElement | null
}

export const GameContext = createContext<Game | null>(null)

export function useGame(): Game {
  const g = useContext(GameContext)
  if (!g) throw new Error('useGame outside <GameContext>')
  return g
}

/** What the play screen gives the word and sentence stages. */
export interface StageControls {
  /** Text in Бота's speech bubble. */
  say: (text: string) => void
  bota: (mood: BotaMood) => void
  /** Бота watches this point of the screen; null lets the eyes wander again. */
  look: (at: { x: number; y: number } | null) => void
  /** Hides Бота from her corner while she runs across the stage. */
  botaAway: (on: boolean) => void
  /** Shows the ochre button in the corner; null hides it. */
  setNext: (next: { label: string; action: () => void } | null) => void
  /** The stage registers what the speaker button should read. */
  onListen: (read: () => void) => void
}
