import { create } from 'zustand'
import { makeId } from '../ids'
import type { AppId, WindowRecord } from '../types'

const APP_BOUNDS: Record<AppId, Pick<WindowRecord, 'width' | 'height' | 'title'>> = {
  explorer: { title: 'File Explorer', width: 880, height: 620 },
  notes: { title: 'Notes', width: 700, height: 590 },
  music: { title: 'Music', width: 680, height: 500 },
  terminal: { title: 'Terminal', width: 760, height: 500 },
  settings: { title: 'Settings', width: 820, height: 610 },
  browser: { title: 'Internal Network', width: 820, height: 570 },
  workspaces: { title: 'Workspaces', width: 720, height: 540 },
}

const APP_MINIMUMS: Record<AppId, Pick<WindowRecord, 'width' | 'height'>> = {
  explorer: { width: 700, height: 480 },
  notes: { width: 560, height: 440 },
  music: { width: 620, height: 450 },
  terminal: { width: 560, height: 380 },
  settings: { width: 640, height: 460 },
  browser: { width: 640, height: 440 },
  workspaces: { width: 560, height: 420 },
}

function fitWindow(record: WindowRecord): WindowRecord {
  const maxWidth = Math.max(340, (globalThis.innerWidth || 1280) - 24)
  const maxHeight = Math.max(240, (globalThis.innerHeight || 800) - 104)
  const minimum = APP_MINIMUMS[record.appId]
  const width = Math.min(maxWidth, Math.max(Math.min(minimum.width, maxWidth), record.width))
  const height = Math.min(maxHeight, Math.max(Math.min(minimum.height, maxHeight), record.height))
  return {
    ...record,
    width,
    height,
    x: Math.min(Math.max(8, record.x), Math.max(8, (globalThis.innerWidth || 1280) - width - 8)),
    y: Math.min(Math.max(8, record.y), Math.max(8, (globalThis.innerHeight || 800) - height - 90)),
  }
}

interface WindowsState {
  windows: WindowRecord[]
  activeWindowId?: string
  open: (appId: AppId, context?: WindowRecord['context']) => WindowRecord
  close: (windowId: string) => void
  focus: (windowId: string) => void
  move: (windowId: string, x: number, y: number) => void
  resize: (windowId: string, width: number, height: number) => void
  minimize: (windowId: string) => void
  toggleMaximize: (windowId: string) => void
  replace: (windows: WindowRecord[]) => void
  reset: () => void
}

export const useWindowsStore = create<WindowsState>((set, get) => ({
  windows: [],
  open: (appId, context) => {
    const existing = get().windows.find((window) =>
      window.appId === appId
      && (!context?.nodeId || window.context?.nodeId === context.nodeId),
    )
    if (existing) {
      get().focus(existing.id)
      set((state) => ({
        windows: state.windows.map((window) =>
          window.id === existing.id ? { ...window, minimized: false } : window,
        ),
      }))
      return existing
    }
    const count = get().windows.length
    const defaults = APP_BOUNDS[appId]
    const record = fitWindow({
      id: makeId('window'),
      appId,
      title: defaults.title,
      x: 56 + (count % 7) * 28,
      y: 52 + (count % 6) * 26,
      width: defaults.width,
      height: defaults.height,
      zIndex: Math.max(10, ...get().windows.map((window) => window.zIndex + 1)),
      minimized: false,
      maximized: false,
      context,
    })
    set((state) => ({ windows: [...state.windows, record], activeWindowId: record.id }))
    return record
  },
  close: (windowId) => set((state) => ({
    windows: state.windows.filter((window) => window.id !== windowId),
    activeWindowId: state.activeWindowId === windowId ? undefined : state.activeWindowId,
  })),
  focus: (windowId) => set((state) => {
    const top = Math.max(10, ...state.windows.map((window) => window.zIndex))
    return {
      activeWindowId: windowId,
      windows: state.windows.map((window) =>
        window.id === windowId ? { ...window, zIndex: top + 1, minimized: false } : window,
      ),
    }
  }),
  move: (windowId, x, y) => set((state) => ({
    windows: state.windows.map((window) => window.id === windowId
      ? fitWindow({ ...window, x, y, maximized: false })
      : window),
  })),
  resize: (windowId, width, height) => set((state) => ({
    windows: state.windows.map((window) =>
      window.id === windowId
        ? fitWindow({ ...window, width, height, maximized: false })
        : window,
    ),
  })),
  minimize: (windowId) => set((state) => ({
    windows: state.windows.map((window) =>
      window.id === windowId ? { ...window, minimized: true } : window,
    ),
    activeWindowId: state.activeWindowId === windowId ? undefined : state.activeWindowId,
  })),
  toggleMaximize: (windowId) => set((state) => ({
    windows: state.windows.map((record) => {
      if (record.id !== windowId) return record
      if (record.maximized && record.previousBounds) {
        return { ...record, ...record.previousBounds, maximized: false, previousBounds: undefined }
      }
      return {
        ...record,
        maximized: true,
        previousBounds: {
          x: record.x,
          y: record.y,
          width: record.width,
          height: record.height,
        },
        x: 8,
        y: 8,
        width: globalThis.innerWidth ? globalThis.innerWidth - 16 : 1264,
        height: globalThis.innerHeight ? globalThis.innerHeight - 90 : 760,
      }
    }),
  })),
  replace: (windows) => set({
    windows: windows.map(fitWindow),
    activeWindowId: windows.at(-1)?.id,
  }),
  reset: () => set({ windows: [], activeWindowId: undefined }),
}))
