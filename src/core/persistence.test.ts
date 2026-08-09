import { describe, expect, it } from 'vitest'
import { loadSnapshot, saveSnapshot, STORAGE_KEY } from './persistence'
import { createSeedSnapshot } from './seed'

describe('persistence boundary', () => {
  it('round trips a V1 snapshot', () => {
    const seed = createSeedSnapshot()
    seed.preferences.theme = 'light'
    seed.discoveries.push('guide.downloads-cleanup.completed')
    seed.assistantVisible = false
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

  it('validates every persisted collection', () => {
    const seed = createSeedSnapshot()
    const invalidCollections = [
      { workspaces: [{ id: 'bad', name: 'Bad', createdAt: 'now', windows: [{ appId: 'calculator' }] }] },
      { notifications: [{ id: 'bad', title: 'Bad', body: 'Bad', createdAt: 'now', read: 'yes' }] },
      { memories: [{ id: 'bad', kind: 'guess', summary: 'Bad', reason: 'Bad', sourceEventIds: [], approvedAt: 'now', enabled: true }] },
      { events: [{ id: 'bad', at: 'now', type: 'world.exploded' }] },
    ]
    for (const invalid of invalidCollections) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...seed, ...invalid }))
      expect(loadSnapshot().recovered).toBe(true)
    }
  })

  it('migrates snapshots created before first-run state existed', () => {
    const legacy = structuredClone(createSeedSnapshot()) as Partial<ReturnType<typeof createSeedSnapshot>>
    delete legacy.firstRun
    legacy.bootedBefore = true
    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacy))
    expect(loadSnapshot()).toEqual(expect.objectContaining({
      recovered: false,
      snapshot: expect.objectContaining({ firstRun: { stage: 'skipped' } }),
    }))
  })

  it('returns an interrupted legacy introduction to its safe offer', () => {
    const legacy = createSeedSnapshot() as unknown as { firstRun: { stage: string } }
    legacy.firstRun = { stage: 'cleanup' }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacy))
    expect(loadSnapshot().snapshot.firstRun).toEqual({ stage: 'offered' })
  })
})
