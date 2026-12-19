/** Alpha above this becomes fully opaque, below it fully clear. */
export const ALPHA_THRESHOLD = 110

/**
 * Snaps every pixel's alpha to on/off, so a small drawing shown with
 * image-rendering: pixelated has hard pixel edges (RGBA bytes, as in ImageData.data).
 */
export function snapAlpha(rgba: Uint8ClampedArray, threshold = ALPHA_THRESHOLD): void {
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = rgba[i] > threshold ? 255 : 0
}

/** Pixelates what is already drawn on a canvas. Tainted canvases are left as they are. */
export function crisp(g: CanvasRenderingContext2D, w: number, h: number): void {
  try {
    const d = g.getImageData(0, 0, w, h)
    snapAlpha(d.data)
    g.putImageData(d, 0, 0)
  } catch {
    // getImageData throws on a tainted canvas; keep the smooth drawing.
  }
}
