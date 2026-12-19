/** Content types for src/content/words.json. tools/*.py read the same file. */

export type CategoryId =
  'animals' | 'family' | 'numbers' | 'nature' | 'home' | 'colors' | 'actions' | 'transport'

/** How the picture acts out the word once it is built. */
export type Act = 'fly' | 'walk' | 'bounce' | 'grow' | 'spin' | 'swim' | 'wobble' | 'glow'

/** Optional particles shown with the picture. */
export type Fx = 'snow' | 'drops' | 'steam' | 'stars'

export interface Category {
  id: CategoryId
  /** Kazakh name shown on the home screen. */
  kk: string
  /** Russian hint for parents. */
  ru: string
}

export interface Word {
  /** Latin slug, also the file name of assets/words/<id>.svg and the audio clips. */
  id: string
  /** The Kazakh word, lowercase. May contain a space (он бір). */
  word: string
  category: CategoryId
  /** Fallback picture if the SVG fails to load. */
  emoji: string
  act: Act
  fx?: Fx
  /** Sentence with the word in {braces}, e.g. "{Ит} үреді." */
  sentence: string
  /** Optional explicit Kazakh syllables override, e.g. ["түй", "е"]. */
  syllables?: string[]
}

export interface Content {
  categories: Category[]
  words: Word[]
  phrases: {
    praise: string[]
    ui: string[]
  }
}
