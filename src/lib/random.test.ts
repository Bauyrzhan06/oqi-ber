import { describe, expect, it } from 'vitest'
import { pick, seeded, shuffle } from './random'

describe('random helpers', () => {
  it('shuffle keeps every item and leaves the input alone', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8]
    const out = shuffle(input, seeded(1))
    expect(out).not.toBe(input)
    expect([...out].sort()).toEqual(input)
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('is reproducible with the same seed', () => {
    expect(shuffle([1, 2, 3, 4, 5], seeded(7))).toEqual(shuffle([1, 2, 3, 4, 5], seeded(7)))
  })

  it('pick stays in range', () => {
    const rng = seeded(3)
    for (let i = 0; i < 100; i++) expect(['a', 'b', 'c']).toContain(pick(['a', 'b', 'c'], rng))
  })
})
