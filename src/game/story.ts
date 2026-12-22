import { words, type Act, type Fx, type Word } from '../content'

/**
 * The little scene after a finished sentence: the word's picture and Бота act out what was read.
 * Pure choreography: `storyFrame(word, t)` says where everything is `t` seconds in, StoryStage draws it.
 * The stage is 128×96 pixels; actors stand on GROUND and are placed by the middle of their feet.
 */
export const STORY = { w: 128, h: 96 } as const
export const GROUND = 89
/** After this many seconds the plot is over and everybody just keeps gently moving. */
export const PLOT_S = 4.2

export interface Pose {
  x: number
  y: number
  /** Degrees. */
  rot: number
  sx: number
  sy: number
}
export type PropKind =
  'heart' | 'note' | 'star' | 'drop' | 'snow' | 'puff' | 'dust' | 'wow' | 'item' | 'streak'
export interface Prop {
  kind: PropKind
  x: number
  y: number
  /** 0..1 */
  alpha: number
}
export type Sky = 'day' | 'night' | 'rain' | 'snow' | 'golden'

export interface StoryFrame {
  hero: Pose
  bota: Pose
  /** Бота laughs with her mouth open. */
  joy: boolean
  props: Prop[]
  sky: Sky
  /** Colour washing over the steppe up to x = front. */
  tint?: { color: string; front: number }
  /** A strip of river along the bottom. */
  water: boolean
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const ease = (v: number) => 1 - (1 - clamp01(v)) ** 3
/** Fast at first, a little past the end, then back. */
const spring = (v: number) => {
  const p = clamp01(v)
  return p === 1 ? 1 : 1 - Math.cos(p * Math.PI * 2.5) * (1 - p) ** 2.2
}
/** Hops of height `h`, `n` a second; 0 on the ground. */
const hops = (t: number, h: number, n: number) => Math.abs(Math.sin(t * Math.PI * n)) * h
/** Steady pseudo-random number for particle i, so a replay looks the same. */
const noise = (i: number) => (Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1
const rnd = (i: number) => Math.abs(noise(i))

const REST: Pose = { x: 0, y: GROUND, rot: 0, sx: 1, sy: 1 }

/** How each kind of word moves on its own. `t` in seconds; x and y are offsets from where it stands. */
const ACTS: Record<Act, (t: number) => Partial<Pose>> = {
  fly: (t) => ({ x: Math.sin(t * 1.6) * 20, y: -30 - Math.sin(t * 3.1) * 9, rot: Math.cos(t * 1.6) * 12 }),
  walk: (t) => ({ x: Math.sin(t * 1.4) * 17, y: -hops(t, 3, 2.6), rot: Math.sin(t * 8) * 3 }),
  bounce: (t) => {
    const up = hops(t, 1, 1.5)
    const squash = up < 0.25 ? (0.25 - up) * 0.9 : 0
    return { y: -up * 24, sx: 1 + squash, sy: 1 - squash }
  },
  grow: (t) => {
    const s = 0.3 + 0.8 * spring(t / 2.2)
    return { sx: s, sy: s, rot: Math.sin(t * 2) * 4 }
  },
  spin: (t) => ({ rot: ease(t / 2.6) * 720 + Math.sin(t * 2.4) * 5, y: -hops(t, 9, 0.9) }),
  swim: (t) => ({ x: Math.sin(t * 1.3) * 22, y: -3 - Math.sin(t * 3.4) * 4, rot: Math.sin(t * 3.4) * 7 }),
  wobble: (t) => ({ rot: Math.sin(t * 6) * (6 + 8 * Math.exp(-t)), y: -hops(t, 3, 1.2) }),
  glow: (t) => {
    const s = 1 + Math.sin(t * 3) * 0.09
    return { sx: s, sy: s, y: -10 - Math.sin(t * 1.5) * 4 }
  },
}

function put(base: Partial<Pose>, move: Partial<Pose>): Pose {
  return {
    x: (base.x ?? 0) + (move.x ?? 0),
    y: (base.y ?? GROUND) + (move.y ?? 0),
    rot: (base.rot ?? 0) + (move.rot ?? 0),
    sx: (base.sx ?? 1) * (move.sx ?? 1),
    sy: (base.sy ?? 1) * (move.sy ?? 1),
  }
}

/** `n` things falling (or rising) over the whole scene, wrapping around. */
function shower(kind: PropKind, n: number, t: number, speed: number, drift = 0): Prop[] {
  return Array.from({ length: n }, (_, i) => {
    const h = STORY.h + 12
    const y = (rnd(i) * h + t * speed * (0.7 + rnd(i + 50) * 0.6)) % h
    return {
      kind,
      x: (rnd(i + 20) * STORY.w + t * drift + STORY.w * 4) % STORY.w,
      y: (y + h) % h,
      alpha: 1,
    }
  })
}
/** Things floating up from (x, y) one after another. */
function rising(kind: PropKind, n: number, t: number, x: number, y: number, from = 0, wide = 14): Prop[] {
  return Array.from({ length: n }, (_, i) => {
    const age = (t - from - i * 0.35) % (n * 0.35 + 0.6)
    if (t - from - i * 0.35 < 0 || age > 1.5) return null
    return {
      kind,
      x: x + (rnd(i + 3) - 0.5) * wide + Math.sin(age * 4 + i) * 2,
      y: y - age * 24,
      alpha: clamp01((1.5 - age) * 2),
    }
  }).filter((p): p is Prop => p !== null)
}
/** Stars twinkling in a ring. */
function twinkle(n: number, t: number, x: number, y: number, r: number): Prop[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + t * 0.5
    return {
      kind: 'star' as const,
      x: x + Math.cos(a) * r,
      y: y + Math.sin(a) * r * 0.75,
      alpha: clamp01(0.55 + Math.sin(t * 5 + i * 2) * 0.6),
    }
  })
}

const FX: Record<Fx, (t: number, hero: Pose) => Prop[]> = {
  snow: (t) => shower('snow', 26, t, 16, 5),
  drops: (t, h) => rising('drop', 5, t, h.x, h.y - 20, 0.2, 30),
  steam: (t, h) => rising('puff', 5, t, h.x, h.y - 26),
  stars: (t, h) => twinkle(7, t, h.x, h.y - 16, 26),
}

/** The colour each colour word paints the steppe with. */
export const COLORS: Readonly<Record<string, string>> = {
  aq: '#ffffff',
  qara: '#241a1a',
  qyzyl: '#d63a2a',
  kok: '#2f7fd6',
  sary: '#f6cf3b',
  zhasyl: '#4fae3f',
  qonyr: '#8a5426',
  qyzgylt: '#f58fb0',
}

const SKIES: Readonly<Record<string, Sky>> = {
  ai: 'night',
  zhuldyz: 'night',
  zhanbyr: 'rain',
  qar: 'snow',
  shana: 'snow',
  kun: 'golden',
}

/** Which number a number word means: "n12" -> 12. */
export function countOf(word: Word): number {
  return word.category === 'numbers' ? Number(word.id.slice(1)) : 0
}

/** Things in number sentences that have no word of their own in the game. */
const STAND_INS: Readonly<Record<string, string>> = { жылқы: 'at' }

/** What a number sentence counts, if there is a picture of it: "Менде {бір} алма бар." -> алма. */
export function countedThing(word: Word): Word | undefined {
  if (word.category !== 'numbers') return undefined
  const rest = word.sentence
    .replace(/\{.*?\}/, '')
    .toLowerCase()
    .split(/[\s.,!?]+/)
  return words.find(
    (w) => w.category !== 'numbers' && (rest.includes(w.word) || rest.some((r) => STAND_INS[r] === w.id)),
  )
}

/** Seconds at which counted thing `i` of `n` pops up: all of them within the plot. */
export function countAt(i: number, n: number): number {
  return 0.5 + i * Math.min(0.42, 2.9 / n)
}

const BOTA_X = 26
const HERO_X = 86

export function storyFrame(word: Word, t: number): StoryFrame {
  const act = ACTS[word.act]
  const enter = ease(t / 0.6)
  let hero = put({ x: HERO_X, sx: enter, sy: enter }, act(t))
  let bota = put({ x: BOTA_X - (1 - enter) * 50 }, { y: -hops(t, 1.2, 1) })
  let joy = false
  let props: Prop[] = []
  let sky: Sky = SKIES[word.id] ?? 'day'
  let tint: StoryFrame['tint']
  let water = word.act === 'swim'

  switch (word.category) {
    case 'animals':
      // Бота comes closer, says hello, and they play.
      bota = put(
        { x: BOTA_X - (1 - enter) * 50 + ease((t - 0.8) / 0.8) * 12 },
        { y: -hops(t, t > 1.6 ? 9 : 2, 1.6) },
      )
      joy = t > 1.6
      if (t > 0.9 && t < 2.4) props.push({ kind: 'wow', x: hero.x, y: hero.y - 40, alpha: 1 })
      props.push(...rising('heart', 4, t, (hero.x + bota.x) / 2 + 4, 58, 2))
      break
    case 'family':
      // Hearts go back and forth, everybody sways.
      bota = put({ x: BOTA_X + 8 - (1 - enter) * 50 }, { rot: Math.sin(t * 3) * 4, y: -hops(t, 3, 1.5) })
      joy = t > 1
      props.push(...rising('heart', 6, t, 58, 62, 0.7, 26), ...rising('note', 3, t, 100, 50, 1.4, 20))
      break
    case 'numbers': {
      // The things are counted one by one on the left; the numeral stands over Бота on the right.
      const n = countOf(word)
      const last = countAt(n - 1, n)
      hero = put({ x: 102, y: 48 }, { y: t > last ? -hops(t - last, 6, 1.6) : 0, sx: enter, sy: enter })
      bota = put({ x: 102 + (1 - enter) * 50 }, { y: -hops(t, t > last ? 6 : 1.2, 1.6) })
      joy = t > last
      const cols = n <= 4 ? 2 : n <= 9 ? 3 : 4
      const rows = Math.ceil(n / cols)
      for (let i = 0; i < n; i++) {
        const age = t - countAt(i, n)
        if (age < 0) continue
        props.push({
          kind: 'item',
          x: 43 + ((i % cols) - (cols - 1) / 2) * 19,
          y: 88 - (rows - 1 - Math.floor(i / cols)) * 17 - (age < 0.4 ? hops(age, 8, 2.5) : 0),
          alpha: 1,
        })
      }
      if (t > last) props.push(...twinkle(5, t, 102, 32, 20))
      break
    }
    case 'colors':
      // A rainbow runs across and leaves the whole steppe in the word's colour.
      tint = { color: COLORS[word.id] ?? '#e9a23b', front: ease((t - 0.7) / 2) * (STORY.w + 24) }
      joy = t > 2
      bota = put(bota, { y: -hops(Math.max(0, t - 2), 8, 1.6) })
      props.push(...(t > 2 ? twinkle(8, t, hero.x, hero.y - 16, 28) : []))
      break
    case 'nature':
      // The sky changes; Бота looks up in wonder.
      if (sky === 'day' && t > 1) props.push(...twinkle(5, t, hero.x, hero.y - 18, 25))
      if (sky === 'rain') props.push(...shower('drop', 30, t, 90, 6))
      if (sky === 'snow') props.push(...shower('snow', 28, t, 18, 5))
      if (sky === 'night') props.push(...twinkle(9, t * 0.6, 64, 26, 50))
      bota = put(bota, { rot: -5 * ease((t - 0.6) / 0.5) })
      joy = t > 2.2
      break
    case 'home':
      // The thing shines, and Бота can't wait to get it.
      props.push(...(t > 0.8 ? twinkle(6, t, hero.x, hero.y - 16, 25) : []))
      bota = put(bota, { x: ease((t - 1.6) / 0.7) * 14, y: t > 2.2 ? -hops(t - 2.2, 7, 1.6) : 0 })
      joy = t > 1.6
      break
    case 'actions': {
      // Бота does the action herself, together with the picture.
      const own = act(Math.max(0, t - 0.5))
      bota = put(
        { x: BOTA_X + 8 - (1 - enter) * 50 },
        { ...own, x: (own.x ?? 0) * 0.6, y: (own.y ?? 0) * 0.8, rot: (own.rot ?? 0) % 360 },
      )
      joy = t > 0.8
      props.push(...rising('note', 5, t, 58, 56, 0.8, 24))
      break
    }
    case 'transport': {
      // It drives, sails or flies across the whole steppe, and comes back to stop next to Бота.
      const go =
        t < 2.6
          ? -20 + (t / 2.6) * (STORY.w + 40)
          : STORY.w + 20 - ease((t - 2.8) / 1) * (STORY.w + 20 - HERO_X)
      const high = word.act === 'fly' ? -38 : word.act === 'swim' ? -3 : -hops(t, 2, 4)
      hero = put({ x: go }, { y: high + (word.act === 'fly' ? Math.sin(t * 3) * 4 : 0) })
      const passing = Math.abs(hero.x - bota.x) < 34
      if (passing) bota = put(bota, { y: -hops(t, 12, 1.8) })
      joy = passing || t > 3.4
      if (t < 2.6 && word.act !== 'swim' && word.act !== 'fly')
        for (let i = 0; i < 5; i++)
          props.push({ kind: 'dust', x: go - 18 - i * 7, y: GROUND - 3 - rnd(i) * 7, alpha: 1 - i / 5 })
      if (t < 2.6 && word.act === 'fly')
        for (let i = 0; i < 4; i++)
          props.push({ kind: 'streak', x: go - 24 - i * 9, y: hero.y - 14, alpha: 0.8 })
      water ||= word.act === 'swim'
      break
    }
  }
  if (word.fx && sky === 'day') props = props.concat(FX[word.fx](t, hero))
  if (word.fx === 'stars' && sky === 'night') props = props.concat(FX.stars(t, hero))
  return { hero, bota, joy, props, sky, tint, water }
}

/** The scene for children who should not see much movement: the end of the plot, standing still. */
export function stillFrame(word: Word): StoryFrame {
  const f = storyFrame(word, PLOT_S)
  const stand = (p: Pose, x: number): Pose => ({ ...REST, x, y: Math.min(GROUND, Math.max(p.y, 48)) })
  return { ...f, hero: stand(f.hero, f.hero.x), bota: stand({ ...f.bota, y: GROUND }, f.bota.x) }
}

export type StorySound = 'jump' | 'splash' | 'wind' | 'horn' | 'sparkle' | 'tap' | 'win' | 'giggle'

/** Sounds of the scene: [seconds, name, note]. Few and quiet, the sentence is read at the same time. */
export function storySounds(word: Word): [at: number, name: StorySound, step: number][] {
  switch (word.category) {
    case 'numbers': {
      const n = countOf(word)
      return [
        ...Array.from({ length: n }, (_, i): [number, StorySound, number] => [
          countAt(i, n),
          'tap',
          Math.min(i, 9),
        ]),
        [countAt(n - 1, n) + 0.5, 'win', 0],
      ]
    }
    case 'transport':
      return word.act === 'swim'
        ? [
            [0.3, 'splash', 0],
            [1.4, 'splash', 0],
            [3.4, 'horn', 0],
          ]
        : word.act === 'fly'
          ? [
              [0.2, 'wind', 0],
              [3.5, 'sparkle', 0],
            ]
          : [
              [0.4, 'horn', 0],
              [1.1, 'jump', 0],
              [3.5, 'horn', 0],
            ]
    case 'colors':
      return [
        [0.7, 'wind', 0],
        [2.1, 'sparkle', 0],
      ]
    case 'nature':
      return [
        [0.3, word.act === 'swim' || SKIES[word.id] === 'rain' ? 'splash' : 'wind', 0],
        [2.2, 'sparkle', 0],
      ]
    case 'animals':
      return [
        [0.9, word.act === 'swim' ? 'splash' : 'jump', 0],
        [1.7, 'giggle', 0],
      ]
    case 'family':
      return [
        [1, 'sparkle', 0],
        [2.4, 'giggle', 0],
      ]
    case 'home':
      return [
        [0.8, 'sparkle', 0],
        [2.2, 'jump', 0],
      ]
    case 'actions':
      return [
        [0.6, word.act === 'swim' ? 'splash' : 'jump', 0],
        [1.4, 'jump', 0],
        [2.6, 'giggle', 0],
      ]
  }
}
