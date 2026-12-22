import { useEffect, useRef, useState } from 'react'
import { useGame } from '../app/game'
import { playSfx } from '../audio/sfx'
import { categories, words, wordsIn, type CategoryId } from '../content'
import { trickyWords } from '../game/progress'
import { REWARDS, hasGoldYurt, nextReward, unlockedRewards } from '../game/rewards'
import { t } from '../lib/i18n'
import { activeProfile, countDone, isDone } from '../lib/storage'
import { STAR_URL, cssUrl, ornamentBandSvg } from '../pixel/svg'
import { Bota } from '../ui/Bota'
import { flash, reducedMotion } from '../ui/effects'
import { WordPicture } from '../ui/pictures'
import { Logo, SceneCanvas, Title } from '../ui/pixel'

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
  const tabs = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState<CategoryId>(categories[0].id)

  // The tab of the category on screen stays lit, and stays in view in the row of tabs.
  useEffect(() => {
    const box = scroller.current!
    box.scrollTo(0, 0)
    const sections = [...box.querySelectorAll<HTMLElement>('.level')]
    let id = 0
    const onScroll = () => {
      cancelAnimationFrame(id)
      id = requestAnimationFrame(() => {
        const line = box.getBoundingClientRect().top + (tabs.current?.offsetHeight ?? 0) + 60
        const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 4
        const on = atEnd
          ? sections[sections.length - 1]
          : (sections.filter((s) => s.getBoundingClientRect().top <= line).at(-1) ?? sections[0])
        setCurrent(on.dataset.cat as CategoryId)
      })
    }
    box.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(id)
      box.removeEventListener('scroll', onScroll)
    }
  }, [])
  useEffect(() => {
    const row = tabs.current
    const tab = row?.querySelector<HTMLElement>('.on')
    if (row && tab)
      row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' })
  }, [current])

  function goTo(id: CategoryId) {
    const box = scroller.current!
    const section = box.querySelector<HTMLElement>(`[data-cat="${id}"]`)!
    playSfx('tap')
    const top = section.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    box.scrollTo({
      top: top - (tabs.current?.offsetHeight ?? 0) - 4,
      behavior: reducedMotion() ? 'auto' : 'smooth',
    })
  }

  const total = countDone(
    progress,
    words.map((w) => w.id),
  )
  const tricky = trickyWords(words, progress)
  const unlocked = unlockedRewards(total).length
  const next = nextReward(total)
  const since = REWARDS[unlocked - 1]?.unlockAt ?? 0
  const towardsNext = next ? (total - since) / (next.unlockAt - since) : 1

  return (
    <section className="screen home" ref={scroller}>
      <header className="hero">
        <SceneCanvas goldYurt={hasGoldYurt(total)} />
        <div className="hero-in">
          <Logo />
          <div className="hero-title">
            <Title />
            <p className="sub">{str.subtitle}</p>
          </div>
          <Bota accessories={profile.accessories} />
          <div className="hero-actions">
            <button className="btn ochre big px next" onClick={onPlay}>
              {str.play}
            </button>
            {tricky.length > 0 && (
              <button className="btn ghost px" onClick={onReview}>
                {str.review} ({tricky.length})
              </button>
            )}
            <button
              className="btn ghost px gift"
              aria-label={`${str.rewardsBtn}: ${unlocked}/${REWARDS.length}`}
              onClick={onRewards}
            >
              <span aria-hidden="true">🎁</span>
              <span className="gift-bar" aria-hidden="true">
                <i style={{ transform: `scaleX(${towardsNext})` }} />
              </span>
              {unlocked}/{REWARDS.length}
            </button>
          </div>
        </div>
      </header>
      <div className="band" style={{ backgroundImage: BAND }} aria-hidden="true" />
      <nav className="tabs" ref={tabs} aria-label={str.categories}>
        {categories.map((c) => (
          <button
            key={c.id}
            className={`tab px ${c.id === current ? 'on' : ''}`}
            aria-current={c.id === current}
            onClick={() => goTo(c.id)}
          >
            <WordPicture word={wordsIn(c.id)[0]} />
            <span>{c.kk}</span>
          </button>
        ))}
      </nav>
      {categories.map((c) => {
        const list = wordsIn(c.id)
        return (
          <section className="level" key={c.id} data-cat={c.id}>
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
                  onClick={(e) => {
                    playSfx('tap')
                    flash(e.currentTarget, 'picked', 200)
                    onWord(words.indexOf(w))
                  }}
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
