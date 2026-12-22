import { createHash } from 'node:crypto'
import { cpSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import type { Plugin } from 'vite'

/** Path from the site root ("./audio/words/it.mp3") and a hash of the file's content. */
export type PrecacheEntry = [path: string, hash: string]

const PLACEHOLDER = '/* PRECACHE */ []'

/** Files the running game never asks for, so they are not worth a child's mobile data. */
function skip(path: string): boolean {
  return (
    path === './sw.js' ||
    path.endsWith('.map') ||
    // Word pictures are bundled by Vite; the copies in assets/ are for people, not for the game.
    path.startsWith('./assets/words/') ||
    path === './assets/logo.svg'
  )
}

/** Every file of the built site with its content hash, in a stable order. */
export function precacheList(dir: string): PrecacheEntry[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name))
    .map((file): PrecacheEntry => {
      const hash = createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 10)
      return ['./' + relative(dir, file).split(sep).join('/'), hash]
    })
    .filter(([path]) => !skip(path))
    .sort(([a], [b]) => (a < b ? -1 : 1))
}

/** Writes the list into the service worker. Any changed file changes sw.js, and that starts an update. */
export function fillServiceWorker(source: string, entries: readonly PrecacheEntry[]): string {
  if (!source.includes(PLACEHOLDER)) throw new Error('public/sw.js has no precache placeholder')
  return source.replace(PLACEHOLDER, JSON.stringify(entries))
}

/**
 * Copies the folders the game loads by path at runtime into the build, then lists every
 * built file in sw.js, so the whole game works offline after the first visit.
 */
export function offlineSite(folders: readonly string[]): Plugin {
  let out = 'dist'
  return {
    name: 'offline-site',
    apply: 'build',
    configResolved(config) {
      out = config.build.outDir
    },
    closeBundle() {
      for (const dir of folders) cpSync(dir, join(out, dir), { recursive: true })
      const sw = join(out, 'sw.js')
      writeFileSync(sw, fillServiceWorker(readFileSync(sw, 'utf8'), precacheList(out)))
    },
  }
}
