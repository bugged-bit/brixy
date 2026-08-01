import type { WindowRecord } from '../core/types'
import { BrowserApp } from './BrowserApp'
import { ExplorerApp } from './ExplorerApp'
import { MusicApp } from './MusicApp'
import { NotesApp } from './NotesApp'
import { SettingsApp } from './SettingsApp'
import { TerminalApp } from './TerminalApp'
import { WorkspacesApp } from './WorkspacesApp'

export function AppContent({ window }: { window: WindowRecord }) {
  switch (window.appId) {
    case 'explorer': return <ExplorerApp window={window} />
    case 'notes': return <NotesApp window={window} />
    case 'music': return <MusicApp />
    case 'terminal': return <TerminalApp />
    case 'settings': return <SettingsApp />
    case 'browser': return <BrowserApp initialUrl={window.context?.url} />
    case 'workspaces': return <WorkspacesApp />
  }
}
