import type { Word } from '../content'
import { pixelEmoji } from '../pixel/emoji'
import { pictureUrl } from './pictureUrl'

/** The word's own 16×16 pixel art; the emoji, pixelated, only if the SVG is missing or fails to load. */
export function WordPicture({ word, className = '' }: { word: Word; className?: string }) {
  return (
    <img
      className={`pixelated ${className}`}
      src={pictureUrl(word) ?? pixelEmoji(word.emoji, 20)}
      alt=""
      draggable={false}
      onError={(e) => {
        const img = e.currentTarget
        img.onerror = null
        img.src = pixelEmoji(word.emoji, 20)
      }}
    />
  )
}
