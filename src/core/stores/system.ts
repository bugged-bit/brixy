import { create } from 'zustand'
import { makeId } from '../ids'
import { defaultPreferences, seedWorkspaces } from '../seed'
import type {
  AssistantMemory,
  AssistantConversationTurn,
  AssistantProposal,
  AssistantState,
  FirstRunState,
  GuideSession,
  Notification,
  Preferences,
  Workspace,
  WorldEvent,
} from '../types'

interface SystemState {
  preferences: Preferences
  workspaces: Workspace[]
  notifications: Notification[]
  memories: AssistantMemory[]
  conversation: AssistantConversationTurn[]
  events: WorldEvent[]
  discoveries: string[]
  bootedBefore: boolean
  firstRun: FirstRunState
  guideSession?: GuideSession
  assistantVisible: boolean
  assistantState: AssistantState
  assistantMessage: string
  proposal?: AssistantProposal
  nowPlayingId?: string
  patchPreferences: (patch: Partial<Preferences>) => void
  addEvent: (event: WorldEvent) => void
  notify: (title: string, body: string, action?: Notification['action']) => void
  dismissNotification: (id: string) => void
  setAssistant: (state: AssistantState, message?: string) => void
  dismissAssistant: () => void
  showAssistant: () => void
  setProposal: (proposal?: AssistantProposal) => void
  setPlaying: (nodeId?: string) => void
  addWorkspace: (workspace: Workspace) => void
  renameWorkspace: (id: string, name: string) => void
  deleteWorkspace: (id: string) => void
  addMemory: (memory: AssistantMemory) => void
  toggleMemory: (id: string) => void
  deleteMemory: (id: string) => void
  setConversation: (conversation: AssistantConversationTurn[]) => void
  discover: (id: string) => void
  markBooted: () => void
  setFirstRun: (firstRun: FirstRunState) => void
  setGuideSession: (guideSession?: GuideSession) => void
  hydrate: (state: Partial<SystemState>) => void
  reset: () => void
}

export const useSystemStore = create<SystemState>((set) => ({
  preferences: structuredClone(defaultPreferences),
  workspaces: structuredClone(seedWorkspaces),
  notifications: [],
  memories: [],
  conversation: [],
  events: [],
  discoveries: [],
  bootedBefore: false,
  firstRun: { stage: 'new' },
  guideSession: undefined,
  assistantVisible: true,
  assistantState: 'idle',
  assistantMessage: 'I’m nearby. Point me at the fiddly bit.',
  patchPreferences: (patch) => set((state) => ({ preferences: { ...state.preferences, ...patch } })),
  addEvent: (event) => set((state) => ({ events: [...state.events.slice(-199), event] })),
  notify: (title, body, action) => set((state) => ({
    notifications: [
      ...state.notifications,
      { id: makeId('notice'), title, body, action, createdAt: new Date().toISOString(), read: false },
    ].slice(-30),
  })),
  dismissNotification: (id) => set((state) => ({
    notifications: state.notifications.filter((notification) => notification.id !== id),
  })),
  setAssistant: (assistantState, assistantMessage) => set((state) => ({
    assistantState,
    assistantMessage: assistantMessage ?? state.assistantMessage,
  })),
  dismissAssistant: () => set((state) => ({
    assistantVisible: false,
    proposal: undefined,
    firstRun: ['complete', 'skipped'].includes(state.firstRun.stage) ? state.firstRun : { stage: 'skipped' },
  })),
  showAssistant: () => set({ assistantVisible: true }),
  setProposal: (proposal) => set({ proposal }),
  setPlaying: (nowPlayingId) => set({ nowPlayingId }),
  addWorkspace: (workspace) => set((state) => ({ workspaces: [...state.workspaces, workspace] })),
  renameWorkspace: (id, name) => set((state) => ({
    workspaces: state.workspaces.map((workspace) => workspace.id === id ? { ...workspace, name } : workspace),
  })),
  deleteWorkspace: (id) => set((state) => ({ workspaces: state.workspaces.filter((workspace) => workspace.id !== id) })),
  addMemory: (memory) => set((state) => ({ memories: [...state.memories, memory] })),
  toggleMemory: (id) => set((state) => ({
    memories: state.memories.map((memory) => memory.id === id ? { ...memory, enabled: !memory.enabled } : memory),
  })),
  deleteMemory: (id) => set((state) => ({ memories: state.memories.filter((memory) => memory.id !== id) })),
  setConversation: (conversation) => set({ conversation: conversation.slice(-24) }),
  discover: (id) => set((state) => ({
    discoveries: state.discoveries.includes(id) ? state.discoveries : [...state.discoveries, id],
  })),
  markBooted: () => set({ bootedBefore: true }),
  setFirstRun: (firstRun) => set({ firstRun }),
  setGuideSession: (guideSession) => set({ guideSession }),
  hydrate: (state) => set(state),
  reset: () => set({
    preferences: structuredClone(defaultPreferences),
    workspaces: structuredClone(seedWorkspaces),
    notifications: [],
    memories: [],
    conversation: [],
    events: [],
    discoveries: [],
    bootedBefore: false,
    firstRun: { stage: 'new' },
    guideSession: undefined,
    assistantVisible: true,
    assistantState: 'idle',
    assistantMessage: 'I’m nearby. Point me at the fiddly bit.',
    proposal: undefined,
    nowPlayingId: undefined,
  }),
}))
