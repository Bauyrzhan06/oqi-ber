import { describe, expect, it } from 'vitest'
import { words } from '../content'
import {
  COLORS,
  GROUND,
  PLOT_S,
  STORY,
  countAt,
  countOf,
  countedThing,
  stillFrame,
  storyFrame,
  storySounds,
} from './story'

const byId = (id: string) => words.find((w) => w.id === id)!
const TIMES = Array.from({ length: 60 }, (_, i) => i * 0.1)

describe('story scenes', () => {
  it('give every word a scene with real positions all the way through', () => {
    for (const w of words)
      for (const t of [...TIMES, 25]) {
        const f = storyFrame(w, t)
        for (const p of [f.hero, f.bota])
          for (const [k, v] of Object.entries(p)) expect(Number.isFinite(v), `${w.id} ${t} ${k}`).toBe(true)
        for (const p of f.props) {
          expect(Number.isFinite(p.x + p.y), `${w.id} ${t} ${p.kind}`).toBe(true)
          expect(p.alpha).toBeGreaterThanOrEqual(0)
          expect(p.alpha).toBeLessThanOrEqual(1)
        }
        expect(f.props.length).toBeLessThan(80)
      }
  })

  it('end with the picture and Бота in view, side by side', () => {
    for (const w of words) {
      const f = storyFrame(w, PLOT_S)
      for (const p of [f.hero, f.bota]) {
        expect(p.x, w.id).toBeGreaterThan(8)
        expect(p.x, w.id).toBeLessThan(STORY.w - 8)
        expect(p.y, w.id).toBeLessThanOrEqual(GROUND + 1)
        expect(p.y, w.id).toBeGreaterThan(20)
      }
      if (w.category !== 'numbers') expect(Math.abs(f.hero.x - f.bota.x), w.id).toBeGreaterThan(20)
    }
  })

  it('count out exactly as many things as the number says', () => {
    for (const w of words.filter((w) => w.category === 'numbers')) {
      const n = countOf(w)
      const items = (t: number) => storyFrame(w, t).props.filter((p) => p.kind === 'item')
      expect(items(PLOT_S), w.id).toHaveLength(n)
      expect(items(0)).toHaveLength(0)
      expect(countAt(n - 1, n)).toBeLessThan(PLOT_S)
      for (const p of items(PLOT_S)) {
        expect(p.x).toBeGreaterThanOrEqual(8)
        expect(p.x).toBeLessThan(80)
        expect(p.y).toBeGreaterThanOrEqual(16)
      }
    }
    expect(countedThing(byId('n1'))?.id).toBe('alma')
    expect(countedThing(byId('n17'))?.id).toBe('at')
    expect(countedThing(byId('n5'))).toBeUndefined() // fingers: drawn as stars
    expect(countedThing(byId('it'))).toBeUndefined()
  })

  it('paint the steppe in the colour of every colour word', () => {
    for (const w of words.filter((w) => w.category === 'colors')) {
      expect(COLORS, w.id).toHaveProperty(w.id)
      expect(storyFrame(w, PLOT_S).tint!.front).toBeGreaterThan(STORY.w)
    }
  })

  it('change the sky for weather words and let transport cross the whole steppe', () => {
    expect(storyFrame(byId('ai'), 1).sky).toBe('night')
    expect(storyFrame(byId('zhanbyr'), 1).sky).toBe('rain')
    const xs = TIMES.map((t) => storyFrame(byId('avtobus'), t).hero.x)
    expect(Math.min(...xs)).toBeLessThan(0)
    expect(Math.max(...xs)).toBeGreaterThan(STORY.w)
  })

  it('have sounds within the plot, and a still version', () => {
    for (const w of words) {
      const s = storySounds(w)
      expect(s.length, w.id).toBeGreaterThan(0)
      for (const [at] of s) expect(at).toBeLessThanOrEqual(PLOT_S)
      expect(stillFrame(w).hero.rot).toBe(0)
    }
  })
})
