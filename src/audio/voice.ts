/** Which speech-synthesis voice we ended up with, which decides how Kazakh text is spoken. */
export type VoiceMode = 'kk' | 'ru' | 'other' | 'none'

/** The fields of SpeechSynthesisVoice we use. */
export type VoiceLike = Pick<SpeechSynthesisVoice, 'voiceURI' | 'lang' | 'name'>

const KK = /^kk/i
const RU = /^ru/i

export function modeOf(voice: VoiceLike | null): VoiceMode {
  if (!voice) return 'none'
  return KK.test(voice.lang) ? 'kk' : RU.test(voice.lang) ? 'ru' : 'other'
}

/** The parent's saved voice if it still exists, else a Kazakh voice, else a Russian one. */
export function chooseVoice<V extends VoiceLike>(voices: readonly V[], savedURI = ''): { voice: V | null; mode: VoiceMode } {
  const voice =
    (savedURI && voices.find((v) => v.voiceURI === savedURI)) ||
    voices.find((v) => KK.test(v.lang)) ||
    voices.find((v) => RU.test(v.lang)) ||
    null
  return { voice, mode: modeOf(voice) }
}

/** Voices for the parents' list: Kazakh first, then Russian, then other Turkic languages, then the rest. */
export function rankVoices<V extends VoiceLike>(voices: readonly V[]): V[] {
  const rank = (v: VoiceLike) => (KK.test(v.lang) ? 0 : RU.test(v.lang) ? 1 : /^(tr|uz|ky|az)/i.test(v.lang) ? 2 : 3)
  return [...voices].sort((a, b) => rank(a) - rank(b) || a.lang.localeCompare(b.lang))
}

/** Closest Russian letter for each Kazakh-only letter. One character each, so word boundaries stay in place. */
const RU_FOR_KK: Record<string, string> = { ә: 'э', ғ: 'г', қ: 'к', ң: 'н', ө: 'ё', ұ: 'у', ү: 'ю', һ: 'х', і: 'и' }

/** Text as a voice of this mode can read it: a Russian voice gets Kazakh letters swapped for Russian ones. */
export function forVoice(text: string, mode: VoiceMode): string {
  if (mode !== 'ru') return text
  return text.replace(/[әғқңөұүһіӘҒҚҢӨҰҮҺІ]/g, (ch) => {
    const lower = ch.toLowerCase()
    const r = RU_FOR_KK[lower]
    return ch === lower ? r : r.toUpperCase()
  })
}

/** Roughly how long speech synthesis takes to say `text`, in ms. */
export function speechEstimateMs(text: string, rate: number): number {
  return 450 + (text.length * 110) / rate
}
