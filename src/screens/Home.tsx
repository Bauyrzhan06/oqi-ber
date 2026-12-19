import { useEffect, useRef } from 'react'
import { categories, words, wordsIn } from '../content'
import { countDone, isDone } from '../lib/storage'
import { useGame } from '../app/game'
import { ornamentBandSvg, cssUrl, STAR_URL, titleSvg } from '../pixel/svg'
import { WordPicture } from '../ui/pictures'
import { Logo, SceneCanvas } from '../ui/pixel'

const CARD_COLORS = ['var(--cream-hi)', 'var(--sand)', '#F6D3C2', '#CDE7DF']
const BAND = cssUrl(ornamentBandSvg())
const TITLE = titleSvg([{ text: 'ОҚИ' }, { text: 'БЕР!', colors: { 3: 'var(--color-ochre)' } }])

export function Home({
  onPlay,
  onWord,
  onParents,
}: {
  onPlay: () => void
  onWord: (index: number) => void
  onParents: () => void
}) {
  const { progress } = useGame()
  const scroller = useRef<HTMLElement>(null)
  useEffect(() => {
    scroller.current?.scrollTo(0, 0)
  }, [])
  const total = countDone(
    progress,
    words.map((w) => w.id),
  )

  return (
    <section className="screen home" ref={scroller}>
      <header className="hero">
        <SceneCanvas />
        <div className="hero-in">
          <Logo />
          <div>
            <h1>
              <span className="sr-only">Оқи бер!</span>
              <span dangerouslySetInnerHTML={{ __html: TITLE }} />
            </h1>
            <p className="sub">Әріп жина, сөз оқы</p>
            <br />
            <button className="btn ochre big px" onClick={onPlay}>
              ▶ ОЙНАУ
            </button>
          </div>
        </div>
      </header>
      <div className="band" style={{ backgroundImage: BAND }} aria-hidden="true" />
      {categories.map((c) => {
        const list = wordsIn(c.id)
        return (
          <section className="level" key={c.id}>
            <h2>
              {c.kk.toUpperCase()} <span>{c.ru}</span>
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
          Оқылды: {total} / {words.length}
        </span>
        <button className="btn ghost px" onClick={onParents}>
          Ата-анаға · для родителей
        </button>
      </footer>
    </section>
  )
}
