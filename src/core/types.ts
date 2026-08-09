export type NodeId = string
export type AppId =
  | 'explorer'
  | 'notes'
  | 'music'
  | 'terminal'
  | 'settings'
  | 'browser'
  | 'workspaces'

export type AssistantState =
  | 'idle'
  | 'observing'
  | 'thinking'
  | 'working'
  | 'success'
  | 'failure'

export type FirstRunStage =
  | 'new'
  | 'offered'
  | 'complete'
  | 'skipped'

export interface FirstRunState {
  stage: FirstRunStage
}

export type GuideId =
  | 'downloads-cleanup'
  | 'notes-basics'
  | 'workspace-setup'

export type GuideChoice = 'show' | 'do' | 'dismiss'

export type GuideTargetId =
  | 'desktop.downloads'
  | 'explorer.ask-brixy'
  | 'cleanup.exclude'
  | 'cleanup.apply'
  | 'dock.notes'
  | 'notes.new'
  | 'notes.editor'
  | 'dock.workspaces'
  | 'workspaces.launch'

export interface GuideStep {
  targetId: GuideTargetId
  instruction: string
}

export interface GuidePlan {
  kind: 'guide'
  guideId: GuideId
  steps: GuideStep[]
  source: 'nvidia' | 'local'
  model?: string
}

export interface GuideSession extends GuidePlan {
  stepIndex: number
  startedAt: string
}

export type PermissionLevel = 'ask' | 'allow' | 'deny'
export type PermissionKey =
  | 'fileOrganization'
  | 'settings'
  | 'workspaces'
  | 'terminal'

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: WorldError }

export interface WorldError {
  code:
    | 'NOT_FOUND'
    | 'NAME_EXISTS'
    | 'INVALID_MOVE'
    | 'INVALID_NAME'
    | 'PERMISSION_REQUIRED'
    | 'PERMISSION_DENIED'
    | 'UNSUPPORTED_COMMAND'
    | 'CORRUPT_STATE'
  message: string
}

interface BaseNode {
  id: NodeId
  parentId: NodeId | null
  name: string
  createdAt: string
  modifiedAt: string
  hidden?: boolean
  deletedAt?: string
  originalParentId?: NodeId
}

export interface FileNode extends BaseNode {
  kind: 'file'
  mimeType: string
  content: string
  size: number
  assetUrl?: string
}

export interface FolderNode extends BaseNode {
  kind: 'folder'
}

export type VfsNode = FileNode | FolderNode

export interface WindowRecord {
  id: string
  appId: AppId
  title: string
  x: number
  y: number
  width: number
  height: number
  zIndex: number
  minimized: boolean
  maximized: boolean
  previousBounds?: Pick<WindowRecord, 'x' | 'y' | 'width' | 'height'>
  context?: { nodeId?: NodeId; url?: string }
}

export interface Workspace {
  id: string
  name: string
  createdAt: string
  windows: Array<Omit<WindowRecord, 'id' | 'zIndex' | 'minimized'>>
}

export interface Notification {
  id: string
  title: string
  body: string
  createdAt: string
  read: boolean
  action?: { label: string; command: string }
}

export interface AssistantMemory {
  id: string
  kind: 'workspace-pattern' | 'file-habit' | 'conversation'
  summary: string
  reason: string
  sourceEventIds: string[]
  approvedAt: string
  enabled: boolean
}

export interface AssistantConversationTurn {
  role: 'user' | 'assistant'
  content: string
  at: string
}

export interface AssistantProposal {
  id: string
  kind: 'cleanup' | 'workspace' | 'memory' | 'permission'
  title: string
  summary: string
  moves?: Array<{ nodeId: NodeId; targetFolderId: NodeId; enabled: boolean }>
  workspaceName?: string
  memorySummary?: string
  permissionKey?: PermissionKey
  command?: string
}

export interface Preferences {
  theme: 'system' | 'light' | 'dark'
  wallpaper: 'night-cats' | 'meteor-cat' | 'hill-cat'
  reducedMotion: boolean
  sound: boolean
  initiative: 'off' | 'low' | 'standard'
  tone: 'brief' | 'dry' | 'neutral'
  humor: number
  warmth: number
  candor: number
  voiceReplies: boolean
  rememberConversation: boolean
  showHidden: boolean
  permissions: Record<PermissionKey, PermissionLevel>
}

interface EventBase {
  id: string
  at: string
}

export type WorldEvent =
  | (EventBase & { type: 'app.opened'; appId: AppId; windowId: string })
  | (EventBase & { type: 'app.closed'; appId: AppId; windowId: string })
  | (EventBase & { type: 'window.moved'; windowId: string; x: number; y: number })
  | (EventBase & { type: 'file.opened'; nodeId: NodeId })
  | (EventBase & { type: 'file.created'; nodeId: NodeId })
  | (EventBase & { type: 'file.changed'; nodeId: NodeId })
  | (EventBase & { type: 'file.moved'; nodeId: NodeId; targetFolderId: NodeId })
  | (EventBase & { type: 'folder.viewed'; nodeId: NodeId })
  | (EventBase & { type: 'search.performed'; query: string })
  | (EventBase & { type: 'music.started'; nodeId: NodeId })
  | (EventBase & { type: 'setting.changed'; key: keyof Preferences })
  | (EventBase & { type: 'workspace.launched'; workspaceId: string })
  | (EventBase & { type: 'workspace.saved'; workspaceId: string })
  | (EventBase & { type: 'workspace.renamed'; workspaceId: string })
  | (EventBase & { type: 'workspace.deleted'; workspaceId: string })
  | (EventBase & { type: 'terminal.command'; command: string })
  | (EventBase & { type: 'brixy.dismissed' })
  | (EventBase & { type: 'pattern.repeated'; pattern: string })

export type WorldAction =
  | { type: 'file.create'; parentId: NodeId; name: string; mimeType?: string }
  | { type: 'folder.create'; parentId: NodeId; name: string }
  | { type: 'file.update'; nodeId: NodeId; content: string }
  | { type: 'node.rename'; nodeId: NodeId; name: string }
  | { type: 'node.move'; nodeId: NodeId; targetFolderId: NodeId }
  | { type: 'node.duplicate'; nodeId: NodeId }
  | { type: 'node.delete'; nodeId: NodeId }
  | { type: 'node.restore'; nodeId: NodeId }
  | { type: 'app.open'; appId: AppId; context?: WindowRecord['context'] }
  | { type: 'app.close'; windowId: string }
  | { type: 'workspace.launch'; workspaceId: string }
  | { type: 'workspace.rename'; workspaceId: string; name: string }
  | { type: 'workspace.delete'; workspaceId: string }
  | { type: 'preferences.patch'; patch: Partial<Preferences> }
  | { type: 'world.reset' }

export interface WorldSnapshotV1 {
  version: 1
  files: Record<NodeId, VfsNode>
  windows: WindowRecord[]
  workspaces: Workspace[]
  preferences: Preferences
  notifications: Notification[]
  memories: AssistantMemory[]
  conversation: AssistantConversationTurn[]
  events: WorldEvent[]
  discoveries: string[]
  bootedBefore: boolean
  firstRun: FirstRunState
  assistantVisible: boolean
}
