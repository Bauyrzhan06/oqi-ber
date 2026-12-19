import { crisp } from './crisp'

/** Бота the baby camel, drawn as a vector and pixelated when shown (130×112). */
export const BOTA_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 112">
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
  <path d="M110 38 h8" stroke="#3B1D0E" stroke-width="2.5"/>
</svg>`

export const BOTA_ASPECT = 112 / 130

/** Draws Бота into a canvas `width` pixels wide, pixelated. */
export function drawBota(canvas: HTMLCanvasElement, width: number): Promise<void> {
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
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(BOTA_SVG)
  })
}
