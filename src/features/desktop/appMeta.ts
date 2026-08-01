import {
  Browser,
  FolderOpen,
  Gear,
  MusicNotes,
  NotePencil,
  SquaresFour,
  TerminalWindow,
  type Icon,
} from '@phosphor-icons/react'
import type { AppId } from '../../core/types'

export const APP_META: Record<AppId, { label: string; description: string; icon: Icon }> = {
  explorer: { label: 'Explorer', description: 'Browse the shared world', icon: FolderOpen },
  notes: { label: 'Notes', description: 'Edit real text files', icon: NotePencil },
  music: { label: 'Music', description: 'Play the local queue', icon: MusicNotes },
  terminal: { label: 'Terminal', description: 'Command the same world', icon: TerminalWindow },
  browser: { label: 'Internal Browser', description: 'Visit finite local pages', icon: Browser },
  workspaces: { label: 'Workspaces', description: 'Save and launch layouts', icon: SquaresFour },
  settings: { label: 'Settings', description: 'Control Fogdeck and BRIXY', icon: Gear },
}

export const APP_ORDER = Object.keys(APP_META) as AppId[]
