import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { FogdeckMark } from '../components/FogdeckMark'
import { BrixyAssistant } from '../features/assistant/BrixyAssistant'
import { Desktop } from '../features/desktop/Desktop'
import { Taskbar } from '../features/desktop/Taskbar'
import { Notifications } from '../features/notifications/Notifications'
import { WindowManager } from '../features/windows/WindowManager'
import { scheduleSave } from '../core/runtime'
import { enterFullscreen } from '../core/fullscreen'
import { useFilesStore } from '../core/stores/files'
import { useSystemStore } from '../core/stores/system'
import { useWindowsStore } from '../core/stores/windows'

function BootScreen({ onFinish }: { onFinish: () => void }) {
  const reducedMotion = useSystemStore((state) => state.preferences.reducedMotion)
  const bootedBefore = useSystemStore((state) => state.bootedBefore)
  const nodeCount = useFilesStore((state) => Object.keys(state.nodes).length)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (reducedMotion) {
      onFinish()
      return
    }
    const readyTimer = globalThis.setTimeout(() => setReady(true), bootedBefore ? 6100 : 7400)
    const finishTimer = globalThis.setTimeout(onFinish, bootedBefore ? 7300 : 9000)
    return () => {
      globalThis.clearTimeout(readyTimer)
      globalThis.clearTimeout(finishTimer)
    }
  }, [bootedBefore, onFinish, reducedMotion])

  return (
    <motion.div
      className="boot-screen"
      role="dialog"
      aria-label="Fogdeck startup"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.015 }}
      transition={{ duration: reducedMotion ? 0 : 0.78, ease: [0.22, 0.8, 0.2, 1] }}
    >
      <span className="boot-grid" aria-hidden="true" />
      <span className="boot-header">
        <span>FOGDECK</span>
        <span>LOCAL STARTUP</span>
      </span>
      <span className="boot-stage">
        <motion.span className="boot-emblem" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.18, type: 'spring', stiffness: 210, damping: 25 }}>
          <span className="boot-mark"><FogdeckMark animated decorative size={144} /></span>
        </motion.span>
        <motion.span className="boot-copy" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55, duration: 0.5 }}>
          <strong>FOGDECK</strong>
          <span>LOCAL SYSTEM CONSOLE</span>
        </motion.span>
        <span className="boot-checks" aria-live="polite">
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 }}><b>MEMORY</b><i>OK</i></motion.span>
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.8 }}><b>INDEX</b><i>{String(nodeCount).padStart(3, '0')} NODES</i></motion.span>
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 4.2 }}><b>BRIXY</b><i>STANDBY</i></motion.span>
        </span>
        <span className="boot-progress" aria-hidden="true">{Array.from({ length: 12 }, (_, index) => <i key={index} style={{ '--boot-index': index } as CSSProperties} />)}</span>
      </span>
      <span className="boot-footer">
        <span>{ready ? 'SYSTEM READY' : <>MOUNTING LOCAL STORAGE<span className="blink">_</span></>}</span>
        <span>{ready ? 'ENTERING FOGDECK' : 'PLEASE WAIT'}</span>
      </span>
    </motion.div>
  )
}

function PowerGate({ onPower }: { onPower: () => Promise<void> }) {
  const [starting, setStarting] = useState(false)

  return (
    <motion.main className="power-gate" aria-label="Fogdeck power screen" exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <span className="power-mark"><FogdeckMark decorative size={72} /></span>
      <span className="power-name">FOGDECK</span>
      <button
        type="button"
        disabled={starting}
        onClick={() => {
          setStarting(true)
          void onPower()
        }}
      >{starting ? 'STARTING…' : 'POWER ON'}</button>
      <small>Fullscreen when available · continues windowed if blocked</small>
    </motion.main>
  )
}

export function BrixyOS() {
  const preferences = useSystemStore((state) => state.preferences)
  const bootedBefore = useSystemStore((state) => state.bootedBefore)
  const markBooted = useSystemStore((state) => state.markBooted)
  const [stage, setStage] = useState<'power' | 'boot' | 'desktop'>('power')
  const classes = useMemo(
    () => `os-shell wallpaper-${preferences.wallpaper}${preferences.reducedMotion ? ' reduce-motion' : ''}`,
    [preferences],
  )

  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme
    document.documentElement.style.colorScheme = preferences.theme === 'system' ? 'light dark' : preferences.theme
    scheduleSave()
  }, [preferences])

  const finishBoot = () => {
    setStage('desktop')
    if (!bootedBefore) {
      markBooted()
      scheduleSave()
    }
  }

  const powerOn = async () => {
    const fullscreenRequest = enterFullscreen()
    useWindowsStore.getState().reset()
    const system = useSystemStore.getState()
    system.notifications.forEach((notification) => system.dismissNotification(notification.id))
    scheduleSave()
    await fullscreenRequest
    await new Promise((resolve) => globalThis.setTimeout(resolve, 180))
    setStage('boot')
  }

  return (
    <>
      <motion.div
        className={classes}
        inert={stage !== 'desktop'}
        aria-hidden={stage !== 'desktop'}
        initial={false}
        animate={{ opacity: stage === 'desktop' ? 1 : 0, scale: stage === 'desktop' ? 1 : 1.012 }}
        transition={{ duration: preferences.reducedMotion ? 0 : 0.82, ease: [0.22, 0.8, 0.2, 1] }}
      >
        <div className="desktop-shell">
          <Desktop />
          <WindowManager />
          <BrixyAssistant />
          <Notifications />
          <Taskbar />
        </div>
        <main className="small-screen">
          <div className="mobile-bracket"><FogdeckMark decorative size={110} /></div>
          <p className="eyebrow">FOGDECK / DESKTOP WORLD</p>
          <h1>This place needs a wider window.</h1>
          <p>Fogdeck is a real desktop simulation, not a squeezed phone layout. Return on a display at least 768px wide.</p>
          <span>Your saved world and BRIXY will wait here.</span>
        </main>
      </motion.div>
      <AnimatePresence mode="wait">
        {stage === 'power' && <PowerGate key="power" onPower={powerOn} />}
        {stage === 'boot' && <BootScreen key="boot" onFinish={finishBoot} />}
      </AnimatePresence>
    </>
  )
}
