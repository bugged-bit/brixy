import { z } from 'zod'
import { handleAssistantCommand } from './assistant'
import { GUIDE_TARGET_IDS, GUIDE_TARGETS_BY_ID, localGuidePlan } from './guides'
import { useFilesStore } from './stores/files'
import { useSystemStore } from './stores/system'
import { useWindowsStore } from './stores/windows'
import type { GuideId, GuidePlan } from './types'

export interface ConversationTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface AgentTurn {
  reply: string
  source: 'nvidia' | 'local'
  model?: string
}

const operationSchema = z.object({
  id: z.string(),
  action: z.enum([
    'cleanup_downloads',
    'find_files',
    'open_workspace',
    'open_app',
    'set_theme',
    'open_music',
    'move_selection',
    'explain_selection',
    'summarize_activity',
    'remember',
    'undo',
    'dismiss',
  ]),
  detail: z.string().optional(),
})

const planSchema = z.object({
  kind: z.literal('plan'),
  tools: z.array(operationSchema).min(1).max(3),
  model: z.string(),
})

const directReplySchema = z.object({
  kind: z.literal('reply'),
  reply: z.string().min(1),
  model: z.string(),
})

const guidePlanSchema = z.object({
  kind: z.literal('guide'),
  guideId: z.enum(['downloads-cleanup', 'notes-basics', 'workspace-setup']),
  steps: z.array(z.object({
    targetId: z.enum(GUIDE_TARGET_IDS),
    instruction: z.string().min(1).max(180),
  })).min(1).max(4),
  model: z.string(),
})

type Operation = z.infer<typeof operationSchema>
type OperationResult = Pick<Operation, 'action' | 'detail'> & { ok: boolean; message: string }

function worldContext() {
  const files = useFilesStore.getState()
  const windows = useWindowsStore.getState()
  const system = useSystemStore.getState()
  const selected = files.selectedIds.map((id) => files.nodes[id]).filter(Boolean)
  const active = windows.windows.find((window) => window.id === windows.activeWindowId)

  return {
    activeApp: active?.appId ?? 'desktop',
    currentFolder: files.nodes[files.currentFolderId]?.name ?? 'unknown',
    selected: selected.map((node) => ({ name: node.name, kind: node.kind })),
    openApps: windows.windows.filter((window) => !window.minimized).map((window) => window.appId),
    recentEvents: system.events.slice(-16).map((event) => event.type),
    approvedMemories: system.memories.filter((memory) => memory.enabled).map((memory) => ({
      summary: memory.summary,
      reason: memory.reason,
    })),
  }
}

function personality() {
  const preferences = useSystemStore.getState().preferences
  return {
    tone: preferences.tone,
    humor: preferences.humor,
    warmth: preferences.warmth,
    candor: preferences.candor,
  }
}

function speak(reply: string) {
  const { voiceReplies } = useSystemStore.getState().preferences
  if (!voiceReplies || !('speechSynthesis' in globalThis)) return
  globalThis.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(reply)
  const voices = globalThis.speechSynthesis.getVoices()
  utterance.voice = voices.find((voice) => voice.lang === 'en-GB') ?? voices.find((voice) => voice.lang.startsWith('en')) ?? null
  utterance.rate = 0.98
  utterance.pitch = 0.94
  globalThis.speechSynthesis.speak(utterance)
}

function finish(reply: string, source: AgentTurn['source'], model?: string): AgentTurn {
  useSystemStore.getState().setAssistant('success', reply)
  speak(reply)
  return { reply, source, model }
}

function operationRequest(input: string): boolean {
  return /\b(open|launch|start|play|find|search|clean|organize|sort|move|set|switch|change|undo|remember|dismiss|hide|explain|show)\b/i.test(input)
    || /\b(downloads?|workspace|theme|selected file|what changed)\b/i.test(input)
}

async function post(body: Record<string, unknown>, signal: AbortSignal): Promise<Response> {
  return fetch('/api/brixy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({ ...body, context: worldContext(), personality: personality() }),
  })
}

async function readStream(response: Response, onDelta?: (reply: string) => void): Promise<{ reply: string; model?: string }> {
  if (!response.ok || !response.body) throw new Error('NVIDIA unavailable')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let reply = ''
  let model: string | undefined

  const consume = (line: string) => {
    if (!line.trim()) return
    const event = JSON.parse(line) as { type?: string; text?: string; model?: string; message?: string }
    if (event.type === 'meta' && event.model) model = event.model
    if (event.type === 'delta' && event.text) {
      reply += event.text
      onDelta?.(reply)
    }
    if (event.type === 'error') throw new Error(event.message ?? 'NVIDIA stream failed')
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let newline = buffer.indexOf('\n')
    while (newline >= 0) {
      consume(buffer.slice(0, newline))
      buffer = buffer.slice(newline + 1)
      newline = buffer.indexOf('\n')
    }
  }
  consume(buffer)
  const clean = reply.trim()
  if (!clean) throw new Error('NVIDIA returned an empty reply')
  return { reply: clean, model }
}

function canonicalCommand(operation: Operation): string {
  const detail = operation.detail?.trim().slice(0, 120) ?? ''
  switch (operation.action) {
    case 'cleanup_downloads': return 'clean Downloads'
    case 'find_files': return `find ${detail || 'notes'}`
    case 'open_workspace': return `open ${detail || 'Late Shift'} workspace`
    case 'open_app': {
      const app = ['explorer', 'notes', 'music', 'terminal', 'settings', 'browser', 'workspaces']
        .find((candidate) => candidate === detail.toLowerCase())
      return `open ${app ?? 'explorer'}`
    }
    case 'set_theme': return `${detail.toLowerCase() === 'light' ? 'light' : 'dark'} theme`
    case 'open_music': return 'open music'
    case 'move_selection': return `move selection to ${detail || 'Documents'}`
    case 'explain_selection': return 'explain selected file'
    case 'summarize_activity': return 'what changed'
    case 'remember': return `remember that ${detail}`
    case 'undo': return 'undo'
    case 'dismiss': return 'dismiss'
  }
}

function executeOperation(operation: Operation): OperationResult {
  const handled = handleAssistantCommand(canonicalCommand(operation))
  return {
    action: operation.action,
    detail: operation.detail,
    ok: handled.ok,
    message: handled.ok ? handled.value.message : handled.error.message,
  }
}

export async function askBrixy(
  input: string,
  history: ConversationTurn[],
  onDelta?: (reply: string) => void,
): Promise<AgentTurn> {
  const system = useSystemStore.getState()
  system.setAssistant('thinking', 'I am looking at the whole situation.')
  const controller = new AbortController()
  const timeout = globalThis.setTimeout(() => controller.abort(), 45_000)

  try {
    if (operationRequest(input)) {
      const local = handleAssistantCommand(input)
      if (local.ok) return finish(local.value.message, 'local')
      if (local.error.code !== 'UNSUPPORTED_COMMAND') {
        system.setAssistant('failure', local.error.message)
        return { reply: local.error.message, source: 'local' }
      }
      system.setAssistant('thinking', 'I am mapping that request to safe Fogdeck actions.')
    }

    if (!operationRequest(input)) {
      const streamed = await readStream(await post({ mode: 'conversation', input, history }, controller.signal), (partial) => {
        system.setAssistant('working', partial)
        onDelta?.(partial)
      })
      return finish(streamed.reply, 'nvidia', streamed.model)
    }

    const planResponse = await post({ mode: 'operation', input, history }, controller.signal)
    if (!planResponse.ok) throw new Error('NVIDIA unavailable')
    const rawPlan: unknown = await planResponse.json()
    const direct = directReplySchema.safeParse(rawPlan)
    if (direct.success) return finish(direct.data.reply, 'nvidia', direct.data.model)
    const plan = planSchema.parse(rawPlan)
    system.setAssistant('working', plan.tools.length > 1 ? `Working through ${plan.tools.length} steps.` : 'I have the move. Executing it safely.')
    const results: OperationResult[] = plan.tools.map(executeOperation)
    system.setAssistant('thinking', 'Checking what actually happened.')
    const reflected = await readStream(await post({
      mode: 'reflect',
      input,
      history,
      results,
    }, controller.signal), (partial) => {
      system.setAssistant('working', partial)
      onDelta?.(partial)
    })
    return finish(reflected.reply, 'nvidia', reflected.model ?? plan.model)
  } catch {
    const local = handleAssistantCommand(input)
    if (local.ok) return finish(local.value.message, 'local')
    const reply = 'I understand the intent, but I cannot map it to a safe local move yet. Try naming the file, app, theme, workspace, or cleanup you mean.'
    useSystemStore.getState().setAssistant('failure', reply)
    return { reply, source: 'local' }
  } finally {
    globalThis.clearTimeout(timeout)
  }
}

export async function observeBrixy(eventType: string, onDelta?: (reply: string) => void): Promise<AgentTurn | undefined> {
  const controller = new AbortController()
  const timeout = globalThis.setTimeout(() => controller.abort(), 18_000)
  try {
    const streamed = await readStream(await post({ mode: 'observe', eventType }, controller.signal), onDelta)
    useSystemStore.getState().setAssistant('observing', streamed.reply)
    return { reply: streamed.reply, source: 'nvidia', model: streamed.model }
  } catch {
    return undefined
  } finally {
    globalThis.clearTimeout(timeout)
  }
}

export async function planGuide(guideId: GuideId): Promise<GuidePlan> {
  const controller = new AbortController()
  const timeout = globalThis.setTimeout(() => controller.abort(), 6_000)
  try {
    const status = await getAgentStatus()
    if (!status.configured) return localGuidePlan(guideId)
    const response = await post({
      mode: 'guide',
      guideId,
      availableTargets: GUIDE_TARGETS_BY_ID[guideId],
      completedDiscoveries: useSystemStore.getState().discoveries,
    }, controller.signal)
    if (!response.ok) throw new Error('Guide planner unavailable')
    const planned = guidePlanSchema.parse(await response.json())
    if (planned.guideId !== guideId) throw new Error('Guide mismatch')
    const allowed = new Set(GUIDE_TARGETS_BY_ID[guideId])
    const steps = planned.steps.filter((step) => allowed.has(step.targetId))
    if (!steps.length || steps.length !== planned.steps.length) throw new Error('Guide has unavailable steps')
    return {
      kind: 'guide',
      guideId,
      steps,
      source: 'nvidia',
      model: planned.model,
    }
  } catch {
    return localGuidePlan(guideId)
  } finally {
    globalThis.clearTimeout(timeout)
  }
}

let agentStatusPromise: Promise<{ configured: boolean; model: string }> | undefined

export async function getAgentStatus(): Promise<{ configured: boolean; model: string }> {
  agentStatusPromise ??= (async () => {
    try {
      const response = await fetch('/api/brixy', {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(2_500),
      })
      if (!response.ok) throw new Error('Unavailable')
      return z.object({ configured: z.boolean(), model: z.string() }).parse(await response.json())
    } catch {
      return { configured: false, model: 'local rules' }
    }
  })()
  return agentStatusPromise
}
