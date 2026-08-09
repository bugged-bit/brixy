import {
  ArrowsOutSimple,
  Bell,
  Waveform,
  X,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { FogdeckMark } from '../../components/FogdeckMark'
import { MagneticDock, type DockItem } from '../../components/ui/magnetic-dock'
import { Skiper3 } from '../../components/ui/skiper-ui/skiper3'
import { enterFullscreen, isFullscreenSupported } from '../../core/fullscreen'
import { focusWindow, minimizeWindow, openApp } from '../../core/runtime'
import { useFilesStore } from '../../core/stores/files'
import { useSystemStore } from '../../core/stores/system'
import { useWindowsStore } from '../../core/stores/windows'
import { APP_META, APP_ORDER } from './appMeta'

function Launcher({ close }: { close: () => void }) {
  return (
    <section className="launcher" aria-label="App launcher">
      <header>
        <div>
          <p className="eyebrow">APPLICATION INDEX</p>
          <h2>FOGDECK</h2>
        </div>
        <button className="icon-button" type="button" aria-label="Close launcher" onClick={close}><X /></button>
      </header>
      <div className="launcher-grid">
        {APP_ORDER.map((appId) => {
          const meta = APP_META[appId]
          const Icon = meta.icon
          return (
            <button
              type="button"
              key={appId}
              onClick={() => {
                openApp(appId)
                close()
              }}
            >
              <span className="launcher-icon"><Icon size={24} weight="duotone" /></span>
              <span><strong>{meta.label}</strong><small>{meta.description}</small></span>
            </button>
          )
        })}
      </div>
      <footer>
        <span>guest@fogdeck</span>
        <span>local only</span>
      </footer>
    </section>
  )
}

export function Taskbar() {
  const [launcherOpen, setLauncherOpen] = useState(false)
  const [activityOpen, setActivityOpen] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const [fullscreen, setFullscreen] = useState(() => Boolean(document.fullscreenElement))
  const fullscreenSupported = isFullscreenSupported()
  const windows = useWindowsStore((state) => state.windows)
  const activeWindowId = useWindowsStore((state) => state.activeWindowId)
  const notifications = useSystemStore((state) => state.notifications)
  const nowPlayingId = useSystemStore((state) => state.nowPlayingId)
  const nodes = useFilesStore((state) => state.nodes)

  useEffect(() => {
    const interval = globalThis.setInterval(() => setNow(new Date()), 1000)
    return () => globalThis.clearInterval(interval)
  }, [])

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [])

  const handleApp = (appId: (typeof APP_ORDER)[number]) => {
    const record = windows.filter((window) => window.appId === appId).at(-1)
    if (!record) openApp(appId)
    else if (record.id === activeWindowId && !record.minimized) minimizeWindow(record.id)
    else focusWindow(record.id)
  }

  const dockItems: DockItem[] = [
    {
      id: 'launcher',
      label: 'Application index',
      icon: <FogdeckMark decorative size={29} />,
      active: launcherOpen,
      onClick: () => setLauncherOpen((open) => !open),
    },
    ...APP_ORDER.map((appId) => {
      const meta = APP_META[appId]
      const Icon = meta.icon
      return {
        id: appId,
        label: meta.label,
        icon: <Icon weight="duotone" />,
        active: windows.some((window) => window.appId === appId),
        guideTarget: appId === 'notes' ? 'dock.notes' : appId === 'workspaces' ? 'dock.workspaces' : undefined,
        onClick: () => handleApp(appId),
      }
    }),
  ]

  return (
    <>
      {launcherOpen && <Launcher close={() => setLauncherOpen(false)} />}
      <footer className="taskbar">
        {nowPlayingId && (
          <div className="taskbar-activity">
            <Skiper3
              expanded={activityOpen}
              icon={<Waveform weight="bold" />}
              label="NOW PLAYING"
              detail={nodes[nowPlayingId]?.name.replace(/\.wav$/i, '') ?? 'Local audio'}
              onToggle={() => setActivityOpen((open) => !open)}
            />
          </div>
        )}
        <MagneticDock items={dockItems} />
        <div className="taskbar-status">
          {fullscreenSupported && !fullscreen && (
            <button type="button" className="notification-button" aria-label="Enter fullscreen" onClick={() => void enterFullscreen()}>
              <ArrowsOutSimple size={17} />
            </button>
          )}
          <button type="button" className="notification-button" aria-label={`${notifications.length} notifications`} onClick={() => openApp('settings')}>
            <Bell size={17} />
            {notifications.length > 0 && <span>{notifications.length}</span>}
          </button>
          <button type="button" className="clock" onClick={() => openApp('settings')} aria-label="Open date and time settings">
            <strong>{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
            <span>{now.toLocaleDateString([], { month: 'short', day: '2-digit' })}</span>
          </button>
        </div>
      </footer>
    </>
  )
}
