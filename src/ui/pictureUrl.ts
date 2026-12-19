import type { Word } from '../content'

/* Word pictures are bundled by Vite, so they work in the build and later inside Capacitor. */
const pictures = import.meta.glob<string>('/assets/words/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function pictureUrl(word: Word): string | undefined {
  return pictures[`/assets/words/${word.id}.svg`]
}
