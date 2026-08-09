import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'

export interface DockItem {
  id: string
  label: string
  icon: ReactNode
  active?: boolean
  badge?: number
  guideTarget?: string
  onClick: () => void
}

function MagneticDockItem({ item, pointerX, launcher = false }: {
  item: DockItem
  pointerX: ReturnType<typeof useMotionValue<number>>
  launcher?: boolean
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const [labelVisible, setLabelVisible] = useState(false)
  const reduceMotion = useReducedMotion()
  const distance = useTransform(pointerX, (x) => {
    const bounds = ref.current?.getBoundingClientRect()
    return bounds ? x - (bounds.left + bounds.width / 2) : 180
  })
  const scaleTarget = useTransform(distance, [-120, 0, 120], [1, reduceMotion ? 1 : launcher ? 1.22 : 1.42, 1])
  const liftTarget = useTransform(distance, [-120, 0, 120], [0, reduceMotion ? 0 : launcher ? -5 : -11, 0])
  const scale = useSpring(scaleTarget, { stiffness: 420, damping: 30, mass: 0.3 })
  const y = useSpring(liftTarget, { stiffness: 420, damping: 30, mass: 0.3 })

  return (
    <div className={`dock-slot${launcher ? ' dock-launcher-slot' : ''}`}>
      <AnimatePresence>
        {labelVisible && (
          <motion.span
            className="dock-tooltip"
            initial={{ opacity: 0, y: 4, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 3, scale: 0.96 }}
            transition={{ duration: reduceMotion ? 0 : 0.12 }}
            role="tooltip"
          >
            {item.label}
          </motion.span>
        )}
      </AnimatePresence>
      <motion.button
        ref={ref}
        type="button"
        className={`dock-item${item.active ? ' active' : ''}`}
        style={{ scale, y }}
        whileTap={reduceMotion ? undefined : { scale: 0.9 }}
        aria-label={item.label}
        data-brixy-target={item.guideTarget}
        onClick={item.onClick}
        onFocus={() => setLabelVisible(true)}
        onBlur={() => setLabelVisible(false)}
        onMouseEnter={() => setLabelVisible(true)}
        onMouseLeave={() => setLabelVisible(false)}
      >
        <span className="dock-icon">{item.icon}</span>
        {item.badge ? <span className="dock-badge">{item.badge}</span> : null}
        <span className="dock-lamp" aria-hidden="true" />
      </motion.button>
    </div>
  )
}

export function MagneticDock({ items }: { items: DockItem[] }) {
  const launcherPointerX = useMotionValue(Number.POSITIVE_INFINITY)
  const appsPointerX = useMotionValue(Number.POSITIVE_INFINITY)
  const [launcher, ...apps] = items

  return (
    <nav className="magnetic-dock" aria-label="Applications">
      {launcher && (
        <div
          className="dock-group dock-launcher-group"
          onMouseMove={(event) => launcherPointerX.set(event.clientX)}
          onMouseLeave={() => launcherPointerX.set(Number.POSITIVE_INFINITY)}
        >
          <MagneticDockItem item={launcher} pointerX={launcherPointerX} launcher />
        </div>
      )}
      <div
        className="dock-group dock-apps-group"
        onMouseMove={(event) => appsPointerX.set(event.clientX)}
        onMouseLeave={() => appsPointerX.set(Number.POSITIVE_INFINITY)}
      >
        {apps.map((item) => <MagneticDockItem key={item.id} item={item} pointerX={appsPointerX} />)}
      </div>
    </nav>
  )
}
