import { describe, expect, it } from 'vitest'
import { loadSnapshot, saveSnapshot, STORAGE_KEY } from './persistence'
import { createSeedSnapshot } from './seed'

describe('persistence boundary', () => {
  it('round trips a V1 snapshot', () => {
    const seed = createSeedSnapshot()
    seed.preferences.theme = 'light'
    saveSnapshot(seed)
    expect(loadSnapshot()).toEqual({ snapshot: seed, recovered: false })
  })

  it('recovers deterministically from corrupt state', () => {
    localStorage.setItem(STORAGE_KEY, '{bad json')
    const result = loadSnapshot()
    expect(result.recovered).toBe(true)
    expect(result.snapshot.version).toBe(1)
    expect(result.snapshot.files['folder-downloads'].name).toBe('Downloads')
  })
})
