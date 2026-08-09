import { z } from 'zod'
import { createSeedSnapshot } from './seed'
import type { WorldSnapshotV1 } from './types'

export const STORAGE_KEY = 'brixy.world.v1'

const appIdSchema = z.enum(['explorer', 'notes', 'music', 'terminal', 'settings', 'browser', 'workspaces'])

const baseNodeSchema = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  name: z.string(),
  createdAt: z.string(),
  modifiedAt: z.string(),
  hidden: z.boolean().optional(),
  deletedAt: z.string().optional(),
  originalParentId: z.string().optional(),
})

const nodeSchema = z.discriminatedUnion('kind', [
  baseNodeSchema.extend({ kind: z.literal('folder') }),
  baseNodeSchema.extend({
    kind: z.literal('file'),
    mimeType: z.string(),
    content: z.string(),
    size: z.number(),
    assetUrl: z.string().optional(),
  }),
])

const boundsSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
})

const windowSchema = boundsSchema.extend({
  id: z.string(),
  appId: appIdSchema,
  title: z.string(),
  zIndex: z.number(),
  minimized: z.boolean(),
  maximized: z.boolean(),
  previousBounds: boundsSchema.optional(),
  context: z.object({ nodeId: z.string().optional(), url: z.string().optional() }).optional(),
})

const workspaceWindowSchema = boundsSchema.extend({
  appId: appIdSchema,
  title: z.string(),
  maximized: z.boolean(),
  previousBounds: boundsSchema.optional(),
  context: z.object({ nodeId: z.string().optional(), url: z.string().optional() }).optional(),
})

const workspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
  windows: z.array(workspaceWindowSchema),
})

const notificationSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  createdAt: z.string(),
  read: z.boolean(),
  action: z.object({ label: z.string(), command: z.string() }).optional(),
})

const memorySchema = z.object({
  id: z.string(),
  kind: z.enum(['workspace-pattern', 'file-habit', 'conversation']),
  summary: z.string(),
  reason: z.string(),
  sourceEventIds: z.array(z.string()),
  approvedAt: z.string(),
  enabled: z.boolean(),
})

const eventBaseSchema = z.object({ id: z.string(), at: z.string() })
const eventSchema = z.discriminatedUnion('type', [
  eventBaseSchema.extend({ type: z.literal('app.opened'), appId: appIdSchema, windowId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('app.closed'), appId: appIdSchema, windowId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('window.moved'), windowId: z.string(), x: z.number(), y: z.number() }),
  eventBaseSchema.extend({ type: z.literal('file.opened'), nodeId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('file.created'), nodeId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('file.changed'), nodeId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('file.moved'), nodeId: z.string(), targetFolderId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('folder.viewed'), nodeId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('search.performed'), query: z.string() }),
  eventBaseSchema.extend({ type: z.literal('music.started'), nodeId: z.string() }),
  eventBaseSchema.extend({
    type: z.literal('setting.changed'),
    key: z.enum([
      'theme',
      'wallpaper',
      'reducedMotion',
      'sound',
      'initiative',
      'tone',
      'humor',
      'warmth',
      'candor',
      'voiceReplies',
      'rememberConversation',
      'showHidden',
      'permissions',
    ]),
  }),
  eventBaseSchema.extend({ type: z.literal('workspace.launched'), workspaceId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('workspace.saved'), workspaceId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('workspace.renamed'), workspaceId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('workspace.deleted'), workspaceId: z.string() }),
  eventBaseSchema.extend({ type: z.literal('terminal.command'), command: z.string() }),
  eventBaseSchema.extend({ type: z.literal('brixy.dismissed') }),
  eventBaseSchema.extend({ type: z.literal('pattern.repeated'), pattern: z.string() }),
])

const preferencesSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']),
  wallpaper: z.enum(['night-cats', 'meteor-cat', 'hill-cat']),
  reducedMotion: z.boolean(),
  sound: z.boolean(),
  initiative: z.enum(['off', 'low', 'standard']),
  tone: z.enum(['brief', 'dry', 'neutral']),
  humor: z.number().min(0).max(100).default(42),
  warmth: z.number().min(0).max(100).default(64),
  candor: z.number().min(0).max(100).default(78),
  voiceReplies: z.boolean().default(false),
  rememberConversation: z.boolean().default(false),
  showHidden: z.boolean(),
  permissions: z.object({
    fileOrganization: z.enum(['ask', 'allow', 'deny']),
    settings: z.enum(['ask', 'allow', 'deny']),
    workspaces: z.enum(['ask', 'allow', 'deny']),
    terminal: z.enum(['ask', 'allow', 'deny']),
  }),
})

const snapshotSchema = z.object({
  version: z.literal(1),
  files: z.record(z.string(), nodeSchema),
  windows: z.array(windowSchema),
  workspaces: z.array(workspaceSchema),
  preferences: preferencesSchema,
  notifications: z.array(notificationSchema),
  memories: z.array(memorySchema),
  conversation: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(4_000),
    at: z.string(),
  })).max(24).default([]),
  events: z.array(eventSchema),
  discoveries: z.array(z.string()),
  bootedBefore: z.boolean(),
  assistantVisible: z.boolean().default(true),
  firstRun: z.object({
    stage: z.enum(['new', 'offered', 'guiding', 'downloads', 'cleanup', 'undo', 'workspace', 'memory', 'complete', 'skipped']),
  }).optional(),
})

export function loadSnapshot(): { snapshot: WorldSnapshotV1; recovered: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { snapshot: createSeedSnapshot(), recovered: false }
    const parsed = snapshotSchema.safeParse(JSON.parse(raw))
    if (!parsed.success) return { snapshot: createSeedSnapshot(), recovered: true }
    const snapshot = parsed.data
    snapshot.firstRun ??= { stage: snapshot.bootedBefore ? 'skipped' : 'new' }
    if (['guiding', 'downloads', 'cleanup', 'undo', 'workspace', 'memory'].includes(snapshot.firstRun.stage)) {
      snapshot.firstRun = { stage: 'offered' }
    }
    return { snapshot: snapshot as WorldSnapshotV1, recovered: false }
  } catch {
    return { snapshot: createSeedSnapshot(), recovered: true }
  }
}

export function saveSnapshot(snapshot: WorldSnapshotV1): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
}

export function clearSnapshot(): void {
  localStorage.removeItem(STORAGE_KEY)
}
