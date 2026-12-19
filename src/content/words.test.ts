import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { REVIEWED, matchReviewed } from './live'
import {
  blankIn,
  bundled,
  categories,
  categoryPosition,
  makeLibrary,
  phrases,
  plainSentence,
  words,
} from './index'

const root = resolve(import.meta.dirname, '../..')
const manifest = JSON.parse(readFileSync(resolve(root, 'audio/manifest.json'), 'utf8')) as {
  clips: Record<string, string>
}
const ACTS = ['fly', 'walk', 'bounce', 'grow', 'spin', 'swim', 'wobble', 'glow']
const FX = ['snow', 'drops', 'steam', 'stars']

/** The audio clip for a text, as the game looks it up (lowercase key). */
function clip(text: string): string | undefined {
  return manifest.clips[text.toLowerCase()]
}

describe('content/words.json', () => {
  it('has unique word and category ids', () => {
    expect(new Set(words.map((w) => w.id)).size).toBe(words.length)
    expect(new Set(categories.map((c) => c.id)).size).toBe(categories.length)
  })

  it('has no duplicate words', () => {
    expect(new Set(words.map((w) => w.word)).size).toBe(words.length)
  })

  it('puts every category to use', () => {
    for (const c of categories)
      expect(
        words.some((w) => w.category === c.id),
        c.id,
      ).toBe(true)
  })

  describe.each(words)('$id ($word)', (w) => {
    it('has a known category, act and fx', () => {
      expect(categories.map((c) => c.id)).toContain(w.category)
      expect(ACTS).toContain(w.act)
      if (w.fx !== undefined) expect(FX).toContain(w.fx)
    })

    it('is a lowercase Kazakh word with a Latin id', () => {
      expect(w.id).toMatch(/^[a-z0-9]+$/)
      expect(w.word).toBe(w.word.toLowerCase())
      expect(w.word).toMatch(/^[а-яәғқңөұүһіё ]+$/)
    })

    it('marks the word in its sentence with one pair of braces', () => {
      expect(w.sentence.match(/[{}]/g)).toEqual(['{', '}'])
      expect(blankIn(w)?.toLowerCase()).toBe(w.word)
    })

    it('has a picture', () => {
      expect(existsSync(resolve(root, `assets/words/${w.id}.svg`))).toBe(true)
    })

    it('has audio for the word, its sentence and each letter', () => {
      const texts = [w.word, plainSentence(w), ...[...w.word].filter((c) => c !== ' ')]
      for (const t of texts) {
        const file = clip(t)
        expect(file, `no clip for "${t}" in audio/manifest.json`).toBeDefined()
        expect(existsSync(resolve(root, file!)), `missing ${file}`).toBe(true)
      }
    })
  })

  it('has audio for every praise and instruction phrase', () => {
    for (const t of [...phrases.praise, ...phrases.ui]) {
      const file = clip(t)
      expect(file, `no clip for "${t}"`).toBeDefined()
      expect(existsSync(resolve(root, file!))).toBe(true)
    }
  })

  it('numbers words within their category', () => {
    const byId = (id: string) => words.find((w) => w.id === id)!
    expect(categoryPosition(byId('it'))).toMatchObject({ n: 1, of: 9 })
    expect(categoryPosition(byId('balyq'))).toMatchObject({ n: 9, of: 9 })
    expect(categoryPosition(byId('ana'))).toMatchObject({ n: 1, of: 10 })
    expect(categoryPosition(byId('alma')).category.id).toBe('home')
    for (const c of categories) {
      const ns = words.filter((w) => w.category === c.id).map((w) => categoryPosition(w).n)
      expect(ns).toEqual(ns.map((_, i) => i + 1))
    }
  })

  it('adds live words in a category of their own, after the bundled ones', () => {
    expect(makeLibrary([])).toBe(bundled)
    const live = matchReviewed(REVIEWED.map((r) => ({ qid: r.qid, labels: [r.word], emoji: [] })))
    const lib = makeLibrary(live)
    expect(lib.categories.map((c) => c.id)).toEqual([...categories.map((c) => c.id), 'new'])
    expect(lib.words.slice(0, words.length)).toEqual(words)
    expect(categoryPosition(live[0], lib)).toMatchObject({ n: 1, of: live.length })
    expect(categoryPosition(lib.words[0], lib)).toEqual(categoryPosition(words[0]))
  })
})
