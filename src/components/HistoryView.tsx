// "History": past days, newest first, each with its entries and that day's money.

import { useState } from 'react'
import type { Chore, RepeatingChore } from '../chores.ts'
import { type Entry, formatSignedCents, groupByDate, moneyTotals, netCents, shiftDateKey } from '../entries.ts'
import { type RecurringRule, parseDateKey } from '../recurring.ts'
import type { CalendarEvent } from '../icsImport.ts'
import type { GoogleCalendar } from '../useGoogleCalendar.ts'
import { HistoryCalendar } from './HistoryCalendar.tsx'
import { EntryRow } from './EntryRow.tsx'
import { MoneyChips } from './MoneyChips.tsx'

// How far back to look. `days: null` means everything.
const RANGES = [
  { id: '7d', label: 'Week', days: 7 },
  { id: '30d', label: 'Month', days: 30 },
  { id: '6m', label: '6 months', days: 183 },
  { id: '1y', label: 'Year', days: 365 },
  { id: 'all', label: 'All', days: null },
] as const
type RangeId = (typeof RANGES)[number]['id']

// Which kinds of entries to show.
const KIND_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'money', label: 'Money' },
  { id: 'activity', label: 'Day log' },
] as const
type KindFilter = (typeof KIND_FILTERS)[number]['id']

interface HistoryViewProps {
  entries: Entry[]
  // For the calendar: the circle's chores, and repeating money and chores to show as planned.
  chores: Chore[]
  rules: RecurringRule[]
  choreRepeats: RepeatingChore[]
  todayKey: string
  onRemove: (entryId: string) => void
  onAdd?: (entries: Entry[]) => void // the calendar's "Add to this day"
  startWithMoneyOnly?: boolean // true when opened from the Money tab's "See money history"
  startOnDay?: string // opened from Today's week strip: the calendar (Month view) with this day picked
  googleCalendar?: GoogleCalendar // signed in only
  onMakeChore?: (event: CalendarEvent) => void // a Google event → the Chores page, filled in
}

function formatDayHeading(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function HistoryView({
  entries,
  chores,
  rules,
  choreRepeats,
  todayKey,
  onRemove,
  onAdd,
  startWithMoneyOnly = false,
  startOnDay,
  googleCalendar,
  onMakeChore,
}: HistoryViewProps) {
  const [rangeId, setRangeId] = useState<RangeId>('6m')
  const [kindFilter, setKindFilter] = useState<KindFilter>(startWithMoneyOnly ? 'money' : 'all')
  // Calendar first; Money's "see all" link opens the list, where its money filter lives.
  const [layout, setLayout] = useState<'list' | 'calendar'>(startWithMoneyOnly ? 'list' : 'calendar')

  const range = RANGES.find((option) => option.id === rangeId) ?? RANGES[2]
  const fromKey = range.days === null ? '' : shiftDateKey(todayKey, -range.days) // '' sorts before every date
  const shown = entries.filter(
    (entry) => entry.date >= fromKey && entry.date <= todayKey && (kindFilter === 'all' || entry.kind === kindFilter),
  )
  const totals = moneyTotals(shown)
  const days = groupByDate(shown)

  return (
    <section data-tour="history" className="card" aria-labelledby="history-heading">
      <div className="card-head-with-twin">
        <h2 id="history-heading">History</h2>
        <div className="segmented segmented-small" role="group" aria-label="Show as">
          <button type="button" aria-pressed={layout === 'list'} onClick={() => setLayout('list')}>
            List
          </button>
          <button type="button" aria-pressed={layout === 'calendar'} onClick={() => setLayout('calendar')}>
            Calendar
          </button>
        </div>
      </div>

      {layout === 'calendar' ? (
        <HistoryCalendar
          entries={entries}
          chores={chores}
          rules={rules}
          choreRepeats={choreRepeats}
          todayKey={todayKey}
          onRemove={onRemove}
          onAdd={onAdd}
          startOnDay={startOnDay}
          googleCalendar={googleCalendar}
          onMakeChore={onMakeChore}
        />
      ) : (
        <>

      <div className="segmented segmented-compact" role="group" aria-label="Time range">
        {RANGES.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={rangeId === option.id}
            onClick={() => setRangeId(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="filter-row">
        <span className="field-label" id="kind-filter-label">
          Show
        </span>
        <div className="segmented segmented-small" role="group" aria-labelledby="kind-filter-label">
          {KIND_FILTERS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={kindFilter === option.id}
              onClick={() => setKindFilter(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Totals for everything in the chosen range. */}
      <MoneyChips totals={totals} showNet />

      {days.length === 0 ? (
        <p className="empty-state">Nothing logged in this range.</p>
      ) : (
        days.map((day) => {
          const dayTotals = moneyTotals(day.entries)
          const hasMoney = day.entries.some((entry) => entry.kind === 'money')
          return (
            <div key={day.date} className="history-day">
              <h3 className="history-day-heading">
                <span>{formatDayHeading(day.date)}</span>
                {hasMoney && <span className="history-day-net">{formatSignedCents(netCents(dayTotals))}</span>}
              </h3>
              <ul className="timeline" aria-label={`Entries on ${formatDayHeading(day.date)}`}>
                {day.entries.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} onRemove={onRemove} />
                ))}
              </ul>
            </div>
          )
        })
      )}
        </>
      )}
    </section>
  )
}
