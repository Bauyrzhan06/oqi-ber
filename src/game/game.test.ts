import { describe, expect, it } from 'vitest'
import { plainSentence, words } from '../content'
import { seeded } from '../lib/random'
import { emptyProgress, markDone, recordMistake } from '../lib/storage'
import { distractorLetters } from './difficulty'
import { clampToStage, letterSize, nearestSlot, scatter, swing } from './layout'
import { nextWordIndex, reviewWordIndex, trickyWords } from './progress'
import { REWARDS, nextReward, unlockedRewards } from './rewards'
import {
  choicesFor,
  estimatedHighlightTimes,
  highlightTimes,
  overBlank,
  splitSentence,
  tokenAt,
  tokenRanges,
} from './sentence'

const byId = (id: string) => words.find((w) => w.id === id)!
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRectReadOnly

describe('scatter', () => {
  const area = { width: 800, height: 500, slotsTop: 200, slotsBottom: 300, tileW: 80, tileH: 90, count: 5 }

  it('gives each letter a spot inside the stage, clear of the slots', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const spots = scatter(area, seeded(seed))
      expect(spots).toHaveLength(5)
      for (const p of spots) {
        expect(p.x).toBeGreaterThanOrEqual(0)
        expect(p.x + area.tileW).toBeLessThanOrEqual(area.width)
        const clear = p.y + area.tileH <= area.slotsTop || p.y >= area.slotsBottom
        expect(clear, JSON.stringify(p)).toBe(true)
      }
      expect(new Set(spots.map((p) => `${p.x},${p.y}`)).size).toBe(5)
    }
  })

  it('still finds spots on a tiny stage', () => {
    const spots = scatter(
      { ...area, width: 120, height: 200, slotsTop: 60, slotsBottom: 150, count: 6 },
      seeded(2),
    )
    expect(spots).toHaveLength(6)
  })
})

describe('dragging letters', () => {
  const slot = (x: number, filled = false) => ({ x, y: 100, w: 60, h: 80, filled })

  it('snaps to the nearest empty slot within reach', () => {
    const slots = [slot(0), slot(70), slot(140, true)]
    expect(nearestSlot({ x: 75, y: 110, w: 60, h: 80 }, slots, 70)).toBe(slots[1])
    expect(nearestSlot({ x: 115, y: 100, w: 60, h: 80 }, slots, 70)).toBe(slots[1]) // slot 2 is closer but filled
    expect(nearestSlot({ x: 400, y: 400, w: 60, h: 80 }, slots, 70)).toBeNull()
  })

  it('keeps tiles inside the stage and limits the swing', () => {
    expect(clampToStage({ x: -5, y: 900 }, { w: 50, h: 60 }, { w: 300, h: 400 })).toEqual({ x: 0, y: 340 })
    expect(swing(0, 100)).toBe(28)
    expect(swing(0, -100)).toBe(-28)
    expect(swing(10, 0)).toBe(7.5)
  })

  it('sizes letters to fit the word on one line', () => {
    expect(letterSize(420, () => 300, 800)).toBe(100)
    expect(letterSize(420, (f) => f * 10, 528)).toBe(50) // 1000 px row shrunk to 500 px
    expect(letterSize(2000, () => 0, 800)).toBe(150)
  })
})

describe('sentences', () => {
  it('splits around the target and keeps punctuation out of the blank', () => {
    expect(splitSentence('{Ит} үреді.')).toEqual({
      tokens: [{ text: 'Ит', tail: '', target: true }, { text: 'үреді.' }],
      target: 'Ит',
      capitalised: true,
    })
    const s = splitSentence('Ағамның жасы {он бес}.')
    expect(s.tokens.at(-1)).toEqual({ text: 'он бес', tail: '.', target: true })
    expect(s.capitalised).toBe(false)
  })

  it('splits every sentence in the game', () => {
    for (const w of words) expect(splitSentence(w.sentence).target.toLowerCase(), w.id).toBe(w.word)
  })

  it('offers the target and two other words from the same category', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const it = byId('it')
      const c = choicesFor(it, words, seeded(seed))
      expect(c).toHaveLength(3)
      expect(c).toContain('Ит')
      expect(new Set(c).size).toBe(3)
      for (const x of c.filter((x) => x !== 'Ит')) {
        expect(x[0]).toBe(x[0].toUpperCase()) // capitalised like the blank
        expect(byId(words.find((w) => w.word === x.toLowerCase())!.id).category).toBe('animals')
      }
    }
  })

  it('maps tokens to their place in the spoken sentence', () => {
    const w = byId('n15')
    const { tokens } = splitSentence(w.sentence)
    const spoken = plainSentence(w)
    const ranges = tokenRanges(tokens, spoken)
    expect(ranges.map((r) => spoken.slice(r.start, r.end))).toEqual(['Ағамның', 'жасы', 'он бес.'])
    expect(tokenAt(ranges, spoken.indexOf('жасы') + 1)).toBe(1)
    expect(tokenAt(ranges, 999)).toBe(-1)
  })

  it('spreads the highlight over the clip by word length', () => {
    const ranges = [
      { start: 0, end: 3 },
      { start: 4, end: 11 },
    ]
    expect(highlightTimes(ranges, 1200)).toEqual([0, 400])
    expect(estimatedHighlightTimes(ranges)).toEqual([0, 516.25])
  })

  it('drops a choice when its centre is near the blank', () => {
    const blank = rect(100, 100, 80, 40)
    expect(overBlank(rect(120, 105, 40, 30), blank)).toBe(true)
    expect(overBlank(rect(185, 150, 40, 30), blank)).toBe(true) // within the margin
    expect(overBlank(rect(300, 100, 40, 30), blank)).toBe(false)
  })
})

describe('next word', () => {
  const idx = (id: string) => words.findIndex((w) => w.id === id)

  it('stays in the category, skipping finished words', () => {
    const p = markDone(emptyProgress(), 'at')
    expect(nextWordIndex(words, idx('it'), p)).toBe(idx('ayu'))
  })

  it('wraps to unread words earlier in the category, then to other categories', () => {
    const animals = words.filter((w) => w.category === 'animals').map((w) => w.id)
    const lastAnimal = animals.at(-1)!
    let p = emptyProgress()
    for (const id of animals.slice(1)) p = markDone(p, id)
    expect(nextWordIndex(words, idx(lastAnimal), p)).toBe(idx('it'))
    p = markDone(p, 'it')
    expect(nextWordIndex(words, idx(lastAnimal), p)).toBe((idx(lastAnimal) + 1) % words.length)
  })

  it('returns null when everything is read', () => {
    let p = emptyProgress()
    for (const w of words) p = markDone(p, w.id)
    expect(nextWordIndex(words, 0, p)).toBeNull()
  })

  it('ranks tricky words by mistakes for adaptive review', () => {
    let p = emptyProgress()
    p = recordMistake(p, 'at')
    p = recordMistake(recordMistake(p, 'qus'), 'qus')
    expect(trickyWords(words, p).map((w) => w.id)).toEqual(['qus', 'at'])
    expect(reviewWordIndex(words, -1, p)).toBe(idx('qus'))
    expect(reviewWordIndex(words, idx('qus'), p)).toBe(idx('at'))
  })
})

describe('difficulty & rewards', () => {
  it('picks distractor letters not in the target word', () => {
    const d = distractorLetters('алма', ['а', 'л', 'м', 'б', 'с', 'о', 'ө', 'т'], 2, seeded(3))
    expect(d).toHaveLength(2)
    for (const ch of d) expect('алма').not.toContain(ch)
  })

  it('unlocks rewards progressively as words are completed', () => {
    expect(unlockedRewards(0)).toHaveLength(0)
    expect(nextReward(0)?.id).toBe(REWARDS[0].id)
    expect(unlockedRewards(10).length).toBeGreaterThanOrEqual(2)
    expect(nextReward(999)).toBeNull()
  })
})
