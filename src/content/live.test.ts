import { describe, expect, it, vi } from 'vitest'
import { words } from './index'
import { VOWELS, LETTER_SAY } from './letters'
import {
  CACHE_KEY,
  NEW_CATEGORY,
  REFRESH_MS,
  REVIEWED,
  cachedWords,
  fetchLive,
  liveQuery,
  matchReviewed,
  parseResults,
  refreshWords,
  type LiveItem,
} from './live'

const ACTS = ['fly', 'walk', 'bounce', 'grow', 'spin', 'swim', 'wobble', 'glow']
const KAZAKH = new Set([...VOWELS, ...Object.keys(LETTER_SAY)])

/** A SPARQL JSON answer, as Wikidata sends it. */
function answer(rows: { qid: string; kk?: string; emoji?: string }[]) {
  return {
    head: { vars: ['item', 'kk', 'emoji'] },
    results: {
      bindings: rows.map((r) => ({
        item: { type: 'uri', value: `http://www.wikidata.org/entity/${r.qid}` },
        ...(r.kk ? { kk: { 'xml:lang': 'kk', type: 'literal', value: r.kk } } : {}),
        ...(r.emoji ? { emoji: { type: 'literal', value: r.emoji } } : {}),
      })),
    },
  }
}

/** Every reviewed word, labelled exactly as reviewed. */
const ALL_MATCH = answer(REVIEWED.map((r) => ({ qid: r.qid, kk: r.word })))

function memoryStore(init: Record<string, string> = {}) {
  const data = { ...init }
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => {
      data[k] = v
    },
  }
}

function okFetch(json: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(json), { status: 200 })) as unknown as typeof fetch
}

describe('content/wikidata.json', () => {
  it('has a category of its own', () => {
    expect(NEW_CATEGORY.id).toBe('new')
    expect(NEW_CATEGORY.kk).toBeTruthy()
  })

  it('has unique items and words, none already bundled', () => {
    expect(new Set(REVIEWED.map((r) => r.qid)).size).toBe(REVIEWED.length)
    expect(new Set(REVIEWED.map((r) => r.word)).size).toBe(REVIEWED.length)
    const bundled = new Set(words.map((w) => w.word))
    for (const r of REVIEWED) expect(bundled.has(r.word), r.word).toBe(false)
  })

  describe.each(REVIEWED)('$qid ($word)', (r) => {
    it('is a lowercase Kazakh word the tiles can spell', () => {
      expect(r.qid).toMatch(/^Q\d+$/)
      expect(r.word).toBe(r.word.toLowerCase())
      for (const c of r.word) expect(KAZAKH.has(c), c).toBe(true)
    })

    it('has an act, an emoji and a sentence with the word in braces', () => {
      expect(ACTS).toContain(r.act)
      expect(r.emoji).toBeTruthy()
      expect(r.sentence.match(/[{}]/g)).toEqual(['{', '}'])
      expect(/\{([^{}]+)\}/.exec(r.sentence)?.[1].toLowerCase()).toBe(r.word)
    })
  })
})

describe('liveQuery', () => {
  it('asks about exactly the reviewed items', () => {
    const q = liveQuery()
    for (const r of REVIEWED) expect(q).toContain(`wd:${r.qid} `)
    expect(q).toContain('LANG(?kk) = "kk"')
  })
})

describe('parseResults', () => {
  it('groups labels and emoji by item', () => {
    const items = parseResults(
      answer([
        { qid: 'Q144', kk: 'ит', emoji: '🐶' },
        { qid: 'Q144', kk: 'ит', emoji: '🐕' },
        { qid: 'Q146' },
      ]),
    )
    expect(items).toEqual([
      { qid: 'Q144', labels: ['ит'], emoji: ['🐶', '🐕'] },
      { qid: 'Q146', labels: [], emoji: [] },
    ])
  })

  it('throws on something that is not a SPARQL answer', () => {
    expect(() => parseResults(null)).toThrow()
    expect(() => parseResults({ error: 'busy' })).toThrow()
    expect(() => parseResults('<html>')).toThrow()
  })

  it('skips rows without a proper item', () => {
    expect(parseResults({ results: { bindings: [{}, { item: { value: 'x' } }] } })).toEqual([])
  })
})

describe('matchReviewed', () => {
  const r = REVIEWED[0]

  it('turns matching items into words of the new category', () => {
    const [w] = matchReviewed([{ qid: r.qid, labels: [r.word], emoji: ['🙂'] }])
    expect(w).toMatchObject({ id: `wd${r.qid}`, word: r.word, category: 'new', emoji: '🙂', act: r.act })
    expect(w.sentence).toBe(r.sentence)
  })

  it('ignores case and stray spaces in the label', () => {
    const label = ` ${r.word[0].toUpperCase()}${r.word.slice(1)} `
    expect(matchReviewed([{ qid: r.qid, labels: [label], emoji: [] }])).toHaveLength(1)
  })

  it('uses the reviewed emoji when Wikidata has none', () => {
    expect(matchReviewed([{ qid: r.qid, labels: [r.word], emoji: [] }])[0].emoji).toBe(r.emoji)
  })

  it('hides a word whose label changed or is missing', () => {
    expect(matchReviewed([{ qid: r.qid, labels: [r.word + 'лар'], emoji: [] }])).toEqual([])
    expect(matchReviewed([{ qid: r.qid, labels: [], emoji: [] }])).toEqual([])
    expect(matchReviewed([])).toEqual([])
  })

  it('never shows an item that was not reviewed', () => {
    const extra: LiveItem = { qid: 'Q999999999', labels: ['жаман'], emoji: [] }
    expect(matchReviewed([extra])).toEqual([])
  })

  it('keeps the reviewed order', () => {
    const items = parseResults(ALL_MATCH).reverse()
    expect(matchReviewed(items).map((w) => w.word)).toEqual(REVIEWED.map((x) => x.word))
  })
})

describe('fetchLive', () => {
  it('sends the query to Wikidata and reads the answer', async () => {
    const f = okFetch(ALL_MATCH)
    const items = await fetchLive(f)
    expect(items).toHaveLength(REVIEWED.length)
    const [url, init] = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit]
    expect(url.startsWith('https://query.wikidata.org/sparql?')).toBe(true)
    expect(new URL(url).searchParams.get('query')).toBe(liveQuery())
    expect((init.headers as Record<string, string>).Accept).toBe('application/sparql-results+json')
  })

  it('rejects when Wikidata is busy', async () => {
    const f = vi.fn(async () => new Response('slow down', { status: 429 })) as unknown as typeof fetch
    await expect(fetchLive(f)).rejects.toThrow('429')
  })
})

describe('cache', () => {
  const now = 1_800_000_000_000

  it('shows nothing on a first visit with no network', async () => {
    const store = memoryStore()
    expect(cachedWords(store)).toEqual([])
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    expect(await refreshWords({ fetchFn: offline, store, now })).toBeNull()
    expect(store.data[CACHE_KEY]).toBeUndefined()
  })

  it('saves a good answer and shows it next time, even offline', async () => {
    const store = memoryStore()
    const fresh = await refreshWords({ fetchFn: okFetch(ALL_MATCH), store, now })
    expect(fresh).toHaveLength(REVIEWED.length)
    expect(cachedWords(store)).toEqual(fresh)
  })

  it('does not ask again within a day', async () => {
    const store = memoryStore()
    await refreshWords({ fetchFn: okFetch(ALL_MATCH), store, now })
    const f = okFetch(ALL_MATCH)
    expect(await refreshWords({ fetchFn: f, store, now: now + REFRESH_MS - 1 })).toBeNull()
    expect(f).not.toHaveBeenCalled()
    expect(await refreshWords({ fetchFn: f, store, now: now + REFRESH_MS })).toHaveLength(REVIEWED.length)
  })

  it('keeps the old words when a refresh fails', async () => {
    const store = memoryStore()
    await refreshWords({ fetchFn: okFetch(ALL_MATCH), store, now })
    const bad = okFetch({ oops: true })
    expect(await refreshWords({ fetchFn: bad, store, now: now + REFRESH_MS })).toBeNull()
    expect(cachedWords(store)).toHaveLength(REVIEWED.length)
  })

  it('ignores a corrupt cache', () => {
    expect(cachedWords(memoryStore({ [CACHE_KEY]: '{not json' }))).toEqual([])
    expect(cachedWords(memoryStore({ [CACHE_KEY]: '{"at":1,"items":[{"qid":5}]}' }))).toEqual([])
  })
})
