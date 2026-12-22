import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fillServiceWorker, precacheList } from './offline.ts'

let dir = ''
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'oqiber-'))
  mkdirSync(join(dir, 'audio', 'words'), { recursive: true })
  mkdirSync(join(dir, 'assets', 'words'), { recursive: true })
  writeFileSync(join(dir, 'index.html'), '<html>')
  writeFileSync(join(dir, 'sw.js'), 'sw')
  writeFileSync(join(dir, 'audio', 'words', 'it.mp3'), 'one')
  writeFileSync(join(dir, 'assets', 'words', 'it.svg'), '<svg>')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('offline file list', () => {
  it('lists what the game loads, with paths relative to the page', () => {
    expect(precacheList(dir).map(([p]) => p)).toEqual(['./audio/words/it.mp3', './index.html'])
  })

  it('changes the hash when a recording is replaced under the same name', () => {
    const before = new Map(precacheList(dir))
    writeFileSync(join(dir, 'audio', 'words', 'it.mp3'), 'two')
    const after = new Map(precacheList(dir))
    expect(after.get('./audio/words/it.mp3')).not.toBe(before.get('./audio/words/it.mp3'))
    expect(after.get('./index.html')).toBe(before.get('./index.html'))
  })

  it('fills the real service worker and refuses one without the placeholder', () => {
    const sw = readFileSync('public/sw.js', 'utf8')
    expect(fillServiceWorker(sw, [['./index.html', 'abc']])).toContain('[["./index.html","abc"]]')
    expect(() => fillServiceWorker('nothing here', [])).toThrow()
  })
})
