/** Files the game loads by path at runtime (audio/, assets/) sit next to index.html. */
export const SITE_ROOT = './'

export function sitePath(path: string): string {
  return SITE_ROOT + path
}
