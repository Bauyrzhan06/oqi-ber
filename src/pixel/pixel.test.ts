import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { snapAlpha } from './crisp'
import { CLOUD, LOGO, ORNAMENT, SCENE_PALETTE, STAR, TITLE_FONT, YURT } from './grids'
import { CALM, botaSvg } from './bota'
import { drawScene, drawSprite, sceneSize, type PixelCanvas } from './scene'
import { STAR_URL, gridRects, logoSvg, titleSvg } from './svg'

/** A fake canvas that paints into a W×H array of colours. */
function paper(W: number, H: number): PixelCanvas & { px: (string | null)[][] } {
  const px = Array.from({ length: H }, () => Array<string | null>(W).fill(null))
  return {
    px,
    fillStyle: '',
    fillRect(x, y, w, h) {
      for (let j = Math.max(0, y); j < Math.min(H, y + h); j++)
        for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) px[j][i] = this.fillStyle as string
    },
  }
}

describe('pixel grids', () => {
  it('have rectangular rows of known sizes', () => {
    const size = (g: readonly string[]) => [g[0].length, g.length]
    expect(size(LOGO)).toEqual([32, 32])
    expect(size(ORNAMENT)).toEqual([14, 8])
    expect(size(STAR)).toEqual([11, 7])
    for (const g of [LOGO, ORNAMENT, STAR, YURT, CLOUD]) expect(new Set(g.map((r) => r.length)).size).toBe(1)
  })

  it('only use colours the scene palette has', () => {
    for (const g of [YURT, CLOUD])
      for (const c of g.join('')) if (c !== '.') expect(SCENE_PALETTE[c], c).toBeDefined()
  })
})

describe('gridRects', () => {
  it('merges runs of # into one rect each', () => {
    expect(gridRects(['.##.#'], 'red', 1, 2)).toBe(
      '<rect x="2" y="2" width="2" height="1.02" fill="red"/><rect x="5" y="2" width="1" height="1.02" fill="red"/>',
    )
  })

  it('builds the logo and star like the original game', () => {
    const svg = logoSvg()
    expect(svg).toMatch(/^<svg[^>]+viewBox="0 0 40 40"/)
    expect(svg.match(/<rect /g)?.length).toBeGreaterThan(100)
    expect(decodeURIComponent(STAR_URL)).toContain('viewBox="0 0 11 7"')
  })
})

describe('snapAlpha', () => {
  it('makes every pixel fully opaque or clear', () => {
    const d = new Uint8ClampedArray([9, 9, 9, 0, 9, 9, 9, 110, 9, 9, 9, 111, 9, 9, 9, 255])
    snapAlpha(d)
    expect([d[3], d[7], d[11], d[15]]).toEqual([0, 0, 255, 255])
    expect(d[0]).toBe(9)
  })
})

describe('scene', () => {
  it('is 72 px tall and keeps the element aspect ratio, at least 40 wide', () => {
    expect(sceneSize(0, 100)).toBeNull()
    expect(sceneSize(400, 144)).toEqual({ w: 200, h: 72 })
    expect(sceneSize(10, 400)).toEqual({ w: 40, h: 72 })
  })

  it('fills every pixel', () => {
    const g = paper(160, 72)
    drawScene(g, 160, 72, 0)
    expect(g.px.flat().every(Boolean)).toBe(true)
  })

  it('draws the same picture as the original game', () => {
    // Snapshot of the 160×72 scene at t=0 and t=40. If you change the scene on purpose, update the hashes.
    const hash = (t: number) => {
      const g = paper(160, 72)
      drawScene(g, 160, 72, t)
      return createHash('sha1').update(g.px.flat().join(',')).digest('hex').slice(0, 12)
    }
    expect({ t0: hash(0), t40: hash(40) }).toMatchSnapshot()
    expect(hash(0)).not.toBe(hash(40)) // clouds drift
  })

  it('draws sprites with the palette and skips empty pixels', () => {
    const g = paper(12, 10)
    drawSprite(g, YURT, 1, 1)
    expect(g.px[0][0]).toBeNull()
    expect(g.px[1 + 4][1]).toBe(SCENE_PALETTE.r)
  })
})

describe('Бота', () => {
  it('has two different strides and all four legs in each', () => {
    const svgs = (['stand', 'a', 'b'] as const).map((gait) => botaSvg([], { ...CALM, gait }))
    expect(new Set(svgs).size).toBe(3)
    for (const s of svgs) expect(s.match(/width="8" height="(28|30)"/g)).toHaveLength(4)
  })
})

describe('title', () => {
  it('has rectangular glyphs, 7 rows plus Қ’s 2-row tail', () => {
    for (const [ch, g] of Object.entries(TITLE_FONT)) {
      expect(new Set(g.map((r) => r.length)).size, ch).toBe(1)
      expect(g.length, ch).toBe(ch === 'Қ' ? 9 : 7)
    }
    // The tail hangs below the baseline on the right, like the Cyrillic descender.
    expect(TITLE_FONT['Қ'].slice(7).every((r) => r.endsWith('##'))).toBe(true)
  })

  it('draws both lines with the outline, shadow and ochre exclamation mark', () => {
    const svg = titleSvg([{ text: 'ОҚИ' }, { text: 'БЕР!', colors: { 3: 'ochre' } }])
    expect(svg).toMatch(/^<svg[^>]+viewBox="0 0 82 59"/)
    expect(svg).toContain('fill="ochre"')
    expect(svg).toContain('<g fill="var(--color-brown)">')
    expect(() => titleSvg([{ text: 'X' }])).toThrow(/No title glyph/)
  })
})
