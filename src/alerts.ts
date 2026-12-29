// Notification alerts: a chime, and pop-ups like iMessage's, when something new reaches my Inbox.
// The settings are per device (like other apps' sound settings), kept in this browser's storage.
// - While I'm looking at Hearth: the chime plays (unless muted).
// - While Hearth is in the background: a pop-up from the computer, with the computer's own sound, so
//   Do Not Disturb / Focus silences it. Without pop-ups, the chime plays instead.

import { useSyncExternalStore } from 'react'
import type { InboxItem } from './inbox.ts'

export const CHIMES = {
  bell: 'Soft bell',
  drop: 'Water drop',
  bright: 'Bright',
} as const
export type Chime = keyof typeof CHIMES

export interface AlertSettings {
  sound: boolean // false = muted
  chime: Chime
  volume: number // 0 to 100
  popups: boolean // show the computer's own pop-ups while Hearth is in the background
}

export const DEFAULT_ALERTS: AlertSettings = { sound: true, chime: 'bell', volume: 40, popups: false }
const STORAGE_KEY = 'hearth.alerts'

/** Saved settings read back, with anything missing or odd set to the default. */
export function parseAlertSettings(saved: string | null): AlertSettings {
  try {
    const data = JSON.parse(saved ?? '{}') as Partial<AlertSettings>
    return {
      sound: typeof data.sound === 'boolean' ? data.sound : DEFAULT_ALERTS.sound,
      chime: typeof data.chime === 'string' && data.chime in CHIMES ? data.chime : DEFAULT_ALERTS.chime,
      volume: typeof data.volume === 'number' && data.volume >= 0 && data.volume <= 100 ? data.volume : DEFAULT_ALERTS.volume,
      popups: typeof data.popups === 'boolean' ? data.popups : DEFAULT_ALERTS.popups,
    }
  } catch {
    return DEFAULT_ALERTS
  }
}

function load(): AlertSettings {
  try {
    return parseAlertSettings(localStorage.getItem(STORAGE_KEY))
  } catch {
    return DEFAULT_ALERTS // storage blocked
  }
}

let current = load()
const listeners = new Set<() => void>()

export function saveAlertSettings(change: Partial<AlertSettings>) {
  current = { ...current, ...change }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  } catch {
    // storage blocked: it still applies until the page is reloaded
  }
  listeners.forEach((listener) => listener())
}

export function useAlertSettings(): AlertSettings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}

export function alertSettings(): AlertSettings {
  return current
}

// Each chime is a few notes: [frequency in Hz, start in seconds, length in seconds], made in the browser
// (no sound files).
const NOTES: Record<Chime, [number, number, number][]> = {
  bell: [
    [659, 0, 0.9], // E
    [880, 0.12, 1.1], // then A, ringing on
  ],
  drop: [[1200, 0, 0.25]], // one short, falling plip (see the pitch drop below)
  bright: [
    [784, 0, 0.35], // G
    [988, 0.1, 0.35], // B
    [1319, 0.2, 0.6], // high E
  ],
}

let audio: AudioContext | null = null

/** Plays a chime. Browsers only allow sound after the person has clicked somewhere on the page. */
export function playChime(chime: Chime, volume: number) {
  if (volume <= 0 || typeof AudioContext === 'undefined') return
  audio ??= new AudioContext()
  void audio.resume()
  const now = audio.currentTime
  const peak = (volume / 100) * 0.3 // 0.3 at full: loud enough, never harsh
  for (const [frequency, start, length] of NOTES[chime]) {
    const tone = audio.createOscillator()
    const loudness = audio.createGain()
    tone.type = 'sine'
    tone.frequency.setValueAtTime(frequency, now + start)
    if (chime === 'drop') tone.frequency.exponentialRampToValueAtTime(500, now + start + length) // the "plip"
    // A quick rise, then a gentle fade, like a struck bell.
    loudness.gain.setValueAtTime(0.0001, now + start)
    loudness.gain.exponentialRampToValueAtTime(peak, now + start + 0.01)
    loudness.gain.exponentialRampToValueAtTime(0.0001, now + start + length)
    tone.connect(loudness).connect(audio.destination)
    tone.start(now + start)
    tone.stop(now + start + length + 0.05)
  }
}

/** Inbox messages that just arrived: unread, not alerted yet, and newer than when Hearth opened. */
export function newArrivals(items: InboxItem[], alerted: Set<string>, openedAt: Date): InboxItem[] {
  const since = openedAt.getTime() - 60_000 // a minute's slack for clocks that differ a little
  return items.filter((item) => !item.read && !alerted.has(item.id) && item.createdAt.getTime() >= since)
}

export const popupsSupported = () => typeof Notification !== 'undefined'
