import { crisp } from './crisp'

const cache = new Map<string, string>()

/**
 * An emoji drawn at res×res and pixelated, as a PNG data URL.
 * Used as the fallback picture when a word's SVG fails to load, and for particles.
 */
export function pixelEmoji(ch: string, res = 20): string {
  const key = `${ch}|${res}`
  const hit = cache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = c.height = res
  const g = c.getContext('2d')
  if (!g) return ''
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `${Math.round(res * 0.84)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`
  g.fillText(ch, res / 2, res / 2 + res * 0.06)
  crisp(g, res, res)
  const url = c.toDataURL()
  cache.set(key, url)
  return url
}
