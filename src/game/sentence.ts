import { plainSentence, type Word } from '../content'
import { shuffle, type Rng } from '../lib/random'
import type { Difficulty } from '../lib/storage'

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

/** "үреді." -> ["үреді", "."]: the word a child reads, and the punctuation that stays in the sentence. */
export function splitTail(text: string): [word: string, tail: string] {
  const m = /^(.*?)([.,!?…]*)$/.exec(text)!
  return [m[1], m[2]]
}

/** A word missing from the sentence. */
export interface Blank {
  /** Index in `tokens`. */
  token: number
  text: string
}

export interface Puzzle {
  /** In reading order. */
  blanks: Blank[]
  /** The words to put in, shuffled; on the hard level some belong nowhere. */
  tiles: string[]
  /** Show the missing words as faint shapes. */
  silhouettes: boolean
}

/**
 * What is missing from the sentence at each level:
 * easy: the new word and, in a longer sentence, its shortest other word, with their shapes showing;
 * medium: the new word and one more, no shapes;
 * hard: only the new word, but with two others from its category to choose between.
 */
export function sentencePuzzle(
  word: Word,
  all: readonly Word[],
  difficulty: Difficulty,
  rng: Rng = Math.random,
): Puzzle {
  const { tokens, target, capitalised } = splitSentence(word.sentence)
  const blanks: Blank[] = [{ token: tokens.findIndex((t) => t.target), text: target }]

  if (difficulty === 'hard') {
    const fmt = (w: string) => (capitalised ? w[0].toUpperCase() + w.slice(1) : w)
    const same = all.filter((x) => x.id !== word.id && x.category === word.category)
    const pool = same.length >= 2 ? same : all.filter((x) => x.id !== word.id)
    const others = shuffle(pool, rng)
      .slice(0, 2)
      .map((x) => fmt(x.word))
    return { blanks, tiles: shuffle([target, ...others], rng), silhouettes: false }
  }

  const others = shuffle(
    tokens
      .map((t, token) => ({ token, text: splitTail(t.text)[0] }))
      .filter((t) => t.token !== blanks[0].token),
    rng,
  )
  if (difficulty === 'easy') others.sort((a, b) => a.text.length - b.text.length)
  if (others.length && (difficulty === 'medium' || tokens.length >= 3)) blanks.push(others[0])
  blanks.sort((a, b) => a.token - b.token)
  return {
    blanks,
    tiles: shuffle(
      blanks.map((b) => b.text),
      rng,
    ),
    silhouettes: difficulty === 'easy',
  }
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

/** Whether a word held with its centre at (x, y) is close enough to drop into this blank. */
export function overBlank(x: number, y: number, blank: DOMRectReadOnly): boolean {
  return x > blank.left - 34 && x < blank.right + 34 && y > blank.top - 44 && y < blank.bottom + 44
}

export { plainSentence }
