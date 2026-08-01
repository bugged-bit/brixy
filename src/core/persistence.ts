import { z } from 'zod'
import { createSeedSnapshot } from './seed'
import type { WorldSnapshotV1 } from './types'

export const STORAGE_KEY = 'brixy.world.v1'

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
  appId: z.enum(['explorer', 'notes', 'music', 'terminal', 'settings', 'browser', 'workspaces']),
  title: z.string(),
  zIndex: z.number(),
  minimized: z.boolean(),
  maximized: z.boolean(),
  previousBounds: boundsSchema.optional(),
  context: z.object({ nodeId: z.string().optional(), url: z.string().optional() }).optional(),
})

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
  workspaces: z.array(z.any()),
  preferences: preferencesSchema,
  notifications: z.array(z.any()),
  memories: z.array(z.any()),
  conversation: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().max(4_000),
    at: z.string(),
  })).max(24).default([]),
  events: z.array(z.any()),
  discoveries: z.array(z.string()),
  bootedBefore: z.boolean(),
})

export function loadSnapshot(): { snapshot: WorldSnapshotV1; recovered: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { snapshot: createSeedSnapshot(), recovered: false }
    const parsed = snapshotSchema.safeParse(JSON.parse(raw))
    if (!parsed.success) return { snapshot: createSeedSnapshot(), recovered: true }
    return { snapshot: parsed.data as WorldSnapshotV1, recovered: false }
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
