import { searchNodes } from './filesystem'
import {
  buildCleanupProposal,
  dispatchWorldAction,
  openApp,
  recordEvent,
  undoLast,
} from './runtime'
import { useFilesStore } from './stores/files'
import { useSystemStore } from './stores/system'
import type { Result } from './types'

export interface AssistantReply {
  message: string
  action?: string
}

function reply(message: string, action?: string): Result<AssistantReply> {
  useSystemStore.getState().setAssistant('success', message)
  return { ok: true, value: { message, action } }
}

function selectedDescription(): string {
  const files = useFilesStore.getState()
  const selected = files.nodes[files.selectedIds[0]]
  if (!selected) return 'Select a file first and I will explain what it is.'
  if (selected.kind === 'folder') return `${selected.name} is a folder. It contains files from this local world only.`
  const type = selected.mimeType.replace('application/', '').replace('text/', '')
  return `${selected.name} is a ${type} file, ${selected.size} bytes in the virtual filesystem.`
}

export function handleAssistantCommand(rawInput: string): Result<AssistantReply> {
  const input = rawInput.trim()
  const lower = input.toLowerCase()
  const system = useSystemStore.getState()
  system.setAssistant('thinking', 'Checking the world.')

  if (!input) return reply('Try “clean Downloads”, “find notes”, “open Late Shift”, or “undo”.')

  if (/\b(go away|dismiss|leave me alone|hide)\b/.test(lower)) {
    system.dismissAssistant()
    recordEvent({ type: 'brixy.dismissed' })
    return { ok: true, value: { message: 'BRIXY dismissed.' } }
  }

  if (/\b(undo|take that back)\b/.test(lower)) {
    const undone = undoLast()
    return undone.ok
      ? reply(`Undid ${undone.value.toLowerCase()}.`)
      : { ok: false, error: undone.error }
  }

  if (lower === 'cleanup' || (/\b(clean|organize|sort)\b/.test(lower) && lower.includes('download'))) {
    if (system.preferences.permissions.fileOrganization === 'deny') {
      return { ok: false, error: { code: 'PERMISSION_DENIED', message: 'File organization is disabled in BRIXY permissions.' } }
    }
    const proposal = buildCleanupProposal()
    system.setProposal(proposal)
    system.setAssistant('observing', proposal.summary)
    return { ok: true, value: { message: proposal.summary, action: 'review-cleanup' } }
  }

  const rememberMatch = input.match(/^remember(?: that)?\s+(.+)/i)
  if (rememberMatch) {
    const memorySummary = rememberMatch[1].trim().slice(0, 240)
    const proposal = {
      id: `memory-${Date.now()}`,
      kind: 'memory' as const,
      title: 'Remember this?',
      summary: 'Nothing is stored until you approve it.',
      memorySummary,
    }
    system.setProposal(proposal)
    system.setAssistant('observing', proposal.summary)
    return { ok: true, value: { message: proposal.summary, action: 'review-memory' } }
  }

  const moveSelectionMatch = input.match(/move\s+(?:the\s+)?selection\s+to\s+(.+)/i)
  if (moveSelectionMatch) {
    if (system.preferences.permissions.fileOrganization === 'deny') {
      return { ok: false, error: { code: 'PERMISSION_DENIED', message: 'File organization is disabled in BRIXY permissions.' } }
    }
    const files = useFilesStore.getState()
    const targetName = moveSelectionMatch[1].trim().toLowerCase()
    const target = Object.values(files.nodes).find((node) =>
      node.kind === 'folder' && !node.deletedAt && node.name.toLowerCase() === targetName,
    )
    if (!target) return { ok: false, error: { code: 'NOT_FOUND', message: `I cannot find a folder named ${moveSelectionMatch[1].trim()}.` } }
    if (!files.selectedIds.length) return reply('Select one or more items first.')
    const proposal = {
      id: `move-${Date.now()}`,
      kind: 'cleanup' as const,
      title: `Move selection to ${target.name}`,
      summary: `${files.selectedIds.length} selected item${files.selectedIds.length === 1 ? '' : 's'} ready for review.`,
      moves: files.selectedIds.map((nodeId) => ({ nodeId, targetFolderId: target.id, enabled: true })),
    }
    system.setProposal(proposal)
    system.setAssistant('observing', proposal.summary)
    return { ok: true, value: { message: proposal.summary, action: 'review-move' } }
  }

  const findMatch = input.match(/(?:find|search(?: for)?)\s+(.+)/i)
  if (findMatch) {
    const query = findMatch[1].trim()
    const found = searchNodes(useFilesStore.getState().nodes, query, system.preferences.showHidden)
    openApp('explorer')
    useFilesStore.getState().select(found.map((node) => node.id))
    recordEvent({ type: 'search.performed', query })
    return reply(found.length ? `Found ${found.length} match${found.length === 1 ? '' : 'es'} for “${query}”.` : `Nothing matched “${query}”.`)
  }

  if (/\b(open|launch|start)\b/.test(lower) && /\b(workspace|late shift|design workspace)\b/.test(lower)) {
    if (system.preferences.permissions.workspaces === 'deny') {
      return { ok: false, error: { code: 'PERMISSION_DENIED', message: 'Workspace actions are disabled in BRIXY permissions.' } }
    }
    const requested = lower.replace(/\b(open|launch|start|the|workspace)\b/g, ' ').replace(/\s+/g, ' ').trim()
    const workspace = system.workspaces.find((item) => item.name.toLowerCase().includes(requested || 'late shift'))
      ?? system.workspaces.find((item) => item.name.toLowerCase().includes('late shift'))
    if (!workspace) return reply('That workspace is missing.')
    const launched = dispatchWorldAction({ type: 'workspace.launch', workspaceId: workspace.id })
    return launched.ok ? reply(`${workspace.name} is arranged.`) : { ok: false, error: launched.error }
  }

  if (/\b(dark|darker|night theme)\b/.test(lower)) {
    if (system.preferences.permissions.settings === 'deny') {
      return { ok: false, error: { code: 'PERMISSION_DENIED', message: 'Settings changes are disabled in BRIXY permissions.' } }
    }
    const changed = dispatchWorldAction({ type: 'preferences.patch', patch: { theme: 'dark' } })
    return changed.ok ? reply('Dark theme set.') : { ok: false, error: changed.error }
  }

  if (/\b(light|lighter|day theme)\b/.test(lower)) {
    if (system.preferences.permissions.settings === 'deny') {
      return { ok: false, error: { code: 'PERMISSION_DENIED', message: 'Settings changes are disabled in BRIXY permissions.' } }
    }
    const changed = dispatchWorldAction({ type: 'preferences.patch', patch: { theme: 'light' } })
    return changed.ok ? reply('Light theme set.') : { ok: false, error: changed.error }
  }

  if (/\b(play|music|queue)\b/.test(lower)) {
    openApp('music')
    return reply('Music is open. Playback waits for your click.')
  }

  if (/\b(what is|explain).*(file|this|selected)\b/.test(lower)) return reply(selectedDescription())

  if (/\b(what changed|recent|activity|explain changes)\b/.test(lower)) {
    const recent = system.events.slice(-5)
    return reply(recent.length
      ? `Recent activity: ${recent.map((item) => item.type.replace('.', ' ')).join(', ')}.`
      : 'Nothing has changed yet.')
  }

  const app = (['explorer', 'notes', 'music', 'terminal', 'settings', 'browser', 'workspaces'] as const)
    .find((candidate) => lower.includes(candidate))
  if (app && /\b(open|launch|show)\b/.test(lower)) {
    openApp(app)
    return reply(`${app[0].toUpperCase()}${app.slice(1)} is open.`)
  }

  system.setAssistant('failure', 'I did not map that to a safe local action.')
  return {
    ok: false,
    error: {
      code: 'UNSUPPORTED_COMMAND',
      message: 'Try cleanup, find, workspace launch, undo, theme, music, explain file, or dismiss.',
    },
  }
}
