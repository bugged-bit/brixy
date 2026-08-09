import { motion, useReducedMotion } from 'motion/react'
import type { AssistantState } from '../core/types'

interface BrixyMarkProps {
  decorative?: boolean
  reducedMotion?: boolean
  size?: number
  state?: AssistantState | 'booting' | 'guiding'
}

export function BrixyMark({ decorative = false, reducedMotion = false, size = 56, state = 'idle' }: BrixyMarkProps) {
  const reduceMotion = useReducedMotion() || reducedMotion
  const spread = state === 'working' ? 2.5 : state === 'guiding' ? 3.2 : state === 'observing' ? 1.2 : 0
  const thinking = state === 'thinking' || state === 'booting'

  return (
    <motion.svg
      className={`brixy-mark state-${state}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : `BRIXY is ${state}`}
      animate={!reduceMotion && thinking
        ? { rotate: [0, -2, 1.5, 0] }
        : !reduceMotion && state === 'guiding'
          ? { rotate: -5, y: -2 }
          : { rotate: 0, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24, bounce: 0, repeat: thinking && !reduceMotion ? Infinity : 0, repeatDelay: 0.18 }}
    >
      <motion.g className="signal-vane signal-vane-nw" animate={{ x: -spread, y: -spread }}>
        <path d="M7 12 19 5l17 5-5 9-10-3-5 8-9-4Z" />
        <path className="signal-fold" d="m19 5 2 11-5 8" />
      </motion.g>
      <motion.g className="signal-vane signal-vane-ne" animate={{ x: spread, y: -spread }}>
        <path d="m57 18-8-9-11 2-6 9 8 5 8-3 2 11 9-4Z" />
        <path className="signal-fold" d="m49 9-1 13 2 11" />
      </motion.g>
      <motion.g className="signal-vane signal-vane-sw" animate={{ x: -spread, y: spread }}>
        <path d="M13 51 7 41l8-10 9 3-2 9 9 6-6 9Z" />
        <path className="signal-fold" d="m7 41 15 2 9 6" />
      </motion.g>
      <motion.g className="signal-vane signal-vane-se" animate={{ x: spread, y: spread }}>
        <path d="m32 39 8-8 10 4-2 9 10 6-8 8-14-6Z" />
        <path className="signal-fold" d="m40 31 8 13 10 6" />
      </motion.g>
      <path className="signal-core" d="m25 22 14 1 7 9-7 10-14-1-7-9Z" />
      <path className="signal-channel" d="m26 25 11 1 5 6-5 7-11-1-4-6Z" />
      <motion.path
        className="signal-aperture-glow"
        d="m29 25 7 1 4 6-4 7-7-1-3-6Z"
        initial={false}
        animate={!reduceMotion && thinking ? { opacity: [0.16, 0.48, 0.16], scale: [0.94, 1.08, 0.94] } : { opacity: 0.22, scale: 1 }}
        transition={{ duration: 0.9, repeat: thinking && !reduceMotion ? Infinity : 0 }}
      />
      <path className="signal-aperture" d="m31 27 3 .2 2.7 4.8-2.7 5-3-.2-2.6-4.8Z" />
      <path className="signal-tick signal-tick-west" d="M10 31h5" />
      <path className="signal-tick signal-tick-east" d="M50 34h5" />
    </motion.svg>
  )
}
