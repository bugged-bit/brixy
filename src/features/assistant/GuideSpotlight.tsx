import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useState } from 'react'
import type { GuideStep } from '../../core/types'

interface TargetRect {
  top: number
  left: number
  width: number
  height: number
}

function sameRect(a: TargetRect | undefined, b: TargetRect): boolean {
  if (!a) return false
  return Math.abs(a.top - b.top) < 0.5
    && Math.abs(a.left - b.left) < 0.5
    && Math.abs(a.width - b.width) < 0.5
    && Math.abs(a.height - b.height) < 0.5
}

export function GuideSpotlight({ step, reducedMotion, onEscape }: {
  step?: GuideStep
  reducedMotion: boolean
  onEscape: () => void
}) {
  const [rect, setRect] = useState<TargetRect>()

  useEffect(() => {
    if (!step) return
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onEscape()
    }
    globalThis.addEventListener('keydown', escape)
    return () => globalThis.removeEventListener('keydown', escape)
  }, [onEscape, step])

  useLayoutEffect(() => {
    if (!step) {
      setRect(undefined)
      return
    }
    let frame = 0
    const update = () => {
      const target = document.querySelector<HTMLElement>(`[data-brixy-target="${step.targetId}"]`)
      const bounds = target?.getBoundingClientRect()
      if (bounds && bounds.width > 0 && bounds.height > 0) {
        const next = {
          top: bounds.top - 6,
          left: bounds.left - 6,
          width: bounds.width + 12,
          height: bounds.height + 12,
        }
        setRect((current) => sameRect(current, next) ? current : next)
      } else {
        setRect(undefined)
      }
      frame = globalThis.requestAnimationFrame(update)
    }
    frame = globalThis.requestAnimationFrame(update)
    return () => globalThis.cancelAnimationFrame(frame)
  }, [step])

  return (
    <AnimatePresence>
      {step && rect && (
        <motion.div
          className="brixy-guide-spotlight"
          data-target={step.targetId}
          data-placement={rect.top > globalThis.innerHeight * 0.62 ? 'above' : 'below'}
          role="status"
          aria-live="polite"
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
          initial={reducedMotion ? false : { opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 31 }}
        >
          <span className="brixy-guide-copy">
            <small className="brixy-guide-index">BRIXY / SHOW ME</small>
            <strong>{step.instruction}</strong>
            <small>Use the highlighted control · Escape stops the guide</small>
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
