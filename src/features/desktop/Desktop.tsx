import {
  FileText,
  Folder,
  MusicNotes,
  Trash,
} from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { dispatchWorldAction, openApp, viewFolder } from '../../core/runtime'
import { IDS } from '../../core/seed'
import { useFilesStore } from '../../core/stores/files'
import type { NodeId } from '../../core/types'

const DESKTOP_ITEMS: Array<{ id: NodeId; label: string; icon: typeof Folder }> = [
  { id: IDS.downloads, label: 'Downloads', icon: Folder },
  { id: IDS.documents, label: 'Documents', icon: FileText },
  { id: IDS.music, label: 'Music', icon: MusicNotes },
  { id: IDS.trash, label: 'Trash', icon: Trash },
]

export function Desktop() {
  const [context, setContext] = useState<{ x: number; y: number }>()
  const nodes = useFilesStore((state) => state.nodes)
  const selectedIds = useFilesStore((state) => state.selectedIds)
  const select = useFilesStore((state) => state.select)
  const items = useMemo(() => DESKTOP_ITEMS.filter((item) => nodes[item.id]), [nodes])

  const openFolder = (id: NodeId) => {
    viewFolder(id)
    openApp('explorer', { nodeId: id })
  }

  return (
    <main
      className="desktop"
      aria-label="Fogdeck desktop"
      onClick={() => {
        select([])
        setContext(undefined)
      }}
      onContextMenu={(event) => {
        event.preventDefault()
        setContext({ x: event.clientX, y: event.clientY })
      }}
    >
      <div className="desktop-icons" aria-label="Desktop files">
        {items.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            data-brixy-target={id === IDS.downloads ? 'desktop.downloads' : undefined}
            className={`desktop-icon${selectedIds.includes(id) ? ' selected' : ''}`}
            key={id}
            onClick={(event) => {
              event.stopPropagation()
              select([id])
            }}
            onDoubleClick={(event) => {
              event.stopPropagation()
              openFolder(id)
            }}
          >
            <span className="desktop-icon-plate"><Icon size={31} weight="duotone" /></span>
            <span>{label}</span>
          </button>
        ))}
      </div>
      {context && (
        <div
          className="context-menu"
          style={{ left: context.x, top: context.y }}
          role="menu"
          onClick={(event) => event.stopPropagation()}
        >
          <span className="menu-label">DESKTOP</span>
          <button type="button" role="menuitem" onClick={() => openApp('explorer')}>Open Explorer</button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              dispatchWorldAction({ type: 'folder.create', parentId: IDS.desktop, name: 'New folder' })
              setContext(undefined)
            }}
          >
            New folder
          </button>
          <button type="button" role="menuitem" onClick={() => openApp('settings')}>Desktop settings</button>
        </div>
      )}
    </main>
  )
}
