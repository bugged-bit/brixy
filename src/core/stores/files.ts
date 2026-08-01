import { create } from 'zustand'
import { IDS, createSeedNodes } from '../seed'
import type { NodeId, VfsNode } from '../types'

interface FilesState {
  nodes: Record<NodeId, VfsNode>
  currentFolderId: NodeId
  selectedIds: NodeId[]
  recentIds: NodeId[]
  error?: string
  replaceNodes: (nodes: Record<NodeId, VfsNode>) => void
  viewFolder: (nodeId: NodeId) => void
  select: (ids: NodeId[]) => void
  touchRecent: (nodeId: NodeId) => void
  setError: (error?: string) => void
  reset: (nodes?: Record<NodeId, VfsNode>) => void
}

export const useFilesStore = create<FilesState>((set) => ({
  nodes: createSeedNodes(),
  currentFolderId: IDS.root,
  selectedIds: [],
  recentIds: [],
  replaceNodes: (nodes) => set({ nodes }),
  viewFolder: (currentFolderId) => set({ currentFolderId, selectedIds: [] }),
  select: (selectedIds) => set({ selectedIds }),
  touchRecent: (nodeId) => set((state) => ({
    recentIds: [nodeId, ...state.recentIds.filter((id) => id !== nodeId)].slice(0, 12),
  })),
  setError: (error) => set({ error }),
  reset: (nodes = createSeedNodes()) => set({
    nodes,
    currentFolderId: IDS.root,
    selectedIds: [],
    recentIds: [],
    error: undefined,
  }),
}))

