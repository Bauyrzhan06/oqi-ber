import { describe, expect, it } from 'vitest'
import { seeded } from '../lib/random'
import { SPRINGS, advance, aim, bodyTransform, createBody, settle, stretch } from './spring'
import { inkTop } from '../ui/glyphs'
import { glance } from './look'
import { INTRO_MS, RUN_MS, knock, runnerAt, runnerReaches } from './wind'

function run(b: ReturnType<typeof createBody>, seconds: number, dt = 1 / 60) {
  for (let t = 0; t < seconds; t += dt) advance(b, dt)
}

describe('springs', () => {
  it('bring a letter exactly to its target with every spring', () => {
    for (const s of Object.values(SPRINGS)) {
      const b = createBody(0, 0)
      aim(b, 300, -120, s)
      run(b, 3)
      expect(settle(b)).toBe(true)
      expect([b.x, b.y, b.rot, b.scale]).toEqual([300, -120, 0, 1])
    }
  })

  it('bounce past home after a miss, but never far', () => {
    const b = createBody(0, 0)
    aim(b, 200, 0, SPRINGS.home)
    let max = 0
    for (let i = 0; i < 180; i++) {
      advance(b, 1 / 60)
      max = Math.max(max, b.x)
    }
    expect(max).toBeGreaterThan(202)
    expect(max).toBeLessThan(270)
  })

  it('follow a finger closely', () => {
    const b = createBody(0, 0)
    aim(b, 100, 0, SPRINGS.hold)
    run(b, 0.25)
    expect(Math.abs(b.x - 100)).toBeLessThan(6)
  })

  it('move the same on a slow tablet and do not explode after a frozen tab', () => {
    const fast = createBody(0, 0)
    const slow = createBody(0, 0)
    for (const b of [fast, slow]) aim(b, 100, 50, SPRINGS.home)
    run(fast, 0.5, 1 / 120)
    run(slow, 0.5, 1 / 24)
    expect(Math.abs(fast.x - slow.x)).toBeLessThan(6)
    advance(slow, 30)
    expect(Math.abs(slow.x)).toBeLessThan(200)
  })

  it('stretch along the movement, and only a little', () => {
    const b = createBody()
    b.vx = 9000
    const s = stretch(b)
    expect(s.sx).toBeCloseTo(1.16)
    expect(s.sy).toBeCloseTo(0.84)
    expect(bodyTransform(createBody(3, 4))).toBe(
      'translate3d(3.0px,4.0px,0) rotate(0.0deg) scale(1.000,1.000)',
    )
  })
})

describe('Бота running through the word', () => {
  it('knocks letters off left to right, exactly as her chest passes them', () => {
    for (const width of [288, 390, 1000]) {
      const w = 110
      let last = -1
      for (const x of [20, width / 3, width / 2, width - 30]) {
        const t = runnerReaches(x, width, w)
        expect(t).toBeGreaterThan(last)
        last = t
        expect(Math.abs(runnerAt(t, width, w) + w * 0.8 - x)).toBeLessThan(2)
      }
    }
  })

  it('starts and ends outside the stage, and leaves time for the letters to fly', () => {
    expect(runnerAt(0, 390, 110)).toBe(-110)
    expect(runnerAt(RUN_MS, 390, 110)).toBeGreaterThan(390)
    expect(INTRO_MS).toBeGreaterThanOrEqual(1100)
    expect(INTRO_MS).toBeLessThanOrEqual(1400)
  })

  it('throws every letter forward and up, then it settles', () => {
    for (let seed = 1; seed < 20; seed++) {
      const b = createBody(100, 200)
      aim(b, 60, 40, SPRINGS.drift)
      knock(b, seeded(seed))
      expect(b.vx).toBeGreaterThan(0)
      expect(b.vy).toBeLessThan(0)
      run(b, 4)
      expect(settle(b)).toBe(true)
    }
  })
})

describe('eyes', () => {
  it('turn towards things and look ahead when they are close', () => {
    expect(glance(80, -90, 20)).toEqual({ x: 1, y: -1 })
    expect(glance(5, -5, 20)).toEqual({ x: 0, y: 0 })
  })

  it('know where the ink of a tall and a low letter starts', () => {
    // Nunito at 100 px: line box 110 px, baseline 87.9 px below its top.
    const m = { fontBoundingBoxAscent: 101.1, fontBoundingBoxDescent: 35.3 }
    expect(inkTop({ ...m, actualBoundingBoxAscent: 48.4 }, 100)).toBeCloseTo(0.395)
    expect(inkTop({ ...m, actualBoundingBoxAscent: 73 }, 100)).toBeCloseTo(0.149)
  })
})
