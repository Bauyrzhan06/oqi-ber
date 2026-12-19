import { describe, expect, it } from 'vitest'
import { splitSyllables, letterSyllableMap } from './syllables'

describe('Kazakh syllabification', () => {
  it('keeps single-vowel words as one syllable', () => {
    expect(splitSyllables('ит')).toEqual(['ит'])
    expect(splitSyllables('құс')).toEqual(['құс'])
    expect(splitSyllables('нан')).toEqual(['нан'])
  })

  it('splits standard V-C-V and V-C1-C2-V Kazakh words', () => {
    expect(splitSyllables('ана')).toEqual(['а', 'на'])
    expect(splitSyllables('бала')).toEqual(['ба', 'ла'])
    expect(splitSyllables('алма')).toEqual(['ал', 'ма'])
    expect(splitSyllables('қасқыр')).toEqual(['қас', 'қыр'])
    expect(splitSyllables('жұлдыз')).toEqual(['жұл', 'дыз'])
    expect(splitSyllables('көбелек')).toEqual(['кө', 'бе', 'лек'])
  })

  it('splits multi-word phrases and maps letters to syllable indices', () => {
    expect(splitSyllables('он бір')).toEqual(['он', 'бір'])
    expect(splitSyllables('он алты')).toEqual(['он', 'ал', 'ты'])
    expect(letterSyllableMap('алма')).toEqual([0, 0, 1, 1])
  })

  it('respects custom syllable overrides', () => {
    expect(splitSyllables('түйе', ['түй', 'е'])).toEqual(['түй', 'е'])
  })
})
