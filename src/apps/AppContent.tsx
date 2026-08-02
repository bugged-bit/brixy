import { lazy, Suspense } from 'react'
import type { AppId, WindowRecord } from '../core/types'

const BrowserApp = lazy(() => import('./BrowserApp').then((module) => ({ default: module.BrowserApp })))
const ExplorerApp = lazy(() => import('./ExplorerApp').then((module) => ({ default: module.ExplorerApp })))
const MusicApp = lazy(() => import('./MusicApp').then((module) => ({ default: module.MusicApp })))
const NotesApp = lazy(() => import('./NotesApp').then((module) => ({ default: module.NotesApp })))
const SettingsApp = lazy(() => import('./SettingsApp').then((module) => ({ default: module.SettingsApp })))
const TerminalApp = lazy(() => import('./TerminalApp').then((module) => ({ default: module.TerminalApp })))
const WorkspacesApp = lazy(() => import('./WorkspacesApp').then((module) => ({ default: module.WorkspacesApp })))

function AppLoading({ appId }: { appId: AppId }) {
  return (
    <div className="app-loading" role="status" aria-label={`Opening ${appId}`}>
      <span className="app-loading-rail" />
      <span className="app-loading-sheet"><i /><i /><i /></span>
    </div>
  )
}

export function AppContent({ window }: { window: WindowRecord }) {
  return (
    <Suspense fallback={<AppLoading appId={window.appId} />}>
      {window.appId === 'explorer' && <ExplorerApp window={window} />}
      {window.appId === 'notes' && <NotesApp window={window} />}
      {window.appId === 'music' && <MusicApp />}
      {window.appId === 'terminal' && <TerminalApp />}
      {window.appId === 'settings' && <SettingsApp />}
      {window.appId === 'browser' && <BrowserApp initialUrl={window.context?.url} />}
      {window.appId === 'workspaces' && <WorkspacesApp />}
    </Suspense>
  )
}
