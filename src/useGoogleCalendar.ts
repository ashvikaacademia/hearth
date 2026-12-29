// Google Calendar in Hearth's calendar, read-only. Connect once (a Google pop-up); after that Hearth's
// server renews Google's 1-hour key by itself, so it stays connected until Disconnect. Events from two
// months back to four months ahead load, then reload every 10 minutes and whenever you come back to the tab.

import { useCallback, useEffect, useState } from 'react'
import { CalendarExpired, fetchCalendarEvents } from './cloudAccount.ts'
import {
  CalendarRevoked,
  calendarKey,
  calendarLinkSetUp,
  connectCalendarLink,
  disconnectCalendarLink,
  forgetCalendarLink,
} from './googleCalendarLink.ts'
import type { CalendarEvent } from './icsImport.ts'

export interface GoogleCalendar {
  status: 'off' | 'loading' | 'on' | 'expired' // expired = Google access was removed: connect again
  events: CalendarEvent[]
  error: string
  connect: () => void
  disconnect: () => void
  refresh: () => void
  refreshing: boolean // a reload is on its way
  updatedAt: Date | null // when the events last loaded
}

const DAY = 24 * 60 * 60 * 1000
const RELOAD_EVERY = 10 * 60 * 1000 // ask Google again every 10 minutes

/** My events, renewing the key once if Google says it's old. null = not connected. */
async function loadEvents(uid: string): Promise<CalendarEvent[] | null> {
  const now = Date.now()
  const read = (key: string) => fetchCalendarEvents(key, new Date(now - 60 * DAY), new Date(now + 120 * DAY))
  const key = await calendarKey(uid)
  if (key === null) return null
  try {
    return await read(key)
  } catch (caught) {
    if (!(caught instanceof CalendarExpired)) throw caught
    const fresh = await calendarKey(uid, true) // the hour ran out: a new key from Hearth's server
    return fresh === null ? null : read(fresh)
  }
}

export function useGoogleCalendar(uid: string | undefined): GoogleCalendar {
  const enabled = uid !== undefined && calendarLinkSetUp
  const [status, setStatus] = useState<GoogleCalendar['status']>(enabled ? 'loading' : 'off')
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [error, setError] = useState('')
  const [reloads, setReloads] = useState(0) // bumping this reloads the events
  const [refreshing, setRefreshing] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const refresh = useCallback(() => {
    setRefreshing(true)
    setReloads((count) => count + 1)
  }, [])
  const connected = status === 'on'

  // While connected: reload on a timer, and when the tab becomes visible again.
  useEffect(() => {
    if (!connected) return
    const timer = window.setInterval(refresh, RELOAD_EVERY)
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [connected, refresh])

  // Load (on opening Hearth, after connecting, and on each reload).
  useEffect(() => {
    if (!enabled || uid === undefined) return
    let cancelled = false
    loadEvents(uid).then(
      (loaded) => {
        if (cancelled) return
        setRefreshing(false)
        if (loaded === null) return setStatus('off')
        setEvents(loaded)
        setStatus('on')
        setError('')
        setUpdatedAt(new Date())
      },
      (caught: unknown) => {
        if (cancelled) return
        setRefreshing(false)
        if (caught instanceof CalendarRevoked) {
          void forgetCalendarLink(uid)
          setEvents([])
          setStatus('expired')
        } else {
          // Offline or Google is down: keep what's showing and try again on the next reload.
          setError('Couldn’t reach Google Calendar just now. It will try again.')
          setStatus((now) => (now === 'loading' ? 'off' : now))
        }
      },
    )
    return () => {
      cancelled = true
    }
  }, [enabled, uid, reloads])

  const connect = useCallback(() => {
    if (uid === undefined) return
    setError('')
    setStatus('loading')
    connectCalendarLink(uid).then(
      () => setReloads((count) => count + 1),
      (caught: unknown) => {
        setStatus('off')
        const message = caught instanceof Error ? caught.message : ''
        if (message === 'cancelled') return
        setError(
          message === 'no_refresh'
            ? 'Google didn’t let Hearth stay connected. Remove Hearth at myaccount.google.com/permissions, then connect again.'
            : 'Couldn’t connect Google Calendar. Check your connection and try again.',
        )
      },
    )
  }, [uid])

  const disconnect = useCallback(() => {
    if (uid === undefined) return
    setEvents([])
    setStatus('off')
    disconnectCalendarLink(uid).catch(() => setError('Couldn’t fully disconnect. Try again.'))
  }, [uid])

  return { status, events, error, connect, disconnect, refresh, refreshing, updatedAt }
}
