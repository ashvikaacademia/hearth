// "This week" on Today: a strip of the week's days with a dot for each kind of thing on them.
// Tapping a day (or "Calendar ›") opens the calendar there, so nobody misses it.

import { weekOf } from '../calendarItems.ts'
import { type Entry, entriesForDate } from '../entries.ts'
import { parseDateKey } from '../recurring.ts'

interface WeekStripProps {
  entries: Entry[]
  todayKey: string
  onOpenDay: (day: string) => void
}

export function WeekStrip({ entries, todayKey, onOpenDay }: WeekStripProps) {
  return (
    <section data-tour="week-strip" className="card week-strip" aria-labelledby="week-strip-heading">
      <div className="week-strip-head">
        <h2 id="week-strip-heading">This week</h2>
        <button type="button" className="link-button" onClick={() => onOpenDay(todayKey)}>
          Calendar ›
        </button>
      </div>
      <div className="week-strip-days" role="group" aria-label="Open the calendar on a day">
        {weekOf(todayKey).map((day) => {
          const dayEntries = entriesForDate(entries, day)
          const date = parseDateKey(day)
          const kinds = [
            dayEntries.some((entry) => entry.kind === 'activity') ? 'did' : null,
            dayEntries.some((entry) => entry.kind === 'money') ? 'money' : null,
          ].filter((kind) => kind !== null)
          return (
            <button
              key={day}
              type="button"
              className={`week-strip-day${day === todayKey ? ' is-today' : ''}`}
              aria-label={`${date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}, ${dayEntries.length} ${dayEntries.length === 1 ? 'thing' : 'things'}`}
              onClick={() => onOpenDay(day)}
            >
              <span className="week-strip-weekday">{date.toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
              <span className="week-strip-date">{date.getDate()}</span>
              <span className="week-strip-dots" aria-hidden="true">
                {kinds.map((kind) => (
                  <span key={kind} className={`week-strip-dot kind-${kind}`} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
