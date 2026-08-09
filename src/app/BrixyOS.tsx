import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { BrixyMark } from '../components/BrixyMark'
import { FogdeckMark } from '../components/FogdeckMark'
import { BrixyAssistant } from '../features/assistant/BrixyAssistant'
import { Desktop } from '../features/desktop/Desktop'
import { Taskbar } from '../features/desktop/Taskbar'
import { Notifications } from '../features/notifications/Notifications'
import { WindowManager } from '../features/windows/WindowManager'
import { scheduleSave } from '../core/runtime'
import { enterFullscreen } from '../core/fullscreen'
import { useSystemStore } from '../core/stores/system'
import { useWindowsStore } from '../core/stores/windows'

function BootScreen({ onFinish }: { onFinish: () => void }) {
  const reducedMotion = useSystemStore((state) => state.preferences.reducedMotion)
  const bootedBefore = useSystemStore((state) => state.bootedBefore)
  const [ready, setReady] = useState(false)
  const [canSkip, setCanSkip] = useState(bootedBefore)

  useEffect(() => {
    if (reducedMotion) {
      onFinish()
      return
    }
    const skipTimer = globalThis.setTimeout(() => setCanSkip(true), bootedBefore ? 80 : 600)
    const readyTimer = globalThis.setTimeout(() => setReady(true), bootedBefore ? 650 : 1_750)
    const finishTimer = globalThis.setTimeout(onFinish, bootedBefore ? 1_150 : 2_600)
    const skipWithKeyboard = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') onFinish()
    }
    globalThis.addEventListener('keydown', skipWithKeyboard)
    return () => {
      globalThis.clearTimeout(skipTimer)
      globalThis.clearTimeout(readyTimer)
      globalThis.clearTimeout(finishTimer)
      globalThis.removeEventListener('keydown', skipWithKeyboard)
    }
  }, [bootedBefore, onFinish, reducedMotion])

  return (
    <motion.div
      className="boot-screen"
      role="dialog"
      aria-label="Fogdeck startup"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.025 }}
      transition={{ duration: reducedMotion ? 0 : 0.62, ease: [0.22, 0.8, 0.2, 1] }}
    >
      <span className="boot-header">
        <span>FOGDECK</span><span>LOCAL DESKTOP</span>
      </span>
      <span className="boot-stage">
        <motion.span className="boot-emblem" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.12, type: 'spring', stiffness: 210, damping: 25 }}>
          <span className="boot-mark"><FogdeckMark animated decorative size={112} /></span>
        </motion.span>
        <motion.span className="boot-copy" initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38, duration: 0.42 }}>
          <strong>FOGDECK</strong>
          <span>{bootedBefore ? 'WELCOME BACK' : 'A LOCAL DESKTOP'}</span>
        </motion.span>
        <span className="boot-progress" aria-hidden="true"><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: ready ? 1 : 0.82 }} transition={{ duration: bootedBefore ? 0.62 : 1.72, ease: [0.22, 0.8, 0.2, 1] }} /></span>
        <motion.span className="boot-resident" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: bootedBefore ? 0.35 : 1.15, type: 'spring', stiffness: 260, damping: 23 }}>
          <BrixyMark state="booting" decorative size={58} /><span><strong>BRIXY</strong><small>{ready ? 'READY TO ROAM' : 'WAKING UP'}</small></span>
        </motion.span>
      </span>
      <span className="boot-footer">
        <span>{ready ? 'YOUR DESKTOP IS READY' : 'RESTORING YOUR LOCAL DESKTOP'}</span>
        <button type="button" disabled={!canSkip} onClick={onFinish}>{canSkip ? 'SKIP STARTUP' : 'STARTING'}</button>
      </span>
    </motion.div>
  )
}

function PowerGate({ onPower }: { onPower: () => Promise<void> }) {
  const [starting, setStarting] = useState(false)

  return (
    <motion.main className="power-gate" aria-label="Fogdeck power screen" exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <span className="power-identity">
        <span className="power-mark"><FogdeckMark decorative size={62} /></span>
        <span className="power-name"><small>FOGDECK DESKTOP</small><strong>BRIXY</strong><small>READY TO MOVE IN</small></span>
        <BrixyMark state="idle" decorative size={72} />
      </span>
      <button
        type="button"
        disabled={starting}
        onClick={() => {
          setStarting(true)
          void onPower()
        }}
      >{starting ? 'STARTING…' : 'POWER ON'}</button>
      <small>Fullscreen when available · Escape always gets you out</small>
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
