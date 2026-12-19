import { useEffect, useRef } from 'react'
import { useGame } from '../app/game'
import { words } from '../content'
import { REWARDS, nextReward } from '../game/rewards'
import { t } from '../lib/i18n'
import { activeProfile, countDone, toggleAccessory } from '../lib/storage'
import { Bota } from '../ui/pixel'

export function RewardsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { progress, updateProgress } = useGame()
  const str = t(progress.uiLang)
  const profile = activeProfile(progress)
  const doneCount = countDone(
    progress,
    words.map((w) => w.id),
  )
  const next = nextReward(doneCount)
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog ref={ref} className="px" onClose={onClose}>
      <div className="dlg">
        <h2>{str.rewardsTitle}</h2>
        <div className="rewards-preview">
          <Bota mood="happy" moodKey={profile.accessories.length} accessories={profile.accessories} />
          <p>{str.rewardsHint(doneCount, next?.unlockAt ?? null)}</p>
        </div>
        <div className="rewards-grid">
          {REWARDS.map((r) => {
            const unlocked = doneCount >= r.unlockAt
            const equipped = profile.accessories.includes(r.id)
            return (
              <button
                key={r.id}
                type="button"
                disabled={!unlocked || !r.wearable}
                className={`reward-card px ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}`}
                onClick={() => updateProgress((p) => toggleAccessory(p, r.id))}
              >
                <span className="reward-ico" aria-hidden="true">
                  {unlocked ? r.emoji : '🔒'}
                </span>
                <span className="reward-name">{progress.uiLang === 'ru' ? r.ru : r.kk}</span>
                <span className="reward-meta">
                  {!unlocked
                    ? str.lockedAt(r.unlockAt)
                    : r.wearable
                      ? equipped
                        ? str.equipped
                        : str.equip
                      : '★'}
                </span>
              </button>
            )
          })}
        </div>
        <div className="row">
          <button className="btn ochre px" onClick={onClose}>
            {str.close}
          </button>
        </div>
      </div>
    </dialog>
  )
}
