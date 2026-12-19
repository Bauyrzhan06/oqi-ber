import { categories, wordsIn, type Word } from './content'

/* Pictures are bundled by Vite, so they work in `npm run build` and later inside Capacitor. */
const pictures = import.meta.glob<string>('/assets/words/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

function pictureOf(word: Word): string | undefined {
  return pictures[`/assets/words/${word.id}.svg`]
}

const CARD_COLORS = ['bg-cream-hi', 'bg-sand', 'bg-[#F6D3C2]', 'bg-[#CDE7DF]']

/**
 * Step 1 placeholder: the home screen's word list, rendered from the typed content.
 * The real screens are ported in the next steps; until then the full game is in legacy/index.html.
 */
export default function App() {
  return (
    <main className="mx-auto max-w-5xl p-4">
      <header className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-pixel text-2xl text-brown">ОҚИ БЕР</h1>
        <a className="px-box bg-ochre px-3 py-1 font-bold" href="./legacy/">
          ▶ Ойнау (ескі нұсқа)
        </a>
      </header>

      {categories.map((c) => {
        const list = wordsIn(c.id)
        return (
          <section key={c.id} className="mb-8">
            <h2 className="mb-3 text-xl font-extrabold uppercase text-brown">
              {c.kk} <span className="text-base font-semibold normal-case text-muted">{c.ru}</span>
              <span className="ml-2 text-base text-muted">{list.length}</span>
            </h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-4">
              {list.map((w, k) => {
                const src = pictureOf(w)
                return (
                  <div
                    key={w.id}
                    className={`px-box flex flex-col items-center gap-1 p-2 ${CARD_COLORS[k % CARD_COLORS.length]}`}
                  >
                    {src ? (
                      <img className="pixelated size-16" src={src} alt="" />
                    ) : (
                      <span className="text-5xl">{w.emoji}</span>
                    )}
                    <span className="font-read text-lg">{w.word}</span>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </main>
  )
}
