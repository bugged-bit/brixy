import { motion, useReducedMotion } from 'motion/react'
import { Pause, Play } from '@phosphor-icons/react'

interface MusicPlayerProps {
  coverArt: string
  label: string
  playing: boolean
  onToggle: () => void
}

export function MusicPlayer({ coverArt, label, playing, onToggle }: MusicPlayerProps) {
  const reduceMotion = useReducedMotion()

  return (
    <div className={`componentry-player${playing ? ' playing' : ''}`}>
      <motion.button
        type="button"
        className="vinyl-button"
        aria-label={`${playing ? 'Pause' : 'Play'} ${label}`}
        onClick={onToggle}
        animate={{ rotate: playing && !reduceMotion ? 360 : 0 }}
        transition={playing && !reduceMotion ? { duration: 8, ease: 'linear', repeat: Infinity } : { duration: 0.25 }}
        whileTap={reduceMotion ? undefined : { scale: 0.97 }}
      >
        <span className="vinyl-rings" aria-hidden="true" />
        <img src={coverArt} alt="" width="54" height="54" />
        <span className="vinyl-spindle" aria-hidden="true" />
        <span className="vinyl-control" aria-hidden="true">
          {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
        </span>
      </motion.button>
      <motion.span
        className="tonearm"
        aria-hidden="true"
        animate={{ rotate: playing ? 18 : 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24, bounce: 0 }}
      >
        <span />
      </motion.span>
      <span className="deck-mark">BRX / 003</span>
    </div>
  )
}
