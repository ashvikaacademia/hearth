// Import a calendar file (.ics), the kind Google Calendar, Apple Calendar and Outlook all export,
// or that comes attached to a meeting invite. Read only in this browser. Each event becomes a
// day log entry at its time: past ones as done, future ones as planned (dashed on the calendar).

import { type ActivityEntry, MAX_TEXT_LENGTH, localDateKey } from './entries.ts'

export interface CalendarEvent {
  uid: string
  title: string
  start: Date
  allDay: boolean
}

// Long lines in .ics files are folded: a line starting with a space continues the one before.
function unfold(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n')
}

// "20261124T150000Z" (UTC), "20261124T150000" (local), or "20261124" (all day).
export function icsDate(value: string): { date: Date; allDay: boolean } | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value.trim())
  if (!match) return null
  const [, y, mo, d, h, mi, s, utc] = match
  if (h === undefined) return { date: new Date(Number(y), Number(mo) - 1, Number(d)), allDay: true }
  const parts = [Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)] as const
  return { date: utc ? new Date(Date.UTC(...parts)) : new Date(...parts), allDay: false }
}

// Undo .ics escaping: "\," → "," and "\n" → a space.
const unescape = (text: string) => text.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()

/** The events in a calendar file. Events without a start or a title are left out. */
export function readCalendarFile(text: string): CalendarEvent[] {
  const events: CalendarEvent[] = []
  let current: Partial<CalendarEvent> | null = null
  for (const line of unfold(text)) {
    if (line === 'BEGIN:VEVENT') current = {}
    else if (line === 'END:VEVENT') {
      if (current?.title && current.start) {
        events.push({
          uid: current.uid ?? `${current.title}-${current.start.toISOString()}`,
          title: current.title,
          start: current.start,
          allDay: current.allDay ?? false,
        })
      }
      current = null
    } else if (current) {
      const colon = line.indexOf(':')
      if (colon === -1) continue
      const name = line.slice(0, colon).split(';')[0].toUpperCase()
      const value = line.slice(colon + 1)
      if (name === 'SUMMARY') current.title = unescape(value).slice(0, MAX_TEXT_LENGTH)
      else if (name === 'UID') current.uid = value.trim()
      else if (name === 'DTSTART') {
        const parsed = icsDate(value)
        if (parsed) {
          current.start = parsed.date
          current.allDay = parsed.allDay
        }
      }
    }
  }
  return events
}

// A short, steady fingerprint (not for security), so the same event always gets the same id.
function fingerprint(text: string): string {
  let hash = 5381
  for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0
  return hash.toString(36)
}

/** An event as a day log entry; importing the same file twice adds nothing twice. */
export function entryFromEvent(event: CalendarEvent, now = new Date()): ActivityEntry {
  const date = localDateKey(event.start)
  return {
    id: `ics_${fingerprint(`${event.uid}|${event.start.toISOString()}`)}`,
    kind: 'activity',
    date,
    createdAt: now.toISOString(),
    text: event.title,
    ...(event.allDay ? {} : { happenedAt: event.start.toISOString() }),
  }
}
