import {
  CornersOut,
  Minus,
  Square,
  X,
} from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { recordEvent, scheduleSave } from '../../core/runtime'
import { useSystemStore } from '../../core/stores/system'
import { useWindowsStore } from '../../core/stores/windows'
import type { WindowRecord } from '../../core/types'
import { AppContent } from '../../apps/AppContent'
import { APP_META } from '../desktop/appMeta'

type DragState = { startX: number; startY: number; originX: number; originY: number }
type ResizeState = { startX: number; startY: number; width: number; height: number }

function WindowFrame({ record }: { record: WindowRecord }) {
  const activeWindowId = useWindowsStore((state) => state.activeWindowId)
  const focus = useWindowsStore((state) => state.focus)
  const close = useWindowsStore((state) => state.close)
  const move = useWindowsStore((state) => state.move)
  const resize = useWindowsStore((state) => state.resize)
  const minimize = useWindowsStore((state) => state.minimize)
  const toggleMaximize = useWindowsStore((state) => state.toggleMaximize)
  const reducedMotion = useSystemStore((state) => state.preferences.reducedMotion)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [resizeOffset, setResizeOffset] = useState({ x: 0, y: 0 })
  const drag = useRef<DragState | undefined>(undefined)
  const sizing = useRef<ResizeState | undefined>(undefined)
  const meta = APP_META[record.appId]
  const Icon = meta.icon

  const onDragStart = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return
    focus(record.id)
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: record.x,
      originY: record.y,
    }
  }

  const onDragMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    setDragOffset({
      x: event.clientX - drag.current.startX,
      y: event.clientY - drag.current.startY,
    })
  }

  const onDragEnd = () => {
    if (!drag.current) return
    const x = drag.current.originX + dragOffset.x
    const y = drag.current.originY + dragOffset.y
    if (x < 20) {
      move(record.id, 8, 8)
      resize(record.id, Math.max(440, globalThis.innerWidth / 2 - 12), globalThis.innerHeight - 96)
    } else if (x + record.width > globalThis.innerWidth - 20) {
      move(record.id, globalThis.innerWidth / 2 + 4, 8)
      resize(record.id, Math.max(440, globalThis.innerWidth / 2 - 12), globalThis.innerHeight - 96)
    } else move(record.id, x, Math.max(8, y))
    recordEvent({ type: 'window.moved', windowId: record.id, x, y })
    drag.current = undefined
    setDragOffset({ x: 0, y: 0 })
  }

  const onResizeStart = (event: PointerEvent<HTMLButtonElement>) => {
    focus(record.id)
    event.currentTarget.setPointerCapture(event.pointerId)
    sizing.current = {
      startX: event.clientX,
      startY: event.clientY,
      width: record.width,
      height: record.height,
    }
  }

  const onResizeMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!sizing.current) return
    setResizeOffset({
      x: event.clientX - sizing.current.startX,
      y: event.clientY - sizing.current.startY,
    })
  }

  const onResizeEnd = () => {
    if (!sizing.current) return
    resize(record.id, sizing.current.width + resizeOffset.x, sizing.current.height + resizeOffset.y)
    sizing.current = undefined
    setResizeOffset({ x: 0, y: 0 })
    scheduleSave()
  }

  const keyboardMove = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!event.altKey || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    const step = event.shiftKey ? 48 : 16
    if (event.key === 'ArrowUp') move(record.id, record.x, record.y - step)
    if (event.key === 'ArrowDown') move(record.id, record.x, record.y + step)
    if (event.key === 'ArrowLeft') move(record.id, record.x - step, record.y)
    if (event.key === 'ArrowRight') move(record.id, record.x + step, record.y)
    scheduleSave()
  }

  if (record.minimized) return null

  return (
    <motion.section
      className={`window-frame${activeWindowId === record.id ? ' active' : ''}`}
      data-app={record.appId}
      style={{
        left: record.x,
        top: record.y,
        width: record.width + resizeOffset.x,
        height: record.height + resizeOffset.y,
        zIndex: record.zIndex,
        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
      }}
      aria-label={`${meta.label} window`}
      initial={reducedMotion ? false : { opacity: 0, scale: 0.985, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.16 }}
      onPointerDown={() => focus(record.id)}
    >
      <div
        className="titlebar"
        tabIndex={0}
        aria-label={`${meta.label} window controls. Hold Alt and use arrow keys to move.`}
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        onDoubleClick={() => toggleMaximize(record.id)}
        onKeyDown={keyboardMove}
      >
        <div className="titlebar-label">
          <span className="window-app-icon"><Icon size={15} weight="duotone" /></span>
          <strong>{record.title}</strong>
          <span className="window-status">{activeWindowId === record.id ? 'ACTIVE' : 'IDLE'}</span>
        </div>
        <div className="window-controls">
          <button type="button" aria-label={`Minimize ${meta.label}`} onClick={() => minimize(record.id)}><Minus /></button>
          <button type="button" aria-label={`${record.maximized ? 'Restore' : 'Maximize'} ${meta.label}`} onClick={() => toggleMaximize(record.id)}>
            {record.maximized ? <CornersOut /> : <Square />}
          </button>
          <button type="button" aria-label={`Close ${meta.label}`} onClick={() => close(record.id)}><X /></button>
        </div>
      </div>
      <div className="window-content"><AppContent window={record} /></div>
      {!record.maximized && (
        <button
          type="button"
          className="resize-handle"
          aria-label={`Resize ${meta.label}`}
          onPointerDown={onResizeStart}
          onPointerMove={onResizeMove}
          onPointerUp={onResizeEnd}
          onPointerCancel={onResizeEnd}
        />
      )}
    </motion.section>
  )
}

export function WindowManager() {
  const windows = useWindowsStore((state) => state.windows)
  return (
    <section className="window-layer" aria-label="Open windows">
      {windows.map((record) => <WindowFrame key={record.id} record={record} />)}
    </section>
  )
}
