import { useEffect, useRef, useState } from 'react'
import { voiceLabel } from '../audio/clips'
import { rankVoices } from '../audio/voice'
import { resetDone } from '../lib/storage'
import { useGame } from '../app/game'

/** Voice settings and progress reset, for parents. */
export function ParentsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { speaker, progress, updateProgress, library } = useGame()
  const { words } = library
  const fromWikidata = words.filter((w) => w.category === 'new').length
  const ref = useRef<HTMLDialogElement>(null)
  const [, redraw] = useState(0)
  const [reset, setReset] = useState<'idle' | 'armed' | 'done'>('idle')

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
    const t = setTimeout(() => setReset('idle'), 3000)
    return () => clearTimeout(t)
  }, [reset])

  const voices = rankVoices(speaker.voices())
  const m = speaker.manifest
  const status: ['ok' | 'warn', string] =
    m && Object.keys(m.clips).length
      ? [
          'ok',
          `Слова, буквы и предложения звучат из готовых записей (${Object.keys(m.clips).length} шт., голос ${voiceLabel(m.voice)}). Голос ниже нужен только для того, чего нет в записях.`,
        ]
      : {
          kk: ['ok', 'Казахский голос найден: ' + speaker.voice?.name] as ['ok', string],
          ru: [
            'warn',
            'Казахского голоса на этом устройстве нет. Пока звучит русский голос, поэтому Ә Ғ Қ Ң Ө Ұ Ү Һ І произносятся приблизительно.',
          ] as ['warn', string],
          other: [
            'warn',
            `Выбран голос другого языка (${speaker.voice?.lang}). Казахские буквы могут звучать неточно.`,
          ] as ['warn', string],
          none: [
            'warn',
            speaker.hasSpeechSynthesis
              ? 'Голоса синтеза речи не найдены. Игра работает, но без озвучки слов.'
              : 'Браузер не поддерживает синтез речи. Игра работает без озвучки слов.',
          ] as ['warn', string],
        }[speaker.mode]

  return (
    <dialog ref={ref} className="px" onClose={onClose}>
      <div className="dlg">
        <h2>Для родителей</h2>
        <p>
          Прототип «Оқи бер»: {words.length} слов, два шага. Слово появляется целиком, буквы разлетаются,
          ребёнок собирает его снова и затем вставляет в предложение. Гласные красные, согласные синие, как в
          казахском «Әліппе».
        </p>
        {fromWikidata > 0 && (
          <p>
            «Жаңа сөздер»: {fromWikidata} слов, проверенных вручную и сверенных с{' '}
            <a href="https://www.wikidata.org/" target="_blank" rel="noreferrer">
              Wikidata
            </a>
            . Без интернета показываются последние загруженные.
          </p>
        )}
        <div className={`voice-status ${status[0]}`}>{status[1]}</div>
        <label htmlFor="voiceSel">Голос озвучки</label>
        <select
          id="voiceSel"
          disabled={!voices.length}
          value={speaker.voice?.voiceURI ?? ''}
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
            <option value="">Нет доступных голосов</option>
          )}
        </select>
        <div className="row">
          <button
            className="btn ghost px"
            onClick={() => void speaker.speak('Сәлем! Мен Ботамын. Бірге оқиық!')}
          >
            Проверить голос
          </button>
          <button
            className="btn ghost px"
            onClick={() => {
              if (reset !== 'armed') return setReset('armed')
              updateProgress(resetDone)
              setReset('done')
            }}
          >
            {reset === 'armed'
              ? 'Нажмите ещё раз для сброса'
              : reset === 'done'
                ? 'Прогресс сброшен'
                : 'Сбросить прогресс'}
          </button>
        </div>
        <p className="note">
          Если для фразы нет готовой записи, звучит синтез речи устройства. В версии для детей все записи
          заменят голосом диктора-носителя языка.
        </p>
        <div className="row">
          <button className="btn ochre px" onClick={onClose}>
            Закрыть
          </button>
        </div>
      </div>
    </dialog>
  )
}
