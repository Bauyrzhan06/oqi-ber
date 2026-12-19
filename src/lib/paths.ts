/**
 * The React app is served from app/ while the original game stays at the site root,
 * so files the game loads by path (audio/, assets/) are one folder up.
 * When the React app moves to the root, set this to './'.
 */
export const SITE_ROOT = '../'

export function sitePath(path: string): string {
  return SITE_ROOT + path
}
