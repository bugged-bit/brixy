import { beforeEach, describe, expect, it } from 'vitest'
import { handleAssistantCommand } from './assistant'
import { childrenOf } from './filesystem'
import {
  applyCleanup,
  buildCleanupProposal,
  currentSnapshot,
  dispatchWorldAction,
  resetWorld,
  undoLast,
} from './runtime'
import { IDS } from './seed'
import { useFilesStore } from './stores/files'
import { useSystemStore } from './stores/system'
import { useWindowsStore } from './stores/windows'

describe('world coordinator', () => {
  beforeEach(() => resetWorld())

  it('emits ordered events only after successful actions', () => {
    const changed = dispatchWorldAction({ type: 'file.update', nodeId: 'note-field', content: 'changed' })
    const failed = dispatchWorldAction({ type: 'file.update', nodeId: 'missing', content: 'nope' })
    expect(changed.ok).toBe(true)
    expect(failed.ok).toBe(false)
    expect(useSystemStore.getState().events.map((event) => event.type)).toEqual(['file.changed'])
  })

  it('applies cleanup as one undoable operation', () => {
    const proposal = buildCleanupProposal()
    expect(proposal.moves).toHaveLength(12)
    const cleaned = applyCleanup(proposal)
    expect(cleaned).toEqual({ ok: true, value: 12 })
    expect(childrenOf(useFilesStore.getState().nodes, IDS.downloads)).toHaveLength(2)
    expect(undoLast().ok).toBe(true)
    expect(childrenOf(useFilesStore.getState().nodes, IDS.downloads)).toHaveLength(14)
  })

  it('launches the deterministic Late Shift layout', () => {
    const launched = handleAssistantCommand('open Late Shift')
    expect(launched.ok).toBe(true)
    expect(useWindowsStore.getState().windows.map((window) => window.appId)).toEqual(['notes', 'music', 'browser', 'explorer'])
  })

  it('renames and safely deletes a workspace with undo', () => {
    const workspace = useSystemStore.getState().workspaces[0]
    expect(dispatchWorldAction({ type: 'workspace.rename', workspaceId: workspace.id, name: 'Deep Work' }).ok).toBe(true)
    expect(useSystemStore.getState().workspaces[0].name).toBe('Deep Work')
    expect(dispatchWorldAction({ type: 'workspace.delete', workspaceId: workspace.id }).ok).toBe(true)
    expect(useSystemStore.getState().workspaces).toHaveLength(0)
    expect(undoLast().ok).toBe(true)
    expect(useSystemStore.getState().workspaces[0].name).toBe('Deep Work')
  })

  it('dismisses BRIXY without disabling the OS', () => {
    const dismissed = handleAssistantCommand('leave me alone')
    expect(dismissed.ok).toBe(true)
    expect(useSystemStore.getState().assistantVisible).toBe(false)
    expect(dispatchWorldAction({ type: 'app.open', appId: 'explorer' }).ok).toBe(true)
  })

  it('changes theme and stores a versioned aggregate', () => {
    handleAssistantCommand('make it darker')
    expect(currentSnapshot()).toEqual(expect.objectContaining({
      version: 1,
      preferences: expect.objectContaining({ theme: 'dark' }),
    }))
  })
})
