import { plainSentence, type Word } from '../content'
import { shuffle, type Rng } from '../lib/random'

export interface Token {
  text: string
  /** Punctuation glued to the target, e.g. the "." in "{Ит} үреді." stays out of the blank. */
  tail?: string
  target?: true
}

export interface SplitSentence {
  tokens: Token[]
  /** The word as it appears in the blank (capitalised if the sentence starts with it). */
  target: string
  capitalised: boolean
}

/**
 * Splits the sentence around {target}, so a two-word number like "он бір" stays one piece,
 * and punctuation stays with its word.
 */
export function splitSentence(sentence: string): SplitSentence {
  const m = /^(.*?)\{(.+?)\}(\S*)(.*)$/.exec(sentence)
  if (!m) throw new Error(`No {word} in sentence: ${sentence}`)
  const [, before, target, tail, after] = m
  const words = (s: string) =>
    s
      .split(' ')
      .filter(Boolean)
      .map((text) => ({ text }))
  return {
    tokens: [...words(before), { text: target, tail, target: true }, ...words(after)],
    target,
    capitalised: target[0] !== target[0].toLowerCase(),
  }
}

/**
 * The target plus two other words to choose from, shuffled. Distractors come from the
 * same category when it has at least two other words, so the choice is about reading, not meaning.
 */
export function choicesFor(word: Word, all: readonly Word[], rng: Rng = Math.random): string[] {
  const { target, capitalised } = splitSentence(word.sentence)
  const fmt = (w: string) => (capitalised ? w[0].toUpperCase() + w.slice(1) : w)
  const same = all.filter((x) => x.id !== word.id && x.category === word.category)
  const pool = same.length >= 2 ? same : all.filter((x) => x.id !== word.id)
  const others = shuffle(pool, rng)
    .slice(0, 2)
    .map((x) => fmt(x.word))
  return shuffle([target, ...others], rng)
}

export interface Range {
  start: number
  end: number
}

/** Where each token sits in the spoken sentence, to highlight it as it is read. */
export function tokenRanges(tokens: readonly Token[], spoken: string): Range[] {
  let at = 0
  return tokens.map((t) => {
    const w = t.text + (t.tail ?? '')
    const start = spoken.indexOf(w, at)
    at = start + w.length
    return { start, end: at }
  })
}

/** When to light up each token while a recorded clip of `durMs` plays: spread by word length. */
export function highlightTimes(ranges: readonly Range[], durMs: number): number[] {
  const total = ranges.reduce((n, r) => n + (r.end - r.start) + 1, 0)
  let t = 0
  return ranges.map((r) => {
    const at = t
    t += (durMs * (r.end - r.start + 1)) / total
    return at
  })
}

/** Highlight timing for speech synthesis that sends no word boundaries: ~95 ms per letter at rate 0.8. */
export function estimatedHighlightTimes(ranges: readonly Range[]): number[] {
  let t = 0
  return ranges.map((r) => {
    const at = t
    t += ((r.end - r.start) * 95) / 0.8 + 160
    return at
  })
}

/** The token a speech-synthesis boundary event points at, or -1. */
export function tokenAt(ranges: readonly Range[], charIndex: number): number {
  return ranges.findIndex((r) => charIndex >= r.start && charIndex < r.end)
}

/** Whether a dragged choice is close enough to the blank to drop into it. */
export function overBlank(choice: DOMRectReadOnly, blank: DOMRectReadOnly): boolean {
  const cx = choice.left + choice.width / 2
  const cy = choice.top + choice.height / 2
  return cx > blank.left - 30 && cx < blank.right + 30 && cy > blank.top - 40 && cy < blank.bottom + 40
}

export { plainSentence }
