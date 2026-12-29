// Watches my Inbox and alerts me when something new arrives (see alerts.ts for the rules).

import { useEffect, useRef } from 'react'
import { alertSettings, newArrivals, playChime, popupsSupported } from './alerts.ts'
import { type InboxItem, popupText } from './inbox.ts'

export function useInboxAlerts(items: InboxItem[] | undefined, onOpenInbox: () => void) {
  const openedAt = useRef(new Date()) // messages from before Hearth opened don't chime
  const alerted = useRef(new Set<string>())
  const openInbox = useRef(onOpenInbox)
  openInbox.current = onOpenInbox

  useEffect(() => {
    if (!items) return
    const fresh = newArrivals(items, alerted.current, openedAt.current)
    if (fresh.length === 0) return
    fresh.forEach((item) => alerted.current.add(item.id))

    const settings = alertSettings()
    const looking = document.visibilityState === 'visible' && document.hasFocus()
    const popupsOn = settings.popups && popupsSupported() && Notification.permission === 'granted'
    if (!looking && popupsOn) {
      // In the background: the computer's own pop-up and sound, which Do Not Disturb silences.
      for (const item of fresh) {
        const { title, body } = popupText(item) // "Sam asked you" / "Bake cookies for my bake sale"
        const popup = new Notification(title, { body, tag: item.id, icon: '/icon-192.png' })
        popup.onclick = () => {
          window.focus()
          openInbox.current()
          popup.close()
        }
      }
      return
    }
    if (settings.sound) playChime(settings.chime, settings.volume) // one chime, even for several at once
  }, [items])
}
