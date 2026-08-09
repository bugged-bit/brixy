import { beforeEach, describe, expect, it } from 'vitest'
import { approveAssistantPermission, handleAssistantCommand } from './assistant'
import { childrenOf } from './filesystem'
import {
  applyCleanup,
  buildCleanupProposal,
  closeWindow,
  currentSnapshot,
  dispatchWorldAction,
  focusWindow,
  minimizeWindow,
  moveWindow,
  openApp,
  resetWorld,
  resizeWindow,
  toggleMaximizeWindow,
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
    useSystemStore.getState().setFirstRun({ stage: 'offered' })
    const proposal = buildCleanupProposal()
    expect(proposal.moves).toHaveLength(12)
    const cleaned = applyCleanup(proposal)
    expect(cleaned).toEqual({ ok: true, value: 12 })
    expect(useSystemStore.getState().firstRun.stage).toBe('offered')
    expect(childrenOf(useFilesStore.getState().nodes, IDS.downloads)).toHaveLength(2)
    expect(useSystemStore.getState().notifications.at(-1)?.action).toEqual({ label: 'Undo that move', command: 'undo' })
    expect(undoLast().ok).toBe(true)
    expect(useSystemStore.getState().firstRun.stage).toBe('offered')
    expect(childrenOf(useFilesStore.getState().nodes, IDS.downloads)).toHaveLength(14)
  })

  it('records only cleanup moves that succeeded', () => {
    const proposal = buildCleanupProposal()
    const failedMove = proposal.moves?.[0]
    if (!failedMove) throw new Error('Seed cleanup move missing')
    failedMove.targetFolderId = 'missing-folder'
    expect(applyCleanup(proposal)).toEqual({ ok: true, value: 11 })
    const moveEvents = useSystemStore.getState().events.filter((event) => event.type === 'file.moved')
    expect(moveEvents).toHaveLength(11)
    expect(moveEvents.some((event) => event.nodeId === failedMove.nodeId)).toBe(false)
  })

  it('derives first-run cleanup copy from the current Downloads contents', () => {
    const move = buildCleanupProposal().moves?.[0]
    if (!move) throw new Error('Seed cleanup move missing')
    expect(dispatchWorldAction({ type: 'node.move', nodeId: move.nodeId, targetFolderId: move.targetFolderId }).ok).toBe(true)
    expect(buildCleanupProposal().summary).toContain('11 safe moves')
  })

  it('launches the deterministic Late Shift layout', () => {
    const requested = handleAssistantCommand('open Late Shift')
    expect(requested).toEqual(expect.objectContaining({ ok: false, error: expect.objectContaining({ code: 'PERMISSION_REQUIRED' }) }))
    const proposal = useSystemStore.getState().proposal
    if (!proposal) throw new Error('Workspace permission proposal missing')
    const launched = approveAssistantPermission(proposal)
    expect(launched.ok).toBe(true)
    expect(useWindowsStore.getState().windows.map((window) => window.appId)).toEqual(['notes', 'music', 'browser', 'explorer'])
    expect(useSystemStore.getState().preferences.permissions.workspaces).toBe('ask')
  })

  it('asks once for settings and Terminal, while deny remains authoritative', () => {
    expect(handleAssistantCommand('make it darker')).toEqual(expect.objectContaining({
      ok: false,
      error: expect.objectContaining({ code: 'PERMISSION_REQUIRED' }),
    }))
    const themeProposal = useSystemStore.getState().proposal
    if (!themeProposal) throw new Error('Theme permission proposal missing')
    expect(approveAssistantPermission(themeProposal).ok).toBe(true)
    expect(useSystemStore.getState().preferences.theme).toBe('dark')

    expect(handleAssistantCommand('open terminal')).toEqual(expect.objectContaining({
      ok: false,
      error: expect.objectContaining({ code: 'PERMISSION_REQUIRED' }),
    }))
    const terminalProposal = useSystemStore.getState().proposal
    if (!terminalProposal) throw new Error('Terminal permission proposal missing')
    expect(approveAssistantPermission(terminalProposal).ok).toBe(true)
    expect(useWindowsStore.getState().windows.some((window) => window.appId === 'terminal')).toBe(true)

    const permissions = useSystemStore.getState().preferences.permissions
    useSystemStore.getState().patchPreferences({ permissions: { ...permissions, settings: 'deny' } })
    expect(handleAssistantCommand('light theme')).toEqual(expect.objectContaining({
      ok: false,
      error: expect.objectContaining({ code: 'PERMISSION_DENIED' }),
    }))
    expect(useSystemStore.getState().preferences.theme).toBe('dark')
  })

  it('coordinates and records window interactions', () => {
    const opened = openApp('notes')
    moveWindow(opened.id, -100, -100)
    resizeWindow(opened.id, 640, 480)
    minimizeWindow(opened.id)
    focusWindow(opened.id)
    toggleMaximizeWindow(opened.id)
    expect(useSystemStore.getState().events.at(-1)).toEqual(expect.objectContaining({
      type: 'window.moved',
      windowId: opened.id,
      x: 8,
      y: 8,
    }))
    expect(currentSnapshot().windows[0]).toEqual(expect.objectContaining({ minimized: false, maximized: true }))
    closeWindow(opened.id)
    expect(currentSnapshot().windows).toHaveLength(0)
    expect(useSystemStore.getState().events.at(-1)).toEqual(expect.objectContaining({ type: 'app.closed', windowId: opened.id }))
  })

  it('renames and safely deletes a workspace with undo', () => {
    const workspace = useSystemStore.getState().workspaces[0]
    expect(dispatchWorldAction({ type: 'workspace.rename', workspaceId: workspace.id, name: 'Deep Work' }).ok).toBe(true)
    expect(useSystemStore.getState().workspaces.some((item) => item.name === 'Deep Work')).toBe(true)
    expect(dispatchWorldAction({ type: 'workspace.delete', workspaceId: workspace.id }).ok).toBe(true)
    expect(useSystemStore.getState().workspaces).toHaveLength(1)
    expect(undoLast().ok).toBe(true)
    expect(useSystemStore.getState().workspaces.some((item) => item.name === 'Deep Work')).toBe(true)
  })

  it('dismisses BRIXY without disabling the OS', () => {
    const dismissed = handleAssistantCommand('leave me alone')
    expect(dismissed.ok).toBe(true)
    expect(useSystemStore.getState().assistantVisible).toBe(false)
    expect(dispatchWorldAction({ type: 'app.open', appId: 'explorer' }).ok).toBe(true)
  })

  it('changes theme and stores a versioned aggregate', () => {
    const permissions = useSystemStore.getState().preferences.permissions
    useSystemStore.getState().patchPreferences({ permissions: { ...permissions, settings: 'allow' } })
    handleAssistantCommand('make it darker')
    expect(currentSnapshot()).toEqual(expect.objectContaining({
      version: 1,
      preferences: expect.objectContaining({ theme: 'dark' }),
      firstRun: { stage: 'new' },
    }))
  })
})
