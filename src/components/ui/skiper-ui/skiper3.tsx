import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'

interface Skiper3Props {
  detail: string
  expanded: boolean
  icon: ReactNode
  label: string
  onToggle: () => void
}

export function Skiper3({ detail, expanded, icon, label, onToggle }: Skiper3Props) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.button
      type="button"
      className={`activity-capsule${expanded ? ' expanded' : ''}`}
      aria-expanded={expanded}
      aria-label={`${label}: ${detail}`}
      onClick={onToggle}
      animate={{ width: expanded ? 250 : 48 }}
      transition={{ type: 'spring', stiffness: 360, damping: 31, bounce: 0.08, duration: reduceMotion ? 0 : undefined }}
      whileTap={reduceMotion ? undefined : { scale: 0.97 }}
    >
      <span className="activity-icon">{icon}</span>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.span
            className="activity-copy"
            initial={{ opacity: 0, x: -5 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -4 }}
            transition={{ duration: reduceMotion ? 0 : 0.14, delay: reduceMotion ? 0 : 0.06 }}
          >
            <strong>{label}</strong><small>{detail}</small>
          </motion.span>
        )}
      </AnimatePresence>
      <span className="activity-lens" aria-hidden="true" />
    </motion.button>
  )
}

/** Adapted from Skiper UI Dynamic Toggle v1.0.0 (free license; attribution required). */

