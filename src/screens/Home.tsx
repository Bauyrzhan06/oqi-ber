import { useEffect, useRef } from 'react'
import { useGame } from '../app/game'
import { categories, words, wordsIn } from '../content'
import { trickyWords } from '../game/progress'
import { REWARDS, unlockedRewards } from '../game/rewards'
import { t } from '../lib/i18n'
import { activeProfile, countDone, isDone } from '../lib/storage'
import { STAR_URL, cssUrl, ornamentBandSvg } from '../pixel/svg'
import { WordPicture } from '../ui/pictures'
import { Logo, SceneCanvas } from '../ui/pixel'

const CARD_COLORS = ['var(--cream-hi)', 'var(--sand)', '#F6D3C2', '#CDE7DF']
const BAND = cssUrl(ornamentBandSvg())

export function Home({
  onPlay,
  onReview,
  onWord,
  onRewards,
  onParents,
}: {
  onPlay: () => void
  onReview: () => void
  onWord: (index: number) => void
  onRewards: () => void
  onParents: () => void
}) {
  const { progress } = useGame()
  const str = t(progress.uiLang)
  const profile = activeProfile(progress)
  const scroller = useRef<HTMLElement>(null)
  useEffect(() => {
    scroller.current?.scrollTo(0, 0)
  }, [])
  const total = countDone(
    progress,
    words.map((w) => w.id),
  )
  const tricky = trickyWords(words, progress)
  const unlocked = unlockedRewards(total).length

  return (
    <section className="screen home" ref={scroller}>
      <header className="hero">
        <SceneCanvas />
        <div className="hero-in">
          <Logo />
          <div>
            <h1>
              ОҚИ
              <br />
              БЕР<em>!</em>
            </h1>
            <p className="sub">{str.subtitle}</p>
            <div className="hero-actions">
              <button className="btn ochre big px" onClick={onPlay}>
                {str.play}
              </button>
              {tricky.length > 0 && (
                <button className="btn ghost px" onClick={onReview}>
                  {str.review} ({tricky.length})
                </button>
              )}
              <button className="btn ghost px" onClick={onRewards}>
                🎁 {unlocked}/{REWARDS.length}
              </button>
            </div>
          </div>
        </div>
      </header>
      <div className="band" style={{ backgroundImage: BAND }} aria-hidden="true" />
      {categories.map((c) => {
        const list = wordsIn(c.id)
        return (
          <section className="level" key={c.id}>
            <h2>
              {c.kk.toUpperCase()} {progress.uiLang === 'ru' && <span>{c.ru}</span>}
              <span className="cat-count">
                {countDone(
                  progress,
                  list.map((w) => w.id),
                )}
                /{list.length}
              </span>
            </h2>
            <div className="grid">
              {list.map((w, k) => (
                <button
                  key={w.id}
                  className={`card px ${isDone(progress, w.id) ? 'done' : ''}`}
                  style={{ '--bgc': CARD_COLORS[k % CARD_COLORS.length] } as React.CSSProperties}
                  aria-label={w.word}
                  onClick={() => onWord(words.indexOf(w))}
                >
                  <img className="star pixelated" src={STAR_URL} alt="" />
                  <WordPicture word={w} />
                  <span className="w">{w.word}</span>
                </button>
              ))}
            </div>
          </section>
        )
      })}
      <footer className="home-foot">
        <span>
          {profile.avatar} {profile.name} · {str.readCount(total, words.length)}
        </span>
        <div className="foot-btns">
          <button className="btn ghost px" onClick={onRewards}>
            🎁 {str.rewardsBtn}
          </button>
          <button className="btn ghost px" onClick={onParents}>
            🔒 {str.parentsBtn}
          </button>
        </div>
      </footer>
    </section>
  )
}
