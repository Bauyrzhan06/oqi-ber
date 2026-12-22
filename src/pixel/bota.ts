import { crisp } from './crisp'

const BODY = `
  <path d="M27 70 q-9 5 -6 16" stroke="#B87A42" stroke-width="5" fill="none" stroke-linecap="round"/>
  <ellipse cx="58" cy="72" rx="33" ry="17" fill="#E0A766"/><ellipse cx="55" cy="56" rx="18" ry="16" fill="#E0A766"/>
  <rect x="38" y="56" width="34" height="15" fill="#B5371F"/>
  <polyline points="40,67 45,61 50,67 55,61 60,67 65,61 70,67" fill="none" stroke="#E9A23B" stroke-width="3"/>
  <path d="M80 72 C 90 62, 87 46, 93 34 L 105 37 C 100 50, 101 63, 90 78 Z" fill="#E0A766"/>
  <ellipse cx="104" cy="30" rx="14" ry="11" fill="#E0A766"/><ellipse cx="114" cy="33" rx="7" ry="6.5" fill="#E0A766"/>
  <rect x="106" y="33" width="5" height="4" fill="#F58A7A"/>`

/** What Бота's face is doing. Few enough combinations to draw each one once and keep it. */
export interface BotaPose {
  /** Where the pupils point: -1 left/up, 0 ahead, 1 right/down. */
  lookX: -1 | 0 | 1
  lookY: -1 | 0 | 1
  eyes: 'open' | 'closed' | 'laugh'
  mouth: 'calm' | 'smile' | 'open'
  /** Ear pricked up. */
  ear: boolean
  /** Standing, or one of the two strides of a gallop. */
  gait: 'stand' | 'a' | 'b'
}

export const CALM: BotaPose = { lookX: 0, lookY: 0, eyes: 'open', mouth: 'smile', ear: false, gait: 'stand' }

/** [x, y, height, colour, swing in a gallop]: far legs are darker. */
const LEGS: readonly [number, number, number, string, number][] = [
  [34, 76, 30, '#B87A42', 34],
  [46, 78, 28, '#E0A766', -30],
  [68, 78, 28, '#B87A42', -34],
  [80, 76, 30, '#E0A766', 32],
]

function legs(gait: BotaPose['gait']): string {
  const side = { stand: 0, a: 1, b: -1 }[gait]
  return LEGS.map(([x, y, h, fill, swing]) => {
    const turn = side ? ` transform="rotate(${side * swing} ${x + 4} ${y + 2})"` : ''
    return `<rect x="${x}" y="${y}" width="8" height="${h}" rx="4" fill="${fill}"${turn}/>`
  }).join('')
}

function face(p: BotaPose): string {
  const ear = `<ellipse cx="96" cy="20" rx="4" ry="6.5" fill="#B87A42" transform="rotate(${p.ear ? 14 : -20} 97 24)"/>`
  const eyes = {
    open:
      '<ellipse cx="104" cy="26.5" rx="6" ry="6" fill="#fff"/>' +
      `<circle cx="${104 + p.lookX * 2.6}" cy="${26.5 + p.lookY * 2.4}" r="3.4" fill="#3B1D0E"/>`,
    closed: '<path d="M98 28 h12" stroke="#3B1D0E" stroke-width="2.6"/>',
    laugh: '<path d="M98 29 L104 23 L110 29" stroke="#3B1D0E" stroke-width="2.8" fill="none"/>',
  }[p.eyes]
  const mouth = {
    calm: '<path d="M110 38 h8" stroke="#3B1D0E" stroke-width="2.4"/>',
    smile: '<path d="M109 37 q5 4 10 -1" stroke="#3B1D0E" stroke-width="2.4" fill="none"/>',
    open: '<path d="M108 36 h11 q-1 8 -6 8 q-5 0 -5 -8 Z" fill="#7E2312"/>',
  }[p.mouth]
  return ear + eyes + mouth
}

const ACCESSORY_LAYERS: Record<string, string> = {
  shapan: `<rect x="34" y="54" width="42" height="22" rx="4" fill="#1E8C93" stroke="#3B1D0E" stroke-width="2"/><polyline points="38,68 44,60 50,68 56,60 62,68 68,60 72,68" fill="none" stroke="#E9A23B" stroke-width="3"/>`,
  taqiya: `<path d="M92 21 Q104 9 116 21 Z" fill="#1E8C93" stroke="#3B1D0E" stroke-width="2"/><rect x="92" y="19" width="24" height="4" fill="#E9A23B"/><rect x="102" y="9" width="4" height="5" fill="#FFF3DA"/>`,
  crown: `<polygon points="93,21 95,10 100,16 104,7 108,16 113,10 115,21" fill="#E9A23B" stroke="#3B1D0E" stroke-width="2"/><rect x="102" y="13" width="4" height="4" fill="#B5371F"/>`,
  dombyra: `<ellipse cx="66" cy="70" rx="8" ry="10" fill="#B87A42" stroke="#3B1D0E" stroke-width="2"/><rect x="64" y="45" width="4" height="17" fill="#5C2E12"/><circle cx="66" cy="70" r="2.5" fill="#3B1D0E"/>`,
  flower: `<rect x="108" y="14" width="3" height="8" fill="#3E8E3A"/><circle cx="109" cy="13" r="4.5" fill="#B5371F"/><circle cx="109" cy="13" r="2" fill="#E9A23B"/>`,
  burkit: `<ellipse cx="32" cy="40" rx="9" ry="6" fill="#5C2E12" stroke="#3B1D0E" stroke-width="2"/><polygon points="40,39 45,41 40,43" fill="#E9A23B"/><path d="M23 39 L14 33 L21 44 Z" fill="#B87A42"/>`,
  star: `<polygon points="22,20 25,27 32,27 26,31 28,38 22,34 16,38 18,31 12,27 19,27" fill="#E9A23B" stroke="#3B1D0E" stroke-width="1.5"/>`,
}

/** Бота the baby camel, drawn as a vector and pixelated when shown (130×112). */
export function botaSvg(accessories: readonly string[] = [], pose: BotaPose = CALM): string {
  const extra = accessories.map((id) => ACCESSORY_LAYERS[id] ?? '').join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="130" height="112" viewBox="0 0 130 112">${legs(pose.gait)}${BODY}${face(pose)}${extra}</svg>`
}

const BOTA_ASPECT = 112 / 130
const frames = new Map<string, Promise<HTMLCanvasElement | null>>()

/** Бота pixelated at `width` pixels, drawn once for each look, face and outfit. */
export function botaFrame(
  width: number,
  accessories: readonly string[] = [],
  pose: BotaPose = CALM,
): Promise<HTMLCanvasElement | null> {
  const svg = botaSvg(accessories, pose)
  const key = width + svg
  const hit = frames.get(key)
  if (hit) return hit
  const made = new Promise<HTMLCanvasElement | null>((resolve) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = Math.round(width * BOTA_ASPECT)
      const g = canvas.getContext('2d')
      if (!g) return resolve(null)
      g.drawImage(img, 0, 0, canvas.width, canvas.height)
      crisp(g, canvas.width, canvas.height)
      resolve(canvas)
    }
    img.onerror = () => resolve(null)
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  })
  frames.set(key, made)
  return made
}
