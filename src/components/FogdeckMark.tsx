import { motion, useReducedMotion } from 'motion/react'

export function FogdeckMark({ animated = false, decorative = false, size = 56 }: {
  animated?: boolean
  decorative?: boolean
  size?: number
}) {
  const reduceMotion = useReducedMotion()
  const drift = animated && !reduceMotion

  return (
    <motion.svg
      className="fogdeck-mark"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : 'Fogdeck field window'}
    >
      <rect className="fog-frame" x="7" y="7" width="50" height="50" rx="11" />
      <rect className="fog-field" x="11" y="11" width="42" height="42" rx="8" />
      <path className="fog-axis" d="M17 15v34M14 19h6M14 45h6" />
      <motion.path
        className="fog-horizon fog-horizon-back"
        d="M21 18h21l8 5v5H21Z"
        animate={drift ? { x: [0, -1.4, 0] } : undefined}
        transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.path
        className="fog-horizon fog-horizon-mid"
        d="M21 29h13l7-4h9v12H21Z"
        animate={drift ? { x: [0, 1.2, 0] } : undefined}
        transition={{ duration: 2.3, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.path
        className="fog-horizon fog-horizon-front"
        d="M21 38h22l7-4v15H21Z"
        animate={drift ? { x: [0, -0.8, 0] } : undefined}
        transition={{ duration: 3.1, repeat: Infinity, ease: 'easeInOut' }}
      />
      <path className="fog-coordinate" d="M44 43h6v6h-6Z" />
    </motion.svg>
  )
}
