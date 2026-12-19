import { useEffect, useRef, useState } from 'react'
import { useGame } from '../app/game'
import { t } from '../lib/i18n'

interface Challenge {
  question: string
  answer: number
}

function makeChallenge(): Challenge {
  const a = 4 + Math.floor(Math.random() * 6) // 4..9
  const b = 3 + Math.floor(Math.random() * 6) // 3..8
  return { question: `${a} + ${b} = ?`, answer: a + b }
}

/**
 * Simple arithmetic parental gate required for kids' apps (Google Play Designed for Families)
 * so toddlers cannot accidentally enter settings or reset progress.
 */
export function ParentalGate({
  open,
  onPass,
  onClose,
}: {
  open: boolean
  onPass: () => void
  onClose: () => void
}) {
  const { progress } = useGame()
  const str = t(progress.uiLang)
  const ref = useRef<HTMLDialogElement>(null)
  const [challenge, setChallenge] = useState<Challenge>(makeChallenge)
  const [value, setValue] = useState('')
  const [error, setError] = useState(false)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      setChallenge(makeChallenge())
      setValue('')
      setError(false)
      d.showModal()
    }
    if (!open && d.open) d.close()
  }, [open])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (Number.parseInt(value.trim(), 10) === challenge.answer) {
      onPass()
    } else {
      setError(true)
      setValue('')
      setChallenge(makeChallenge())
    }
  }

  return (
    <dialog ref={ref} className="px" onClose={onClose}>
      <form className="dlg" onSubmit={submit}>
        <h2>{str.gateTitle}</h2>
        <p>{str.gateHint}</p>
        <div className="gate-math">{challenge.question}</div>
        <input
          type="number"
          inputMode="numeric"
          className="gate-input"
          placeholder={str.gatePlaceholder}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError(false)
          }}
          autoFocus
        />
        {error && <p className="gate-err">{str.gateWrong}</p>}
        <div className="row">
          <button type="submit" className="btn ochre px">
            {str.gateSubmit}
          </button>
          <button type="button" className="btn ghost px" onClick={onClose}>
            {str.cancel}
          </button>
        </div>
      </form>
    </dialog>
  )
}
