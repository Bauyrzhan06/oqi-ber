import { describe, expect, it } from 'vitest'
import { seeded } from '../lib/random'
import { SPRINGS, advance, aim, bodyTransform, createBody, settle, stretch } from './spring'
import { GUST_MS, blow, gustReaches } from './wind'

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

describe('steppe wind', () => {
  it('reaches letters left to right within the gust', () => {
    expect(gustReaches(0, 400)).toBe(0)
    expect(gustReaches(200, 400)).toBe(GUST_MS / 2)
    expect(gustReaches(900, 400)).toBe(GUST_MS)
  })

  it('throws every letter along the wind and upwards, then lets it settle', () => {
    for (let seed = 1; seed < 20; seed++) {
      const b = createBody(100, 200)
      aim(b, 60, 40, SPRINGS.drift)
      blow(b, seeded(seed))
      expect(b.vx).toBeGreaterThan(0)
      expect(b.vy).toBeLessThan(0)
      run(b, 4)
      expect(settle(b)).toBe(true)
    }
  })
})
