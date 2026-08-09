import {
  FilePlus,
  FloppyDisk,
  MagnifyingGlass,
  NotePencil,
  PencilSimple,
} from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { dispatchWorldAction } from '../core/runtime'
import { IDS } from '../core/seed'
import { useFilesStore } from '../core/stores/files'
import type { FileNode, WindowRecord } from '../core/types'

export function NotesApp({ window }: { window: WindowRecord }) {
  const nodes = useFilesStore((state) => state.nodes)
  const [query, setQuery] = useState('')
  const available = useMemo(() => Object.values(nodes)
    .filter((node): node is FileNode =>
      node.kind === 'file'
      && node.mimeType === 'text/plain'
      && !node.deletedAt
      && !node.hidden,
    )
    .filter((node) => node.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt)), [nodes, query])
  const [fileId, setFileId] = useState(() => {
    const requested = window.context?.nodeId
    return requested && nodes[requested]?.kind === 'file' ? requested : available[0]?.id
  })
  const file = nodes[fileId ?? '']
  const editable = file?.kind === 'file' ? file : undefined
  const [content, setContent] = useState(editable?.content ?? '')
  const [dirty, setDirty] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(editable?.name ?? '')
  const pendingEdit = useRef<{ nodeId: string; content: string } | undefined>(undefined)

  const flushPendingEdit = () => {
    const pending = pendingEdit.current
    if (!pending) return
    dispatchWorldAction({ type: 'file.update', nodeId: pending.nodeId, content: pending.content })
    pendingEdit.current = undefined
    setDirty(false)
  }

  const selectFile = (nextId: string) => {
    flushPendingEdit()
    setFileId(nextId)
  }

  useEffect(() => {
    if (!editable) return
    setContent(editable.content)
    setName(editable.name)
    setDirty(false)
  }, [editable, fileId])

  useEffect(() => {
    if (!dirty || !editable) return
    const pending = pendingEdit.current
    if (!pending) return
    const timer = globalThis.setTimeout(() => {
      dispatchWorldAction({ type: 'file.update', nodeId: pending.nodeId, content: pending.content })
      if (pendingEdit.current === pending) {
        pendingEdit.current = undefined
        setDirty(false)
      }
    }, 620)
    return () => globalThis.clearTimeout(timer)
  }, [content, dirty, editable])

  useEffect(() => () => {
    const pending = pendingEdit.current
    if (pending) dispatchWorldAction({ type: 'file.update', nodeId: pending.nodeId, content: pending.content })
  }, [])

  const createNote = () => {
    flushPendingEdit()
    const result = dispatchWorldAction({
      type: 'file.create',
      parentId: IDS.notes,
      name: `untitled ${available.length + 1}.txt`,
      mimeType: 'text/plain',
    })
    if (result.ok && typeof result.value === 'object' && result.value && 'id' in result.value) {
      setFileId(String(result.value.id))
    }
  }

  const rename = (event: FormEvent) => {
    event.preventDefault()
    if (!editable) return
    const result = dispatchWorldAction({ type: 'node.rename', nodeId: editable.id, name })
    if (result.ok) setRenaming(false)
  }

  const save = () => {
    if (!editable) return
    dispatchWorldAction({ type: 'file.update', nodeId: editable.id, content })
    pendingEdit.current = undefined
    setDirty(false)
  }

  return (
    <div className="app notes-app">
      <aside className="notes-sidebar">
        <div className="notes-brand"><NotePencil weight="duotone" /><span><strong>NOTES</strong><small>{available.length} local files</small></span></div>
        <label className="search-box"><MagnifyingGlass /><span className="sr-only">Find a note</span><input name="note-search" autoComplete="off" placeholder="Find a note…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <button type="button" className="new-note" data-brixy-target="notes.new" onClick={createNote}><FilePlus />New note</button>
        <div className="notes-list">
          {available.map((note) => (
            <button type="button" className={note.id === editable?.id ? 'active' : ''} key={note.id} onClick={() => selectFile(note.id)}>
              <strong>{note.name.replace(/\.txt$/i, '')}</strong>
              <span>{note.content.split('\n')[0] || 'Empty note'}</span>
              <time>{new Date(note.modifiedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</time>
            </button>
          ))}
        </div>
      </aside>
      <section className="note-editor">
        {editable ? (
          <>
            <header>
              {renaming ? (
                <form onSubmit={rename}><input name="note-rename" autoComplete="off" aria-label={`Rename ${editable.name}`} autoFocus value={name} onChange={(event) => setName(event.target.value)} /></form>
              ) : (
                <button type="button" className="note-title" onClick={() => setRenaming(true)}>{editable.name}<PencilSimple /></button>
              )}
              <div>
                <span className={dirty ? 'save-state dirty' : 'save-state'}>{dirty ? 'UNSAVED' : 'SAVED LOCALLY'}</span>
                <button type="button" className="icon-button" aria-label="Save note" onClick={save}><FloppyDisk /></button>
              </div>
            </header>
            <textarea
              data-brixy-target="notes.editor"
              name="note-content"
              autoComplete="off"
              aria-label={`Edit ${editable.name}`}
              value={content}
              onChange={(event) => {
                const nextContent = event.target.value
                setContent(nextContent)
                setDirty(true)
                pendingEdit.current = { nodeId: editable.id, content: nextContent }
              }}
              spellCheck
            />
            <footer>
              <span>{content.trim() ? content.trim().split(/\s+/).length : 0} words</span>
              <span>{content.length} characters</span>
              <span>autosave on</span>
            </footer>
          </>
        ) : <div className="empty-state"><NotePencil size={38} /><strong>No note selected</strong><button type="button" onClick={createNote}>Create one</button></div>}
      </section>
    </div>
  )
}
