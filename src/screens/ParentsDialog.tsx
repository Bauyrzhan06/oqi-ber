import { useEffect, useRef, useState } from 'react'
import { useGame } from '../app/game'
import { voiceLabel } from '../audio/clips'
import { rankVoices } from '../audio/voice'
import { words } from '../content'
import { trickyWords } from '../game/progress'
import { t } from '../lib/i18n'
import {
  activeProfile,
  addProfile,
  countDone,
  deleteProfile,
  resetDone,
  setAudioSettings,
  setDifficulty,
  setReadMode,
  setUiLang,
  switchProfile,
  type Difficulty,
  type ReadMode,
} from '../lib/storage'

export function ParentsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { speaker, progress, updateProgress } = useGame()
  const str = t(progress.uiLang)
  const profile = activeProfile(progress)
  const ref = useRef<HTMLDialogElement>(null)
  const [, redraw] = useState(0)
  const [reset, setReset] = useState<'idle' | 'armed' | 'done'>('idle')
  const [newName, setNewName] = useState('')

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      speaker.pickVoice(progress.voice)
      redraw((n) => n + 1)
      d.showModal()
    }
    if (!open && d.open) d.close()
    // Only when opening or closing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (reset !== 'armed') return
    const tmr = setTimeout(() => setReset('idle'), 3000)
    return () => clearTimeout(tmr)
  }, [reset])

  const voices = rankVoices(speaker.voices())
  const m = speaker.manifest
  const isRu = progress.uiLang === 'ru'
  const status: ['ok' | 'warn', string] =
    m && Object.keys(m.clips).length
      ? [
          'ok',
          isRu
            ? `Готовые записи: ${Object.keys(m.clips).length} шт. (голос ${voiceLabel(m.voice)}).`
            : `Дайын аудиожазбалар: ${Object.keys(m.clips).length} дана (${voiceLabel(m.voice)}).`,
        ]
      : {
          kk: [
            'ok',
            (isRu ? 'Казахский голос найден: ' : 'Қазақша дауыс табылды: ') + speaker.voice?.name,
          ] as ['ok', string],
          ru: [
            'warn',
            isRu
              ? 'Казахского голоса нет. Звучит русский голос, специфические буквы произносятся приблизительно.'
              : 'Құрылғыда қазақша дауыс жоқ. Орыс дауысы қолданылады.',
          ] as ['warn', string],
          other: ['warn', `${speaker.voice?.lang}`] as ['warn', string],
          none: [
            'warn',
            isRu ? 'Синтез речи недоступен. Игра работает без озвучки.' : 'Сөйлеу синтезі қолжетімсіз.',
          ] as ['warn', string],
        }[speaker.mode]

  const doneCount = countDone(
    progress,
    words.map((w) => w.id),
  )
  const trickyCount = trickyWords(words, progress).length

  return (
    <dialog ref={ref} className="px" onClose={onClose}>
      <div className="dlg">
        <div className="dlg-head">
          <h2>{str.parentsTitle}</h2>
          <div className="seg-group" role="group" aria-label={str.langLabel}>
            <button
              type="button"
              className={`seg ${progress.uiLang === 'kk' ? 'active' : ''}`}
              onClick={() => updateProgress((p) => setUiLang(p, 'kk'))}
            >
              ҚАЗ
            </button>
            <button
              type="button"
              className={`seg ${progress.uiLang === 'ru' ? 'active' : ''}`}
              onClick={() => updateProgress((p) => setUiLang(p, 'ru'))}
            >
              РУС
            </button>
          </div>
        </div>
        <p>{str.parentsDesc(words.length)}</p>

        {/* Profiles */}
        <label>{str.profilesTitle}</label>
        <div className="profile-list">
          {progress.profiles.map((pr) => (
            <div key={pr.id} className={`profile-chip ${pr.id === profile.id ? 'active' : ''}`}>
              <button
                type="button"
                className="profile-pick"
                onClick={() => {
                  updateProgress((p) => switchProfile(p, pr.id))
                  setReset('idle')
                }}
              >
                <span>{pr.avatar}</span> {pr.name}
              </button>
              {progress.profiles.length > 1 && (
                <button
                  type="button"
                  className="profile-del"
                  aria-label={str.deleteProfile}
                  onClick={() => updateProgress((p) => deleteProfile(p, pr.id))}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="row compact">
          <input
            type="text"
            className="text-input"
            maxLength={16}
            placeholder={str.newProfilePlaceholder}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button
            type="button"
            className="btn ghost px"
            onClick={() => {
              if (!newName.trim()) return
              updateProgress((p) => addProfile(p, newName))
              setNewName('')
            }}
          >
            {str.addProfile}
          </button>
        </div>
        <p className="note">{str.profileStats(doneCount, trickyCount)}</p>

        {/* Difficulty */}
        <label>{str.difficultyTitle}</label>
        <div className="choice-stack">
          {(
            [
              ['easy', str.diffEasy],
              ['medium', str.diffMedium],
              ['hard', str.diffHard],
            ] as [Difficulty, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`opt-btn ${profile.difficulty === id ? 'active' : ''}`}
              onClick={() => updateProgress((p) => setDifficulty(p, id))}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Read mode */}
        <label>{str.readModeTitle}</label>
        <div className="seg-group full">
          {(
            [
              ['syllables', str.modeSyllables],
              ['letters', str.modeLetters],
            ] as [ReadMode, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`seg ${profile.readMode === id ? 'active' : ''}`}
              onClick={() => updateProgress((p) => setReadMode(p, id))}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Audio */}
        <label>{str.audioTitle}</label>
        <div className="audio-box">
          <label className="check-row">
            <input
              type="checkbox"
              checked={progress.audio.sfx}
              onChange={(e) => updateProgress((p) => setAudioSettings(p, { sfx: e.target.checked }))}
            />
            <span>{str.sfxToggle}</span>
          </label>
          <div className="slider-row">
            <span>{str.voiceVol}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={progress.audio.voiceVolume}
              onChange={(e) =>
                updateProgress((p) => setAudioSettings(p, { voiceVolume: Number(e.target.value) }))
              }
            />
          </div>
          <div className="slider-row">
            <span>{str.sfxVol}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              disabled={!progress.audio.sfx}
              value={progress.audio.sfxVolume}
              onChange={(e) =>
                updateProgress((p) => setAudioSettings(p, { sfxVolume: Number(e.target.value) }))
              }
            />
          </div>
        </div>

        <div className={`voice-status ${status[0]}`}>{status[1]}</div>
        <label htmlFor="voiceSel">{str.voiceLabel}</label>
        <select
          id="voiceSel"
          disabled={!voices.length}
          value={progress.voice}
          onChange={(e) => {
            const uri = e.target.value
            updateProgress((p) => ({ ...p, voice: uri }))
            speaker.pickVoice(uri)
            redraw((n) => n + 1)
          }}
        >
          {voices.length ? (
            voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))
          ) : (
            <option value="">{str.noVoices}</option>
          )}
        </select>

        <div className="row">
          <button
            type="button"
            className="btn ghost px"
            onClick={() => void speaker.speak('Сәлем! Мен Ботамын. Бірге оқиық!')}
          >
            {str.testVoice}
          </button>
          <button
            type="button"
            className="btn ghost px"
            onClick={() => {
              if (reset !== 'armed') return setReset('armed')
              updateProgress(resetDone)
              setReset('done')
            }}
          >
            {reset === 'armed' ? str.resetArmed : reset === 'done' ? str.resetDone : str.resetProgress}
          </button>
        </div>
        <p className="note">{str.voiceNote}</p>
        <div className="row">
          <button type="button" className="btn ochre px" onClick={onClose}>
            {str.close}
          </button>
        </div>
      </div>
    </dialog>
  )
}
