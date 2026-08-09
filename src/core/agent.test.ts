import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('guide planner', () => {
  beforeEach(() => vi.resetModules())

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('accepts a bounded model guide', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ configured: true, model: 'test-model' })))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        kind: 'guide',
        guideId: 'notes-basics',
        steps: [{ targetId: 'dock.notes', instruction: 'Open Notes.' }],
        model: 'test-model',
      }))))
    const { planGuide } = await import('./agent')

    await expect(planGuide('notes-basics')).resolves.toMatchObject({ source: 'nvidia', model: 'test-model' })
  })

  it('falls back locally when guide planning times out', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ configured: true, model: 'test-model' })))
      .mockImplementationOnce((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
      })))
    const { planGuide } = await import('./agent')
    const pending = planGuide('downloads-cleanup')

    await vi.advanceTimersByTimeAsync(6_000)
    await expect(pending).resolves.toMatchObject({ source: 'local', guideId: 'downloads-cleanup' })
  })
})
