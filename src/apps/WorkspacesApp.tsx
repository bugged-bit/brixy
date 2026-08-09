import {
  ArrowSquareOut,
  Check,
  FloppyDisk,
  GridFour,
  PencilSimple,
  Trash,
  WindowsLogo,
  X,
} from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { dispatchWorldAction, saveCurrentWorkspace } from '../core/runtime'
import { useSystemStore } from '../core/stores/system'

export function WorkspacesApp() {
  const workspaces = useSystemStore((state) => state.workspaces)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState<string>()
  const [editName, setEditName] = useState('')
  const [deleteId, setDeleteId] = useState<string>()

  const save = (event: FormEvent) => {
    event.preventDefault()
    saveCurrentWorkspace(name)
    setName('')
    setSaving(false)
  }

  return (
    <div className="app workspaces-app">
      <header className="app-heading">
        <div><p className="eyebrow">WINDOW LAYOUTS / LOCAL</p><h1>Workspaces</h1><p>Save what is open, then restore the arrangement in one move.</p></div>
        <button type="button" className="button primary" onClick={() => setSaving(true)}><FloppyDisk />Save current</button>
      </header>
      {saving && (
        <form className="workspace-save" onSubmit={save}>
          <label>Workspace name<input name="workspace-name" autoComplete="off" autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Evening desk…" /></label>
          <button type="button" className="button secondary" onClick={() => setSaving(false)}>Cancel</button>
          <button type="submit" className="button primary">Save layout</button>
        </form>
      )}
      <div className="workspace-grid">
        {workspaces.map((workspace) => (
          <article key={workspace.id}>
            <header><span className="workspace-glyph"><GridFour weight="duotone" /></span><span className="workspace-count">{workspace.windows.length} WINDOWS</span></header>
            {editingId === workspace.id ? (
              <form className="workspace-rename" onSubmit={(event) => {
                event.preventDefault()
                const renamed = dispatchWorldAction({ type: 'workspace.rename', workspaceId: workspace.id, name: editName })
                if (renamed.ok) setEditingId(undefined)
              }}>
                <label className="sr-only" htmlFor={`workspace-${workspace.id}`}>Rename {workspace.name}</label>
                <input id={`workspace-${workspace.id}`} name="workspace-rename" autoComplete="off" autoFocus value={editName} maxLength={80} onChange={(event) => setEditName(event.target.value)} />
                <button type="submit" className="icon-button" aria-label={`Save ${workspace.name} name`}><Check /></button>
                <button type="button" className="icon-button" aria-label="Cancel rename" onClick={() => setEditingId(undefined)}><X /></button>
              </form>
            ) : <h2>{workspace.name}</h2>}
            <p>{workspace.windows.map((item) => item.title).join(' · ')}</p>
            <div className="workspace-preview" aria-hidden="true">
              {workspace.windows.slice(0, 5).map((window, index) => (
                <span key={`${window.appId}-${index}`} style={{
                  left: `${Math.min(72, window.x / 18)}%`,
                  top: `${Math.min(62, window.y / 12)}%`,
                  width: `${Math.max(22, Math.min(58, window.width / 13))}%`,
                  height: `${Math.max(22, Math.min(60, window.height / 10))}%`,
                }}><WindowsLogo /></span>
              ))}
            </div>
            <footer>
              <button
                type="button"
                className="text-action"
                data-brixy-target={workspace.id === 'workspace-late-shift' ? 'workspaces.launch' : undefined}
                onClick={() => dispatchWorldAction({ type: 'workspace.launch', workspaceId: workspace.id })}
              ><ArrowSquareOut />Launch</button>
              {deleteId === workspace.id ? (
                <span className="workspace-delete-confirm">
                  <strong>Delete?</strong>
                  <button type="button" className="icon-button" aria-label="Cancel delete" onClick={() => setDeleteId(undefined)}><X /></button>
                  <button type="button" className="icon-button danger" aria-label={`Confirm delete ${workspace.name}`} onClick={() => {
                    dispatchWorldAction({ type: 'workspace.delete', workspaceId: workspace.id })
                    setDeleteId(undefined)
                  }}><Check /></button>
                </span>
              ) : (
                <>
                  <button type="button" className="icon-button" aria-label={`Rename ${workspace.name}`} onClick={() => {
                    setEditingId(workspace.id)
                    setEditName(workspace.name)
                  }}><PencilSimple /></button>
                  <button type="button" className="icon-button danger" aria-label={`Delete ${workspace.name}`} onClick={() => setDeleteId(workspace.id)}><Trash /></button>
                </>
              )}
            </footer>
          </article>
        ))}
      </div>
      <footer className="app-statusbar"><span>{workspaces.length} saved workspace{workspaces.length === 1 ? '' : 's'}</span><span>Layouts store windows, not file copies</span></footer>
    </div>
  )
}
