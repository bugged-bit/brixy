import {
  createNode,
  deleteNode,
  duplicateNode,
  moveNode,
  renameNode,
  restoreNode,
  updateFile,
} from './filesystem'
import { makeId } from './ids'
import { clearSnapshot, loadSnapshot, saveSnapshot } from './persistence'
import { IDS, createSeedSnapshot } from './seed'
import { useFilesStore } from './stores/files'
import { useSystemStore } from './stores/system'
import { useWindowsStore } from './stores/windows'
import type {
  AppId,
  AssistantMemory,
  AssistantProposal,
  FirstRunStage,
  Result,
  VfsNode,
  WindowRecord,
  Workspace,
  WorldAction,
  WorldError,
  WorldEvent,
  WorldSnapshotV1,
} from './types'

type EventInput = WorldEvent extends infer Event
  ? Event extends WorldEvent
    ? Omit<Event, 'id' | 'at'>
    : never
  : never

interface UndoEntry {
  label: string
  undo: () => void
}

const undoStack: UndoEntry[] = []
let saveTimer: ReturnType<typeof setTimeout> | undefined
let bootstrapped = false

function errorResult<T = void>(error: WorldError): Result<T> {
  useFilesStore.getState().setError(error.message)
  useSystemStore.getState().setAssistant('failure', error.message)
  return { ok: false, error }
}

function event(data: EventInput): WorldEvent {
  return {
    ...data,
    id: makeId('event'),
    at: new Date().toISOString(),
  } as WorldEvent
}

export function recordEvent(data: EventInput): WorldEvent {
  const next = event(data)
  useSystemStore.getState().addEvent(next)
  scheduleSave()
  return next
}

function pushUndo(label: string, undo: () => void): void {
  undoStack.push({ label, undo })
  if (undoStack.length > 20) undoStack.shift()
}

export function undoLast(): Result<string> {
  const entry = undoStack.pop()
  if (!entry) {
    return { ok: false, error: { code: 'NOT_FOUND', message: 'Nothing reversible happened recently.' } }
  }
  entry.undo()
  const system = useSystemStore.getState()
  system.notifications
    .filter((notification) => notification.body.includes('Undo remains available'))
    .forEach((notification) => system.dismissNotification(notification.id))
  system.setAssistant('success', `Undid ${entry.label.toLowerCase()}.`)
  if (system.firstRun.stage === 'undo') {
    system.setFirstRun({ stage: 'workspace' })
    system.setAssistant('observing', 'Clean again. What should this desk help you do next?')
  }
  system.notify('Undo complete', `${entry.label} was reverted.`)
  scheduleSave()
  return { ok: true, value: entry.label }
}

export function currentSnapshot(): WorldSnapshotV1 {
  const files = useFilesStore.getState()
  const windows = useWindowsStore.getState()
  const system = useSystemStore.getState()
  return {
    version: 1,
    files: files.nodes,
    windows: windows.windows,
    workspaces: system.workspaces,
    preferences: system.preferences,
    notifications: system.notifications,
    memories: system.memories,
    conversation: system.preferences.rememberConversation ? system.conversation : [],
    events: system.events,
    discoveries: system.discoveries,
    bootedBefore: system.bootedBefore,
    firstRun: system.firstRun,
  }
}

export function scheduleSave(): void {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => saveSnapshot(currentSnapshot()), 240)
}

export function bootstrapWorld(): { recovered: boolean } {
  if (bootstrapped) return { recovered: false }
  bootstrapped = true
  const { snapshot, recovered } = loadSnapshot()
  useFilesStore.getState().reset(snapshot.files)
  useWindowsStore.getState().replace(snapshot.windows)
  useSystemStore.getState().hydrate({
    preferences: snapshot.preferences,
    workspaces: snapshot.workspaces,
    notifications: snapshot.notifications,
    memories: snapshot.memories,
    conversation: snapshot.conversation,
    events: snapshot.events,
    discoveries: snapshot.discoveries,
    bootedBefore: snapshot.bootedBefore,
    firstRun: snapshot.firstRun,
  })
  if (recovered) {
    useSystemStore.getState().notify(
      'World recovered',
      'Stored state was unreadable. Fogdeck restored the original world.',
    )
  }
  return { recovered }
}

function replaceNodesWithUndo(next: Record<string, VfsNode>, label: string): void {
  const previous = useFilesStore.getState().nodes
  useFilesStore.getState().replaceNodes(next)
  pushUndo(label, () => useFilesStore.getState().replaceNodes(previous))
}

export function dispatchWorldAction(action: WorldAction): Result<unknown> {
  useFilesStore.getState().setError(undefined)
  const files = useFilesStore.getState()
  const system = useSystemStore.getState()
  const windows = useWindowsStore.getState()

  switch (action.type) {
    case 'file.create':
    case 'folder.create': {
      const created = createNode(
        files.nodes,
        action.parentId,
        action.name,
        action.type === 'file.create' ? 'file' : 'folder',
        action.type === 'file.create' ? action.mimeType : undefined,
      )
      if (!created.ok) return errorResult(created.error)
      replaceNodesWithUndo(created.value.nodes, `Create ${created.value.node.name}`)
      scheduleSave()
      return { ok: true, value: created.value.node }
    }
    case 'file.update': {
      const updated = updateFile(files.nodes, action.nodeId, action.content)
      if (!updated.ok) return errorResult(updated.error)
      replaceNodesWithUndo(updated.value, 'Edit file')
      recordEvent({ type: 'file.changed', nodeId: action.nodeId })
      return { ok: true, value: undefined }
    }
    case 'node.rename': {
      const renamed = renameNode(files.nodes, action.nodeId, action.name)
      if (!renamed.ok) return errorResult(renamed.error)
      replaceNodesWithUndo(renamed.value, 'Rename item')
      scheduleSave()
      return { ok: true, value: undefined }
    }
    case 'node.move': {
      const moved = moveNode(files.nodes, action.nodeId, action.targetFolderId)
      if (!moved.ok) return errorResult(moved.error)
      replaceNodesWithUndo(moved.value, 'Move item')
      recordEvent({ type: 'file.moved', nodeId: action.nodeId, targetFolderId: action.targetFolderId })
      return { ok: true, value: undefined }
    }
    case 'node.duplicate': {
      const duplicated = duplicateNode(files.nodes, action.nodeId)
      if (!duplicated.ok) return errorResult(duplicated.error)
      replaceNodesWithUndo(duplicated.value.nodes, 'Duplicate item')
      scheduleSave()
      return { ok: true, value: duplicated.value.nodeId }
    }
    case 'node.delete': {
      const deleted = deleteNode(files.nodes, action.nodeId)
      if (!deleted.ok) return errorResult(deleted.error)
      replaceNodesWithUndo(deleted.value, 'Delete item')
      scheduleSave()
      return { ok: true, value: undefined }
    }
    case 'node.restore': {
      const restored = restoreNode(files.nodes, action.nodeId)
      if (!restored.ok) return errorResult(restored.error)
      replaceNodesWithUndo(restored.value, 'Restore item')
      scheduleSave()
      return { ok: true, value: undefined }
    }
    case 'app.open': {
      const opened = windows.open(action.appId, action.context)
      recordEvent({ type: 'app.opened', appId: action.appId, windowId: opened.id })
      return { ok: true, value: opened }
    }
    case 'app.close': {
      const closing = windows.windows.find((item) => item.id === action.windowId)
      windows.close(action.windowId)
      if (closing) recordEvent({ type: 'app.closed', appId: closing.appId, windowId: closing.id })
      return { ok: true, value: undefined }
    }
    case 'workspace.launch': {
      const workspace = system.workspaces.find((item) => item.id === action.workspaceId)
      if (!workspace) {
        return errorResult({ code: 'NOT_FOUND', message: 'That workspace no longer exists.' })
      }
      const previous = windows.windows
      const launched: WindowRecord[] = workspace.windows.map((window, index) => ({
        ...window,
        id: makeId('window'),
        zIndex: 20 + index,
        minimized: false,
      }))
      windows.replace(launched)
      pushUndo('Launch workspace', () => useWindowsStore.getState().replace(previous))
      recordEvent({ type: 'workspace.launched', workspaceId: workspace.id })
      system.setAssistant('success', `${workspace.name} is open.`)
      return { ok: true, value: workspace }
    }
    case 'workspace.rename': {
      const workspace = system.workspaces.find((item) => item.id === action.workspaceId)
      if (!workspace) return errorResult({ code: 'NOT_FOUND', message: 'That workspace no longer exists.' })
      const name = action.name.trim().slice(0, 80)
      if (!name) return errorResult({ code: 'INVALID_NAME', message: 'A workspace needs a name.' })
      if (system.workspaces.some((item) => item.id !== workspace.id && item.name.toLowerCase() === name.toLowerCase())) {
        return errorResult({ code: 'NAME_EXISTS', message: 'A workspace with that name already exists.' })
      }
      system.renameWorkspace(workspace.id, name)
      pushUndo('Rename workspace', () => useSystemStore.getState().renameWorkspace(workspace.id, workspace.name))
      recordEvent({ type: 'workspace.renamed', workspaceId: workspace.id })
      return { ok: true, value: undefined }
    }
    case 'workspace.delete': {
      const workspace = system.workspaces.find((item) => item.id === action.workspaceId)
      if (!workspace) return errorResult({ code: 'NOT_FOUND', message: 'That workspace no longer exists.' })
      system.deleteWorkspace(workspace.id)
      pushUndo('Delete workspace', () => useSystemStore.getState().addWorkspace(workspace))
      recordEvent({ type: 'workspace.deleted', workspaceId: workspace.id })
      return { ok: true, value: undefined }
    }
    case 'preferences.patch': {
      const previous = system.preferences
      system.patchPreferences(action.patch)
      pushUndo('Change settings', () => useSystemStore.getState().hydrate({ preferences: previous }))
      const key = Object.keys(action.patch)[0] as keyof typeof previous
      if (key) recordEvent({ type: 'setting.changed', key })
      return { ok: true, value: undefined }
    }
    case 'world.reset':
      resetWorld()
      return { ok: true, value: undefined }
  }
}

export function openApp(appId: AppId, context?: WindowRecord['context']): WindowRecord {
  const result = dispatchWorldAction({ type: 'app.open', appId, context })
  return (result.ok ? result.value : undefined) as WindowRecord
}

export function closeWindow(windowId: string): void {
  dispatchWorldAction({ type: 'app.close', windowId })
}

export function focusWindow(windowId: string): void {
  if (!useWindowsStore.getState().windows.some((window) => window.id === windowId)) return
  useWindowsStore.getState().focus(windowId)
  scheduleSave()
}

export function moveWindow(windowId: string, x: number, y: number): void {
  if (!useWindowsStore.getState().windows.some((window) => window.id === windowId)) return
  useWindowsStore.getState().move(windowId, x, y)
  const moved = useWindowsStore.getState().windows.find((window) => window.id === windowId)
  if (moved) recordEvent({ type: 'window.moved', windowId, x: moved.x, y: moved.y })
}

export function resizeWindow(windowId: string, width: number, height: number): void {
  if (!useWindowsStore.getState().windows.some((window) => window.id === windowId)) return
  useWindowsStore.getState().resize(windowId, width, height)
  scheduleSave()
}

export function minimizeWindow(windowId: string): void {
  if (!useWindowsStore.getState().windows.some((window) => window.id === windowId)) return
  useWindowsStore.getState().minimize(windowId)
  scheduleSave()
}

export function toggleMaximizeWindow(windowId: string): void {
  if (!useWindowsStore.getState().windows.some((window) => window.id === windowId)) return
  useWindowsStore.getState().toggleMaximize(windowId)
  scheduleSave()
}

export function viewFolder(nodeId: string): void {
  const node = useFilesStore.getState().nodes[nodeId]
  if (!node || node.kind !== 'folder') return
  useFilesStore.getState().viewFolder(nodeId)
  recordEvent({ type: 'folder.viewed', nodeId })
  if (node.hidden) useSystemStore.getState().discover('hidden-files')
  if (nodeId === IDS.downloads && useSystemStore.getState().preferences.initiative !== 'off') {
    const system = useSystemStore.getState()
    const isFirstRunDownload = system.firstRun.stage === 'downloads'
    if (isFirstRunDownload) {
      const safeMoveCount = buildCleanupProposal().moves?.length ?? 0
      system.setFirstRun({ stage: 'cleanup' })
      system.setAssistant(
        'observing',
        safeMoveCount > 0
          ? `There it is. I found ${safeMoveCount} safe move${safeMoveCount === 1 ? '' : 's'} and left the suspicious twins alone.`
          : 'There it is. Nothing has a safe automatic destination, so I will leave it alone.',
      )
      scheduleSave()
    }
    const alreadyCommented = system.events
      .filter((item) => item.type === 'folder.viewed' && item.nodeId === IDS.downloads)
      .length > 1
    if (!alreadyCommented && !isFirstRunDownload) {
      system.setAssistant('observing', 'Fourteen files, three naming conventions, zero adult supervision.')
    }
  }
}

export function buildCleanupProposal(): AssistantProposal {
  const nodes = useFilesStore.getState().nodes
  const moves = Object.values(nodes)
    .filter((node) =>
      node.parentId === IDS.downloads
      && !node.deletedAt
      && !node.name.toLowerCase().includes('copy')
      && node.name !== 'DO_NOT_SORT.dat',
    )
    .map((node) => {
      let targetFolderId: string = IDS.recoveredDocuments
      if (node.kind === 'file' && node.mimeType.startsWith('image/')) targetFolderId = IDS.recoveredPictures
      if (node.kind === 'file' && node.mimeType.startsWith('audio/')) targetFolderId = IDS.recoveredMusic
      return { nodeId: node.id, targetFolderId, enabled: true }
    })
  return {
    id: makeId('proposal'),
    kind: 'cleanup',
    title: 'Clean Downloads',
    summary: `${moves.length} safe moves. The twins and wildcard stay exactly where they are.`,
    moves,
  }
}

export function applyCleanup(proposal: AssistantProposal): Result<number> {
  const system = useSystemStore.getState()
  if (system.preferences.permissions.fileOrganization === 'deny') {
    return errorResult({ code: 'PERMISSION_DENIED', message: 'File organization is disabled in permissions.' })
  }
  const before = useFilesStore.getState().nodes
  let next = before
  const requestedMoves = proposal.moves?.filter((move) => move.enabled) ?? []
  const completedMoves: typeof requestedMoves = []
  for (const item of requestedMoves) {
    const moved = moveNode(next, item.nodeId, item.targetFolderId)
    if (!moved.ok) continue
    next = moved.value
    completedMoves.push(item)
  }
  const movedCount = completedMoves.length
  const skippedCount = requestedMoves.length - movedCount
  if (movedCount > 0) {
    useFilesStore.getState().replaceNodes(next)
    pushUndo('Clean Downloads', () => useFilesStore.getState().replaceNodes(before))
  }
  completedMoves.forEach((move) => {
    recordEvent({ type: 'file.moved', nodeId: move.nodeId, targetFolderId: move.targetFolderId })
  })
  system.setProposal(undefined)
  system.setAssistant(
    movedCount > 0 ? 'success' : 'observing',
    movedCount > 0
      ? `Moved ${movedCount} item${movedCount === 1 ? '' : 's'}.${skippedCount > 0 ? ` ${skippedCount} stale move${skippedCount === 1 ? ' was' : 's were'} skipped.` : ' Ambiguous files stayed put.'}`
      : 'Nothing moved. The proposal was stale or no moves were enabled.',
  )
  if (system.firstRun.stage === 'cleanup' || system.firstRun.stage === 'downloads') {
    system.setFirstRun({ stage: movedCount > 0 ? 'undo' : 'workspace' })
    system.setAssistant(
      movedCount > 0 ? 'success' : 'observing',
      movedCount > 0
        ? 'Done. The safe files moved for real. Want to prove the escape hatch works?'
        : 'Nothing moved, so there is nothing to undo. What should this desk help you do next?',
    )
  }
  if (movedCount > 0) {
    system.notify('Cleanup complete', `${movedCount} item${movedCount === 1 ? '' : 's'} moved. Undo remains available.`)
  } else {
    system.notify('Cleanup unchanged', 'No files moved. Review the folder and try again if needed.')
  }
  scheduleSave()
  return { ok: true, value: movedCount }
}

export function approveAssistantMemory(proposal: AssistantProposal, summary: string): Result<AssistantMemory> {
  const clean = summary.trim().slice(0, 240)
  if (!clean) {
    return errorResult({ code: 'INVALID_NAME', message: 'A memory needs a short description.' })
  }
  const system = useSystemStore.getState()
  const memory: AssistantMemory = {
    id: makeId('memory'),
    kind: 'conversation',
    summary: clean,
    reason: `${proposal.title} You explicitly approved this memory.`,
    sourceEventIds: system.events.slice(-6).map((event) => event.id),
    approvedAt: new Date().toISOString(),
    enabled: true,
  }
  system.addMemory(memory)
  system.setProposal(undefined)
  system.setAssistant('success', 'Saved. You can disable or delete it in Settings.')
  if (system.firstRun.stage === 'memory') system.setFirstRun({ ...system.firstRun, stage: 'complete' })
  scheduleSave()
  return { ok: true, value: memory }
}

export function saveCurrentWorkspace(name: string): Workspace {
  const workspace: Workspace = {
    id: makeId('workspace'),
    name: name.trim() || 'Untitled workspace',
    createdAt: new Date().toISOString(),
    windows: useWindowsStore.getState().windows
      .filter((window) => !window.minimized)
      .map((record) => ({
        appId: record.appId,
        title: record.title,
        x: record.x,
        y: record.y,
        width: record.width,
        height: record.height,
        maximized: record.maximized,
        previousBounds: record.previousBounds,
        context: record.context,
      })),
  }
  useSystemStore.getState().addWorkspace(workspace)
  recordEvent({ type: 'workspace.saved', workspaceId: workspace.id })
  return workspace
}

export function setFirstRunStage(stage: FirstRunStage, choice?: 'create' | 'organize'): void {
  const system = useSystemStore.getState()
  system.setFirstRun({ stage, choice: choice ?? system.firstRun.choice })
  scheduleSave()
}

export function launchFirstRunWorkspace(choice: 'create' | 'organize'): Result<Workspace> {
  const workspaceId = choice === 'create' ? 'workspace-late-shift' : 'workspace-clear-desk'
  const launched = dispatchWorldAction({ type: 'workspace.launch', workspaceId }) as Result<Workspace>
  if (!launched.ok) return launched
  const system = useSystemStore.getState()
  system.setFirstRun({ stage: 'memory', choice })
  system.setAssistant(
    'observing',
    choice === 'create'
      ? 'Notes, music, references, and files—arranged. Should I remember that you like a making desk?'
      : 'Downloads beside Notes—arranged. Should I remember that you like a sorting desk?',
  )
  scheduleSave()
  return launched
}

export function offerFirstRunMemory(): void {
  const system = useSystemStore.getState()
  const choice = system.firstRun.choice ?? 'create'
  system.setProposal({
    id: makeId('proposal'),
    kind: 'memory',
    title: 'Remember this setup?',
    summary: 'Only the practical preference below is stored, and only after approval.',
    memorySummary: choice === 'create'
      ? 'When I ask for a workspace, start with a making setup: Notes, Music, references, and files.'
      : 'When I ask for a workspace, start with an organizing setup: Downloads beside Notes.',
  })
  system.setAssistant('observing', 'Your call. This stays local and editable.')
  scheduleSave()
}

export function resetWorld(): void {
  const seed = createSeedSnapshot()
  clearSnapshot()
  undoStack.splice(0)
  useFilesStore.getState().reset(seed.files)
  useWindowsStore.getState().reset()
  useSystemStore.getState().reset()
  saveSnapshot(seed)
}
