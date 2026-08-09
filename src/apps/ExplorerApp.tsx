import {
  ArrowLeft,
  CaretRight,
  Copy,
  Eye,
  EyeSlash,
  File,
  FileAudio,
  FileImage,
  FileText,
  Folder,
  FolderPlus,
  House,
  MagnifyingGlass,
  PencilSimple,
  Sparkle,
  Trash,
  UploadSimple,
  X,
} from '@phosphor-icons/react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { childrenOf, getPath, searchNodes } from '../core/filesystem'
import { handleAssistantCommand } from '../core/assistant'
import { dispatchWorldAction, openApp, recordEvent, viewFolder } from '../core/runtime'
import { IDS } from '../core/seed'
import { useFilesStore } from '../core/stores/files'
import { useSystemStore } from '../core/stores/system'
import type { NodeId, VfsNode, WindowRecord } from '../core/types'

function NodeIcon({ node }: { node: VfsNode }) {
  if (node.kind === 'folder') return <Folder weight="duotone" />
  if (node.mimeType.startsWith('image/')) return <FileImage weight="duotone" />
  if (node.mimeType.startsWith('audio/')) return <FileAudio weight="duotone" />
  if (node.mimeType.startsWith('text/') || node.mimeType === 'application/pdf') return <FileText weight="duotone" />
  return <File weight="duotone" />
}

function crumbs(nodes: Record<NodeId, VfsNode>, id: NodeId): VfsNode[] {
  const result: VfsNode[] = []
  let cursor: VfsNode | undefined = nodes[id]
  while (cursor) {
    result.unshift(cursor)
    cursor = cursor.parentId ? nodes[cursor.parentId] : undefined
  }
  return result
}

export function ExplorerApp({ window }: { window: WindowRecord }) {
  const nodes = useFilesStore((state) => state.nodes)
  const currentFolderId = useFilesStore((state) => state.currentFolderId)
  const selectedIds = useFilesStore((state) => state.selectedIds)
  const error = useFilesStore((state) => state.error)
  const select = useFilesStore((state) => state.select)
  const touchRecent = useFilesStore((state) => state.touchRecent)
  const preferences = useSystemStore((state) => state.preferences)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<'name' | 'date' | 'size'>('name')
  const [editId, setEditId] = useState<NodeId>()
  const [editName, setEditName] = useState('')
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [moveOpen, setMoveOpen] = useState(false)
  const [moveTarget, setMoveTarget] = useState<NodeId>(IDS.documents)

  useEffect(() => {
    if (window.context?.nodeId && nodes[window.context.nodeId]?.kind === 'folder') viewFolder(window.context.nodeId)
  }, [nodes, window.context?.nodeId])

  const current = nodes[currentFolderId] ?? nodes[IDS.root]
  const items = useMemo(() => {
    const base = query
      ? searchNodes(nodes, query, preferences.showHidden)
      : childrenOf(nodes, currentFolderId, preferences.showHidden, currentFolderId === IDS.trash)
    return [...base].sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1
      if (sort === 'date') return b.modifiedAt.localeCompare(a.modifiedAt)
      if (sort === 'size') return (b.kind === 'file' ? b.size : 0) - (a.kind === 'file' ? a.size : 0)
      return a.name.localeCompare(b.name, undefined, { numeric: true })
    })
  }, [currentFolderId, nodes, preferences.showHidden, query, sort])

  const openNode = (node: VfsNode) => {
    if (node.kind === 'folder') {
      viewFolder(node.id)
      setQuery('')
      return
    }
    select([node.id])
    touchRecent(node.id)
    recordEvent({ type: 'file.opened', nodeId: node.id })
    if (node.mimeType.startsWith('audio/')) openApp('music', { nodeId: node.id })
    else if (node.mimeType === 'text/uri-list') openApp('browser', { url: node.content })
    else openApp('notes', { nodeId: node.id })
  }

  const createFolder = (event: FormEvent) => {
    event.preventDefault()
    const result = dispatchWorldAction({ type: 'folder.create', parentId: currentFolderId, name: newName })
    if (result.ok) {
      setCreating(false)
      setNewName('')
    }
  }

  const rename = (event: FormEvent) => {
    event.preventDefault()
    if (!editId) return
    const result = dispatchWorldAction({ type: 'node.rename', nodeId: editId, name: editName })
    if (result.ok) setEditId(undefined)
  }

  const goBack = () => {
    if (current?.parentId) viewFolder(current.parentId)
  }

  const chosen = nodes[selectedIds[0]]
  const folders = Object.values(nodes).filter((node) => node.kind === 'folder' && !node.deletedAt)

  return (
    <div className="app explorer-app">
      <div className="explorer-toolbar">
        <button className="icon-button" type="button" aria-label="Back" disabled={!current?.parentId} onClick={goBack}><ArrowLeft /></button>
        <button className="icon-button" type="button" aria-label="World root" onClick={() => viewFolder(IDS.root)}><House /></button>
        <nav className="breadcrumbs" aria-label="Current folder">
          {crumbs(nodes, currentFolderId).map((part, index) => (
            <span key={part.id}>
              {index > 0 && <CaretRight />}
              <button type="button" onClick={() => viewFolder(part.id)}>{part.name}</button>
            </span>
          ))}
        </nav>
        <label className="search-box">
          <MagnifyingGlass />
          <span className="sr-only">Search files</span>
          <input
            value={query}
            name="world-search"
            autoComplete="off"
            placeholder="Search this world…"
            onChange={(event) => {
              setQuery(event.target.value)
              if (event.target.value.trim()) recordEvent({ type: 'search.performed', query: event.target.value })
            }}
          />
          {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X /></button>}
        </label>
      </div>
      <div className="explorer-actions">
        {currentFolderId === IDS.downloads && (
          <button
            type="button"
            className="assistant-action"
            data-brixy-target="explorer.ask-brixy"
            onClick={() => handleAssistantCommand('clean Downloads')}
          ><Sparkle weight="duotone" />Ask BRIXY to tidy</button>
        )}
        <button type="button" onClick={() => setCreating(true)}><FolderPlus />New folder</button>
        <button
          type="button"
          disabled={!chosen}
          onClick={() => {
            if (!chosen) return
            setEditId(chosen.id)
            setEditName(chosen.name)
          }}
        ><PencilSimple />Rename</button>
        <button type="button" disabled={!chosen} onClick={() => chosen && dispatchWorldAction({ type: 'node.duplicate', nodeId: chosen.id })}><Copy />Duplicate</button>
        <button type="button" disabled={!chosen} onClick={() => setMoveOpen(true)}><UploadSimple />Move</button>
        <button
          type="button"
          disabled={!chosen}
          onClick={() => {
            if (!chosen) return
            if (chosen.deletedAt) dispatchWorldAction({ type: 'node.restore', nodeId: chosen.id })
            else dispatchWorldAction({ type: 'node.delete', nodeId: chosen.id })
          }}
        ><Trash />{chosen?.deletedAt ? 'Restore' : 'Trash'}</button>
        <span className="action-spacer" />
        <button
          type="button"
          aria-pressed={preferences.showHidden}
          onClick={() => dispatchWorldAction({ type: 'preferences.patch', patch: { showHidden: !preferences.showHidden } })}
        >
          {preferences.showHidden ? <Eye /> : <EyeSlash />}{preferences.showHidden ? 'Hidden shown' : 'Show hidden'}
        </button>
        <label className="sort-control">Sort
          <select name="file-sort" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
            <option value="name">Name</option><option value="date">Modified</option><option value="size">Size</option>
          </select>
        </label>
      </div>
      <div className="explorer-layout">
        <aside className="folder-tree" aria-label="Places">
          <p className="eyebrow">PLACES</p>
          {[
            [IDS.root, 'World'],
            [IDS.desktop, 'Desktop'],
            [IDS.downloads, 'Downloads'],
            [IDS.documents, 'Documents'],
            [IDS.music, 'Music'],
            [IDS.pictures, 'Pictures'],
            [IDS.trash, 'Trash'],
          ].map(([id, label]) => (
            <button key={id} type="button" className={currentFolderId === id ? 'active' : ''} onClick={() => viewFolder(id)}>
              <Folder weight={currentFolderId === id ? 'fill' : 'regular'} />{label}
            </button>
          ))}
          {preferences.showHidden && (
            <>
              <p className="eyebrow">SYSTEM</p>
              <button type="button" onClick={() => viewFolder(IDS.system)}><Folder />.system</button>
              <button type="button" onClick={() => viewFolder(IDS.lostFound)}><Folder />.lost+found</button>
            </>
          )}
        </aside>
        <section className="file-view" aria-label={`${current?.name ?? 'Folder'} contents`}>
          <div className="file-header"><span>Name</span><span>Kind</span><span>Modified</span><span>Size</span></div>
          {creating && (
            <form className="file-row editing" onSubmit={createFolder}>
              <Folder />
              <input name="folder-name" autoComplete="off" autoFocus value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Folder name…" />
              <span>Folder</span><span>Now</span><span>—</span>
            </form>
          )}
          {items.map((node) => (
            <div
              className={`file-row${selectedIds.includes(node.id) ? ' selected' : ''}${node.hidden ? ' hidden-item' : ''}`}
              key={node.id}
              role="button"
              tabIndex={0}
              draggable
              onDragStart={(event) => event.dataTransfer.setData('text/brixy-node', node.id)}
              onDragOver={(event) => {
                if (node.kind === 'folder') event.preventDefault()
              }}
              onDrop={(event) => {
                event.preventDefault()
                const sourceId = event.dataTransfer.getData('text/brixy-node')
                if (sourceId && node.kind === 'folder') dispatchWorldAction({ type: 'node.move', nodeId: sourceId, targetFolderId: node.id })
              }}
              onClick={() => select([node.id])}
              onDoubleClick={() => openNode(node)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') openNode(node)
                if (event.key === 'F2') {
                  setEditId(node.id)
                  setEditName(node.name)
                }
              }}
            >
              <NodeIcon node={node} />
              {editId === node.id ? (
                <form onSubmit={rename}>
                  <input name="item-rename" autoComplete="off" aria-label={`Rename ${node.name}`} autoFocus value={editName} onChange={(event) => setEditName(event.target.value)} onBlur={() => setEditId(undefined)} />
                </form>
              ) : <strong>{node.name}</strong>}
              <span>{node.kind === 'folder' ? 'Folder' : node.mimeType.split('/').at(-1)?.toUpperCase()}</span>
              <time>{new Date(node.modifiedAt).toLocaleDateString([], { month: 'short', day: '2-digit' })}</time>
              <span>{node.kind === 'file' ? `${Math.max(1, Math.ceil(node.size / 1024))} KB` : '—'}</span>
            </div>
          ))}
          {!items.length && <div className="empty-state"><Folder size={36} /><strong>{query ? 'No matches' : 'This folder is empty'}</strong><span>{getPath(nodes, currentFolderId)}</span></div>}
        </section>
      </div>
      <footer className="app-statusbar">
        <span>{items.length} item{items.length === 1 ? '' : 's'}</span>
        <span>{selectedIds.length ? `${selectedIds.length} selected` : getPath(nodes, currentFolderId)}</span>
        {error && <span className="status-error">{error}</span>}
      </footer>
      {moveOpen && chosen && (
        <div className="inline-dialog" role="dialog" aria-modal="true" aria-label={`Move ${chosen.name}`}>
          <strong>Move “{chosen.name}”</strong>
          <label>Destination
            <select name="move-destination" value={moveTarget} onChange={(event) => setMoveTarget(event.target.value)}>
              {folders.map((folder) => <option key={folder.id} value={folder.id}>{getPath(nodes, folder.id) || '/'}</option>)}
            </select>
          </label>
          <div>
            <button type="button" className="button secondary" onClick={() => setMoveOpen(false)}>Cancel</button>
            <button
              type="button"
              className="button primary"
              onClick={() => {
                const moved = dispatchWorldAction({ type: 'node.move', nodeId: chosen.id, targetFolderId: moveTarget })
                if (moved.ok) setMoveOpen(false)
              }}
            >Move</button>
          </div>
        </div>
      )}
    </div>
  )
}
