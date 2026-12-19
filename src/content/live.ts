import type { KeyValueStore } from '../lib/storage'
import type { Act, Category, Fx, Word } from './types'
import data from './wikidata.json'

/**
 * Words from Wikidata, shown in their own "Жаңа сөздер" category.
 *
 * src/content/wikidata.json is the reviewed list: each entry names a Wikidata item and the exact
 * Kazakh word, emoji and sentence a person checked. At startup the game asks Wikidata for those
 * items and shows a word only while Wikidata's Kazakh label still matches the reviewed spelling,
 * so an edit there can hide a word but never put an unchecked one in front of a child.
 *
 * The last good answer is kept in localStorage, so the category works offline after the first
 * visit. With no answer at all the category is simply not shown; the bundled words never depend
 * on the network. tools/wikidata_words.py finds candidates to add to the list.
 */

export interface Reviewed {
  /** Wikidata item id, e.g. "Q144" for dog. */
  qid: string
  /** The word as it must appear in Wikidata's Kazakh label (compared lowercase). */
  word: string
  /** Used when Wikidata has no emoji (P487) for the item. */
  emoji: string
  act: Act
  fx?: Fx
  sentence: string
}

export const NEW_CATEGORY = data.category as Category
export const REVIEWED = data.words as Reviewed[]

export const SPARQL_URL = 'https://query.wikidata.org/sparql'
export const CACHE_KEY = 'oqiber.wikidata.v1'
/** Ask Wikidata again only after this long, to go easy on a free service. */
export const REFRESH_MS = 24 * 60 * 60 * 1000
const TIMEOUT_MS = 10_000

/** What Wikidata says about one item. */
export interface LiveItem {
  qid: string
  /** Kazakh labels (an item has one, but the query can return more). */
  labels: string[]
  emoji: string[]
}

export interface Cached {
  /** Date.now() of the answer. */
  at: number
  items: LiveItem[]
}

export function liveQuery(reviewed: readonly Reviewed[] = REVIEWED): string {
  const values = reviewed.map((r) => `wd:${r.qid}`).join(' ')
  return (
    `SELECT ?item ?kk ?emoji WHERE { VALUES ?item { ${values} } ` +
    `OPTIONAL { ?item rdfs:label ?kk . FILTER(LANG(?kk) = "kk") } ` +
    `OPTIONAL { ?item wdt:P487 ?emoji } }`
  )
}

/** Reads a SPARQL JSON answer. Throws if it doesn't look like one. */
export function parseResults(json: unknown): LiveItem[] {
  const rows = (json as { results?: { bindings?: unknown } } | null)?.results?.bindings
  if (!Array.isArray(rows)) throw new Error('Not a SPARQL answer')
  const byQid = new Map<string, LiveItem>()
  for (const row of rows as Record<string, { value?: unknown } | undefined>[]) {
    const uri = row.item?.value
    if (typeof uri !== 'string') continue
    const qid = uri.slice(uri.lastIndexOf('/') + 1)
    if (!/^Q\d+$/.test(qid)) continue
    const item = byQid.get(qid) ?? { qid, labels: [], emoji: [] }
    byQid.set(qid, item)
    const kk = row.kk?.value
    const emoji = row.emoji?.value
    if (typeof kk === 'string' && !item.labels.includes(kk)) item.labels.push(kk)
    if (typeof emoji === 'string' && !item.emoji.includes(emoji)) item.emoji.push(emoji)
  }
  return [...byQid.values()]
}

/** The reviewed words whose Wikidata label still matches, in the reviewed order. */
export function matchReviewed(items: readonly LiveItem[], reviewed: readonly Reviewed[] = REVIEWED): Word[] {
  const byQid = new Map(items.map((i) => [i.qid, i]))
  return reviewed.flatMap((r): Word[] => {
    const item = byQid.get(r.qid)
    if (!item?.labels.some((l) => l.trim().toLowerCase() === r.word)) return []
    return [
      {
        id: `wd${r.qid}`,
        word: r.word,
        category: NEW_CATEGORY.id,
        emoji: item.emoji[0] ?? r.emoji,
        act: r.act,
        ...(r.fx ? { fx: r.fx } : {}),
        sentence: r.sentence,
      },
    ]
  })
}

function defaultStore(): KeyValueStore | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

export function loadCached(store: KeyValueStore | undefined = defaultStore()): Cached | null {
  try {
    const raw = JSON.parse(store?.getItem(CACHE_KEY) ?? 'null') as Partial<Cached> | null
    if (raw && typeof raw.at === 'number' && Array.isArray(raw.items)) {
      return { at: raw.at, items: raw.items.filter(isItem) }
    }
  } catch {
    // Corrupt cache: ignore it.
  }
  return null
}

function isItem(x: unknown): x is LiveItem {
  const i = x as LiveItem
  return (
    !!i &&
    typeof i.qid === 'string' &&
    Array.isArray(i.labels) &&
    i.labels.every((l) => typeof l === 'string') &&
    Array.isArray(i.emoji) &&
    i.emoji.every((e) => typeof e === 'string')
  )
}

export function saveCached(items: LiveItem[], now = Date.now(), store = defaultStore()): void {
  try {
    store?.setItem(CACHE_KEY, JSON.stringify({ at: now, items } satisfies Cached))
  } catch {
    // Storage full or blocked: the words still show until the page closes.
  }
}

/** Asks Wikidata about the reviewed items. Rejects on a network error, a timeout or a bad answer. */
export async function fetchLive(
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
  signal?: AbortSignal,
  reviewed: readonly Reviewed[] = REVIEWED,
): Promise<LiveItem[]> {
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS)
  signal?.addEventListener('abort', () => timeout.abort(), { once: true })
  try {
    const url = `${SPARQL_URL}?${new URLSearchParams({ query: liveQuery(reviewed), format: 'json' })}`
    const r = await fetchFn(url, {
      headers: { Accept: 'application/sparql-results+json' },
      signal: timeout.signal,
    })
    if (!r.ok) throw new Error(`Wikidata answered ${r.status}`)
    return parseResults(await r.json())
  } finally {
    clearTimeout(timer)
  }
}

/** The live words to show at once, from the last good answer (none on a first visit). */
export function cachedWords(store: KeyValueStore | undefined = defaultStore()): Word[] {
  return matchReviewed(loadCached(store)?.items ?? [])
}

/**
 * Asks Wikidata again when the cached answer is older than a day, and saves what comes back.
 * Resolves to the new list, or to null when nothing new came (fresh cache, offline, Wikidata busy).
 */
export async function refreshWords(
  deps: { fetchFn?: typeof fetch; store?: KeyValueStore; now?: number; signal?: AbortSignal } = {},
): Promise<Word[] | null> {
  const store = 'store' in deps ? deps.store : defaultStore()
  const now = deps.now ?? Date.now()
  const cached = loadCached(store)
  if (cached && now - cached.at < REFRESH_MS) return null
  try {
    const items = await fetchLive(deps.fetchFn, deps.signal)
    saveCached(items, now, store)
    return matchReviewed(items)
  } catch {
    return null
  }
}
