import { beforeEach, describe, expect, it } from 'vitest'
import { useWindowsStore } from './stores/windows'

describe('window manager store', () => {
  beforeEach(() => useWindowsStore.getState().reset())

  it('cascades, focuses, minimizes, moves and restores windows', () => {
    const explorer = useWindowsStore.getState().open('explorer')
    const notes = useWindowsStore.getState().open('notes')
    expect(notes.x).toBeGreaterThan(explorer.x)
    useWindowsStore.getState().focus(explorer.id)
    expect(useWindowsStore.getState().activeWindowId).toBe(explorer.id)
    useWindowsStore.getState().resize(explorer.id, 800, 600)
    useWindowsStore.getState().move(explorer.id, 210, 120)
    useWindowsStore.getState().minimize(explorer.id)
    expect(useWindowsStore.getState().windows.find((item) => item.id === explorer.id)?.minimized).toBe(true)
    useWindowsStore.getState().focus(explorer.id)
    expect(useWindowsStore.getState().windows.find((item) => item.id === explorer.id)).toEqual(expect.objectContaining({ x: 210, y: 78, width: 800, height: 600, minimized: false }))
  })

  it('reuses an existing app window with matching context', () => {
    const first = useWindowsStore.getState().open('notes', { nodeId: 'note-field' })
    const second = useWindowsStore.getState().open('notes', { nodeId: 'note-field' })
    expect(second.id).toBe(first.id)
    expect(useWindowsStore.getState().windows).toHaveLength(1)
  })

  it('protects every app from illegible window sizes', () => {
    const music = useWindowsStore.getState().open('music')
    expect(music).toEqual(expect.objectContaining({ width: 680, height: 500 }))
    useWindowsStore.getState().resize(music.id, 340, 240)
    expect(useWindowsStore.getState().windows[0]).toEqual(expect.objectContaining({ width: 620, height: 450 }))
  })
})
