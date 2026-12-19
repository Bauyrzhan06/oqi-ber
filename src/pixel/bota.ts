import { crisp } from './crisp'

const BOTA_BASE_INNER = `
  <rect x="34" y="76" width="8" height="30" rx="4" fill="#B87A42"/><rect x="46" y="78" width="8" height="28" rx="4" fill="#E0A766"/>
  <rect x="68" y="78" width="8" height="28" rx="4" fill="#B87A42"/><rect x="80" y="76" width="8" height="30" rx="4" fill="#E0A766"/>
  <path d="M27 70 q-9 5 -6 16" stroke="#B87A42" stroke-width="5" fill="none" stroke-linecap="round"/>
  <ellipse cx="58" cy="72" rx="33" ry="17" fill="#E0A766"/><ellipse cx="55" cy="56" rx="18" ry="16" fill="#E0A766"/>
  <rect x="38" y="56" width="34" height="15" fill="#B5371F"/>
  <polyline points="40,67 45,61 50,67 55,61 60,67 65,61 70,67" fill="none" stroke="#E9A23B" stroke-width="3"/>
  <path d="M80 72 C 90 62, 87 46, 93 34 L 105 37 C 100 50, 101 63, 90 78 Z" fill="#E0A766"/>
  <ellipse cx="97" cy="20" rx="4" ry="6" fill="#B87A42" transform="rotate(-15 97 20)"/>
  <ellipse cx="104" cy="30" rx="14" ry="11" fill="#E0A766"/><ellipse cx="114" cy="33" rx="7" ry="6.5" fill="#E0A766"/>
  <rect x="101" y="24" width="6" height="6" fill="#3B1D0E"/><rect x="102" y="25" width="2" height="2" fill="#fff"/>
  <rect x="106" y="33" width="5" height="4" fill="#F58A7A"/>
  <path d="M110 38 h8" stroke="#3B1D0E" stroke-width="2.5"/>`

/** Бота the baby camel, drawn as a vector and pixelated when shown (130×112). */
export const BOTA_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 112">${BOTA_BASE_INNER}
</svg>`

const ACCESSORY_LAYERS: Record<string, string> = {
  shapan: `<rect x="34" y="54" width="42" height="22" rx="4" fill="#1E8C93" stroke="#3B1D0E" stroke-width="2"/><polyline points="38,68 44,60 50,68 56,60 62,68 68,60 72,68" fill="none" stroke="#E9A23B" stroke-width="3"/>`,
  taqiya: `<path d="M92 21 Q104 9 116 21 Z" fill="#1E8C93" stroke="#3B1D0E" stroke-width="2"/><rect x="92" y="19" width="24" height="4" fill="#E9A23B"/><rect x="102" y="9" width="4" height="5" fill="#FFF3DA"/>`,
  crown: `<polygon points="93,21 95,10 100,16 104,7 108,16 113,10 115,21" fill="#E9A23B" stroke="#3B1D0E" stroke-width="2"/><rect x="102" y="13" width="4" height="4" fill="#B5371F"/>`,
  dombyra: `<ellipse cx="66" cy="70" rx="8" ry="10" fill="#B87A42" stroke="#3B1D0E" stroke-width="2"/><rect x="64" y="45" width="4" height="17" fill="#5C2E12"/><circle cx="66" cy="70" r="2.5" fill="#3B1D0E"/>`,
  flower: `<rect x="108" y="14" width="3" height="8" fill="#3E8E3A"/><circle cx="109" cy="13" r="4.5" fill="#B5371F"/><circle cx="109" cy="13" r="2" fill="#E9A23B"/>`,
  burkit: `<ellipse cx="32" cy="40" rx="9" ry="6" fill="#5C2E12" stroke="#3B1D0E" stroke-width="2"/><polygon points="40,39 45,41 40,43" fill="#E9A23B"/><path d="M23 39 L14 33 L21 44 Z" fill="#B87A42"/>`,
  star: `<polygon points="22,20 25,27 32,27 26,31 28,38 22,34 16,38 18,31 12,27 19,27" fill="#E9A23B" stroke="#3B1D0E" stroke-width="1.5"/>`,
}

export function botaSvg(accessories: readonly string[] = []): string {
  if (!accessories.length) return BOTA_SVG
  const extra = accessories.map((id) => ACCESSORY_LAYERS[id] ?? '').join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 112">${BOTA_BASE_INNER}${extra}</svg>`
}

export const BOTA_ASPECT = 112 / 130

/** Draws Бота into a canvas `width` pixels wide, pixelated, with optional equipped accessories. */
export function drawBota(
  canvas: HTMLCanvasElement,
  width: number,
  accessories: readonly string[] = [],
): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const h = Math.round(width * BOTA_ASPECT)
      canvas.width = width
      canvas.height = h
      const g = canvas.getContext('2d')
      if (g) {
        g.drawImage(img, 0, 0, width, h)
        crisp(g, width, h)
      }
      resolve()
    }
    img.onerror = () => resolve()
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(botaSvg(accessories))
  })
}
