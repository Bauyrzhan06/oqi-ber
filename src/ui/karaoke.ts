import type { Speaker } from '../audio/speaker'
import { estimatedHighlightTimes, highlightTimes, tokenAt, type Range } from '../game/sentence'

/**
 * Reads a sentence aloud and lights each word up (class `on`) as it is spoken.
 * `stop` ends the highlight early, e.g. when the screen closes or the reading starts over.
 */
export function readAlong(
  speaker: Speaker,
  spoken: string,
  ranges: readonly Range[],
  els: readonly Element[],
): { done: Promise<void>; stop: () => void } {
  const timers: number[] = []
  let stopped = false
  const light = (i: number) => els.forEach((el, k) => el.classList.toggle('on', !stopped && k === i))
  const at = (times: number[], when: () => boolean = () => true) =>
    times.forEach((t, i) => timers.push(window.setTimeout(() => when() && light(i), t)))
  const stop = () => {
    stopped = true
    timers.splice(0).forEach(clearTimeout)
    light(-1)
  }

  async function read() {
    const clip = await speaker.clip(spoken)
    if (stopped) return
    if (clip) {
      // A recording: spread the light over its real length, by word length.
      at(highlightTimes(ranges, clip.dur * 1000))
      await speaker.speak(spoken)
      return
    }
    let bounded = false
    const onBoundary = (ev: SpeechSynthesisEvent) => {
      if (stopped || (ev.name && ev.name !== 'word')) return
      bounded = true
      const i = tokenAt(ranges, ev.charIndex)
      if (i >= 0) light(i)
    }
    // Voices that send no word boundaries get an estimated light.
    timers.push(window.setTimeout(() => !bounded && at(estimatedHighlightTimes(ranges), () => !bounded), 350))
    await speaker.speak(spoken, { rate: 0.8, onBoundary })
  }
  return { done: read().finally(() => !stopped && stop()), stop }
}
