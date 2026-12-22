export interface Reward {
  id: string
  /** Number of completed words required to unlock. */
  unlockAt: number
  kk: string
  ru: string
  emoji: string
  /** Whether this reward can be worn/displayed on Bota. */
  wearable: boolean
}

export const REWARDS: readonly Reward[] = [
  { id: 'taqiya', unlockAt: 3, kk: 'Тақия', ru: 'Тюбетейка', emoji: '🧢', wearable: true },
  { id: 'shapan', unlockAt: 8, kk: 'Шапан', ru: 'Шапан', emoji: '🧥', wearable: true },
  { id: 'dombyra', unlockAt: 15, kk: 'Домбыра', ru: 'Домбра', emoji: '🎸', wearable: true },
  { id: 'flower', unlockAt: 24, kk: 'Қызғалдақ', ru: 'Тюльпан', emoji: '🌷', wearable: true },
  { id: 'burkit', unlockAt: 35, kk: 'Бүркіт', ru: 'Беркут', emoji: '🦅', wearable: true },
  { id: 'star', unlockAt: 50, kk: 'Жұлдызша', ru: 'Звёздочка', emoji: '⭐', wearable: true },
  { id: 'yurt', unlockAt: 70, kk: 'Алтын үй', ru: 'Золотая юрта', emoji: '⛺', wearable: false },
  { id: 'crown', unlockAt: 90, kk: 'Батыр тәжі', ru: 'Корона батыра', emoji: '👑', wearable: true },
]

export function unlockedRewards(doneCount: number): Reward[] {
  return REWARDS.filter((r) => doneCount >= r.unlockAt)
}

/** «Алтын үй» is not worn: once earned, the киіз үй in the steppe turns gold. */
export function hasGoldYurt(doneCount: number): boolean {
  return unlockedRewards(doneCount).some((r) => r.id === 'yurt')
}

export function nextReward(doneCount: number): Reward | null {
  return REWARDS.find((r) => doneCount < r.unlockAt) ?? null
}
