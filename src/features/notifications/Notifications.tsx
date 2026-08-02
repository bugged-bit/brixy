import { ArrowRight, X } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { handleAssistantCommand } from '../../core/assistant'
import { useSystemStore } from '../../core/stores/system'

export function Notifications() {
  const notifications = useSystemStore((state) => state.notifications)
  const dismiss = useSystemStore((state) => state.dismissNotification)
  const reduced = useSystemStore((state) => state.preferences.reducedMotion)

  return (
    <aside className="notifications" aria-label="Notifications" aria-live="polite">
      <AnimatePresence initial={false}>
        {notifications.slice(-3).map((notification) => (
          <motion.article
            key={notification.id}
            className="notification"
            initial={reduced ? false : { opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: 20 }}
          >
            <header>
              <span>{notification.title.includes('BRIXY') ? 'BRIXY / NOTE' : 'DESKTOP / NOTE'}</span>
              <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(notification.id)}><X /></button>
            </header>
            <strong>{notification.title}</strong>
            <p>{notification.body}</p>
            {notification.action && (
              <button
                type="button"
                className="text-action"
                onClick={() => {
                  handleAssistantCommand(notification.action?.command ?? '')
                  dismiss(notification.id)
                }}
              >
                {notification.action.label}<ArrowRight />
              </button>
            )}
          </motion.article>
        ))}
      </AnimatePresence>
    </aside>
  )
}
